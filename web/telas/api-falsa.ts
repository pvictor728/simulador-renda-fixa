// Responde no formato da API, com contas simplificadas. Serve só para testar o layout.
import { createServer } from 'node:http'
import { text } from 'node:stream/consumers'
import type { Codigo, Pedido, Produto, Simulacao } from '../src/lib/tipos'

const HOJE = '2026-12-21'
const TITULOS = [
  { tipo: 'Tesouro Selic', taxa_compra: '0.0512' },
  { tipo: 'Tesouro Prefixado', taxa_compra: '13.59' },
  { tipo: 'Tesouro IPCA+', taxa_compra: '7.05' },
]

function produto(pedido: Pedido, codigo: Codigo, nome: string, taxa: number, ir: number): Produto {
  const mensal = (1 + taxa / 100) ** (1 / 12)
  let investido = pedido.valor_inicial
  let bruto = investido
  const evolucao = Array.from({ length: pedido.prazo_meses }, (_, i) => {
    investido += pedido.aporte_mensal
    bruto = (bruto + pedido.aporte_mensal) * mensal
    return {
      mes: i + 1,
      data: HOJE,
      investido: investido.toFixed(2),
      bruto: bruto.toFixed(2),
      liquido: (bruto - (bruto - investido) * ir).toFixed(2),
    }
  })
  const rendimento = bruto - investido
  const custodia = nome.startsWith('Tesouro') ? rendimento * 0.01 : 0
  const liquido = bruto - rendimento * ir - custodia
  return {
    codigo,
    nome,
    investido: investido.toFixed(2),
    bruto: bruto.toFixed(2),
    iof: '0.00',
    ir: (rendimento * ir).toFixed(2),
    custodia: custodia.toFixed(2),
    liquido: liquido.toFixed(2),
    rendimento_liquido: (liquido - investido).toFixed(2),
    avisos:
      codigo === 'lci_lca'
        ? [
            'os 5 últimos depósitos ainda não poderiam ser sacados, porque LCI e LCA exigem 6 meses.',
          ]
        : [],
    evolucao,
  }
}

function simular(pedido: Pedido): Simulacao {
  const produtos = [
    produto(pedido, 'lci_lca', 'LCI/LCA', (13.65 * pedido.percentual_cdi_lci_lca) / 100, 0.02),
    produto(pedido, 'cdb', 'CDB', (13.65 * pedido.percentual_cdi_cdb) / 100, 0.16),
    produto(pedido, 'tesouro_selic', 'Tesouro Selic', 13.7, 0.16),
    produto(pedido, 'tesouro_prefixado', 'Tesouro Prefixado', 13.59, 0.16),
    produto(pedido, 'tesouro_ipca', 'Tesouro IPCA+', 12.2, 0.16),
    produto(pedido, 'poupanca', 'Poupança', 8.3, 0),
  ]
  return {
    aviso: 'Simulação com taxas de hoje mantidas constantes. Não é recomendação de investimento.',
    inicio: HOJE,
    fim: HOJE,
    produtos: produtos.toSorted((a, b) => Number(b.liquido) - Number(a.liquido)),
    premissas: [
      { nome: 'Meta da Selic', valor: '13.75', unidade: '% ao ano', data: '2026-12-22' },
      { nome: 'CDI', valor: '13.65', unidade: '% ao ano', data: HOJE },
      { nome: 'IPCA em 12 meses', valor: '4.82', unidade: '% ao ano', data: '2026-11-01' },
      { nome: 'TR, média de 30 dias', valor: '0.1485', unidade: '% ao mês', data: HOJE },
    ],
    titulos_usados: TITULOS.map((titulo) => ({
      ...titulo,
      vencimento: '2029-03-01',
      data_base: HOJE,
    })),
    observacoes: ['Os aportes entram no começo de cada mês, o primeiro junto com o valor inicial.'],
  }
}

createServer(async (pedido, resposta) => {
  resposta.setHeader('Content-Type', 'application/json')
  // O prefixo /atrasada simula dados velhos.
  const atrasada = Boolean(pedido.url?.startsWith('/atrasada'))
  const caminho = pedido.url?.replace('/atrasada', '')
  if (caminho === '/simulacoes') {
    resposta.end(JSON.stringify(simular(JSON.parse(await text(pedido)) as Pedido)))
  } else if (caminho === '/coletas/ultima') {
    resposta.end(JSON.stringify({ data: '2026-12-15', atrasada }))
  } else {
    const poupanca = { codigo: 'poupanca', nome: 'Poupança', unidade: '% ao mês', valor: '0.6695' }
    resposta.end(JSON.stringify([{ ...poupanca, data: HOJE }]))
  }
}).listen(8000)

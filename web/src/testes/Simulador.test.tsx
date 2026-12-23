import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { Simulador } from '@/componentes/Simulador'
import { falha } from '@/lib/resultado'
import type { Codigo, Pedido, Produto, Resultado, Simulacao } from '@/lib/tipos'

const pedidos: Pedido[] = []
let responder: () => Response | Promise<Response>

function produto(codigo: Codigo, nome: string, liquido: number, ir = 0): Produto {
  return {
    codigo,
    nome,
    investido: '12200.00',
    bruto: String(liquido + ir),
    iof: '0.00',
    ir: String(ir),
    custodia: '0.00',
    liquido: String(liquido),
    rendimento_liquido: String(liquido - 12200),
    avisos: codigo === 'lci_lca' ? ['Prazo mínimo de 6 meses.'] : [],
    evolucao: [
      { mes: 1, data: '2027-01-22', investido: '5300', bruto: '5350', liquido: '5340' },
      {
        mes: 2,
        data: '2027-02-22',
        investido: '12200',
        bruto: String(liquido + ir),
        liquido: String(liquido),
      },
    ],
  }
}

const SIMULACAO: Simulacao = {
  aviso: 'Não é recomendação de investimento.',
  inicio: '2026-12-22',
  fim: '2027-02-22',
  produtos: [
    produto('lci_lca', 'LCI/LCA', 14387.71, 42.89),
    produto('cdb', 'CDB', 14300.3, 406.83),
    produto('poupanca', 'Poupança', 13654.6),
  ],
  premissas: [{ nome: 'CDI', valor: '13.65', unidade: '% ao ano', data: '2026-12-21' }],
  titulos_usados: [],
  observacoes: [],
}

const PEDIDO: Pedido = {
  valor_inicial: 5000,
  aporte_mensal: 300,
  prazo_meses: 24,
  percentual_cdi_cdb: 100,
  percentual_cdi_lci_lca: 90,
}

beforeEach(() => {
  pedidos.length = 0
  responder = () => Response.json(SIMULACAO)
  vi.stubGlobal('fetch', (_url: string, opcoes: RequestInit) => {
    pedidos.push(JSON.parse(String(opcoes.body)) as Pedido)
    return Promise.resolve().then(responder)
  })
})

const pausa = () => new Promise((resolver) => setTimeout(resolver, 400))

function abrir(resultado: Resultado = { simulacao: SIMULACAO, erro: null }) {
  render(<Simulador pedidoInicial={PEDIDO} resultadoInicial={resultado} />)
}

it('usa o resultado que veio do servidor, sem pedir de novo', async () => {
  abrir()

  expect(screen.getByText(/^A LCI\/LCA termina na frente, com R\$\s14\.387,71/)).toBeVisible()
  await pausa()
  expect(pedidos).toEqual([])
})

it('recalcula uma vez só depois que a pessoa para de digitar', async () => {
  abrir()
  const campo = screen.getByLabelText('Valor para guardar agora, em reais')

  await userEvent.clear(campo)
  await userEvent.type(campo, '10.000,50')

  await waitFor(() => expect(pedidos).toHaveLength(1))
  await pausa()
  expect(pedidos).toHaveLength(1)
  expect(pedidos[0]?.valor_inicial).toBe(10000.5)
})

it('muda o prazo na própria frase', async () => {
  abrir()

  await userEvent.selectOptions(screen.getByLabelText('Por quanto tempo'), '5 anos')

  await waitFor(() => expect(pedidos.at(-1)?.prazo_meses).toBe(60))
})

it('muda o percentual do CDI na linha do CDB, sem abrir a explicação', async () => {
  abrir()
  const campo = screen.getByLabelText('Percentual do CDI pago por CDB')

  await userEvent.clear(campo)
  await userEvent.type(campo, '110')

  await waitFor(() => expect(pedidos.at(-1)?.percentual_cdi_cdb).toBe(110))
  expect(screen.getByRole('button', { name: 'CDB' })).toHaveAttribute('aria-expanded', 'false')
})

it('avisa do valor inválido e não chama a API', async () => {
  abrir()
  const campo = screen.getByLabelText('Percentual do CDI pago por CDB')

  await userEvent.clear(campo)
  await userEvent.type(campo, '500')

  expect(campo).toBeInvalid()
  expect(campo).toHaveAccessibleDescription('O percentual vai de 1 a 200.')
  await pausa()
  expect(pedidos.map((p) => p.percentual_cdi_cdb)).not.toContain(500)
})

it('pede algum valor quando os dois campos estão zerados', async () => {
  abrir()

  for (const rotulo of [/guardar agora/, /guardar por mês/]) {
    await userEvent.clear(screen.getByLabelText(rotulo))
    await userEvent.type(screen.getByLabelText(rotulo), '0')
  }

  expect(screen.getByText('Coloque algum valor para guardar.')).toBeVisible()
})

it('abre e fecha a conta na lista', async () => {
  abrir()
  const lista = within(screen.getAllByRole('list')[0]!)
  const botao = lista.getByRole('button', { name: 'LCI/LCA' })

  await userEvent.click(botao)
  expect(lista.getByText(/financiar imóveis/)).toBeVisible()
  expect(lista.getByText('de imposto')).toBeVisible()
  expect(lista.getByText('Atenção: Prazo mínimo de 6 meses.')).toBeVisible()

  await userEvent.click(botao)
  expect(lista.queryByText(/financiar imóveis/)).toBeNull()
})

it('troca o destaque do gráfico sem abrir a conta', async () => {
  abrir()

  await userEvent.selectOptions(screen.getByLabelText(/destaque no gráfico/), 'Poupança')

  const botao = screen.getByRole('button', { name: 'Poupança' })
  expect(botao).toHaveAttribute('aria-current', 'true')
  expect(botao).toHaveAttribute('aria-expanded', 'false')
  expect(screen.getByRole('heading', { name: 'Poupança', level: 2 })).toBeInTheDocument()
})

it('abre com o erro e tenta de novo', async () => {
  abrir(falha('Servidor fora do ar'))
  expect(screen.getByRole('alert')).toHaveTextContent('Servidor fora do ar')

  await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))

  expect(await screen.findByText(/termina na frente/)).toBeVisible()
  expect(screen.queryByRole('alert')).toBeNull()
})

it('mantém o último resultado quando um novo cálculo falha', async () => {
  responder = () => Promise.reject(new TypeError('Failed to fetch'))
  abrir()

  await userEvent.selectOptions(screen.getByLabelText('Por quanto tempo'), '1 ano')

  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível calcular')
  expect(screen.getByText(/termina na frente/)).toBeVisible()
})

it('avisa só quando as taxas estão velhas', () => {
  const props = { pedidoInicial: PEDIDO, resultadoInicial: { simulacao: SIMULACAO, erro: null } }
  const { rerender } = render(
    <Simulador {...props} ultimaColeta={{ data: '2026-12-15', atrasada: false }} />,
  )
  expect(screen.queryByText(/taxas foi em/)).toBeNull()

  rerender(<Simulador {...props} ultimaColeta={{ data: '2026-12-15', atrasada: true }} />)
  expect(screen.getByText(/atualização completa das taxas foi em 15\/12\/2026/)).toBeVisible()

  rerender(<Simulador {...props} ultimaColeta={{ data: null, atrasada: true }} />)
  expect(screen.getByText(/ainda não foram atualizadas/)).toBeVisible()
})

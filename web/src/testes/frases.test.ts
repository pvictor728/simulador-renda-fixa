import { expect, it } from 'vitest'
import { afastar } from '@/componentes/MesAMes'
import { conclusao, conta } from '@/lib/frases'
import type { Codigo, Produto } from '@/lib/tipos'

function produto(codigo: Codigo, liquido: string, extra: Partial<Produto> = {}): Produto {
  return {
    codigo,
    nome: codigo,
    investido: '1000.00',
    bruto: liquido,
    iof: '0.00',
    ir: '0.00',
    custodia: '0.00',
    liquido,
    rendimento_liquido: String(Number(liquido) - 1000),
    avisos: [],
    evolucao: [],
    ...extra,
  }
}

const semEspacoFixo = (texto: string) => texto.replaceAll('\u00a0', ' ')

it.each([
  [
    'compara o primeiro com a poupança',
    [produto('cdb', '1100.10'), produto('lci_lca', '1090.00'), produto('poupanca', '1060.05')],
    'O CDB termina na frente, com R$ 1.100,10. São R$ 40,05 a mais que na poupança.',
  ],
  [
    'compara a poupança com o segundo',
    [produto('poupanca', '1060.00'), produto('cdb', '1050.00')],
    'A poupança termina na frente, com R$ 1.060,00. São R$ 10,00 a mais que no segundo colocado.',
  ],
  [
    'avisa do empate',
    [produto('lci_lca', '1100.00'), produto('cdb', '1100.00'), produto('poupanca', '1060.00')],
    'A LCI/LCA e o CDB terminam empatados na frente, com R$ 1.100,00.',
  ],
  [
    'tira os centavos dos valores grandes',
    [produto('cdb', '24112790.60'), produto('poupanca', '23326184.48')],
    'O CDB termina na frente, com R$ 24.112.791. São R$ 786.607 a mais que na poupança.',
  ],
])('%s', (_, produtos, frase) => {
  expect(semEspacoFixo(conclusao(produtos))).toBe(frase)
})

it('monta a conta só com os descontos que existem', () => {
  const escrever = (p: Produto) =>
    semEspacoFixo(
      conta(p)
        .map(({ sinal, valor, nome }) => `${sinal} ${valor} ${nome}`.trim())
        .join(' '),
    )

  expect(
    escrever(
      produto('tesouro_ipca', '1080.00', { bruto: '1100.00', ir: '17.50', custodia: '2.50' }),
    ),
  ).toBe(
    'R$ 1.000,00 guardados + R$ 100,00 de rendimento − R$ 17,50 de imposto − R$ 2,50 de taxa da B3 = R$ 1.080,00',
  )
  expect(escrever(produto('poupanca', '1060.00'))).toBe(
    'R$ 1.000,00 guardados + R$ 60,00 de rendimento = R$ 1.060,00',
  )
})

it('afasta os nomes que ficariam sobrepostos no gráfico', () => {
  expect(afastar([10, 12, 80], 20, 100)).toEqual([10, 30, 80])
  // Sem espaço embaixo, os de cima sobem.
  expect(afastar([90, 95, 98], 20, 100)).toEqual([60, 80, 100])
})

import type { Codigo } from './tipos'

interface Texto {
  /** Nome com artigo, para o começo de uma frase. */
  comArtigo: string
  /** Nome curto, para o gráfico em telas pequenas. */
  curto: string
  oQueE: string
  imposto: string
}

const IMPOSTO_REGRESSIVO =
  'O imposto começa em 22,5% do rendimento e cai até 15% depois de dois anos.'

export const TEXTOS: Record<Codigo, Texto> = {
  lci_lca: {
    comArtigo: 'A LCI/LCA',
    curto: 'LCI/LCA',
    oQueE:
      'Você empresta para o banco financiar imóveis ou o agronegócio, e ele paga parte do CDI.',
    imposto:
      'O que for guardado até o fim de 2026 não paga imposto; depois disso, são 5% do rendimento.',
  },
  tesouro_selic: {
    comArtigo: 'O Tesouro Selic',
    curto: 'Selic',
    oQueE: 'Você empresta para o governo e recebe a taxa Selic, um pouco a cada dia útil.',
    imposto: IMPOSTO_REGRESSIVO,
  },
  cdb: {
    comArtigo: 'O CDB',
    curto: 'CDB',
    oQueE: 'Você empresta para o banco, que devolve com uma parte do CDI.',
    imposto: IMPOSTO_REGRESSIVO,
  },
  tesouro_prefixado: {
    comArtigo: 'O Tesouro Prefixado',
    curto: 'Prefixado',
    oQueE:
      'Você empresta para o governo por uma taxa fixa, garantida só para quem espera o vencimento.',
    imposto: IMPOSTO_REGRESSIVO,
  },
  tesouro_ipca: {
    comArtigo: 'O Tesouro IPCA+',
    curto: 'IPCA+',
    oQueE:
      'Você empresta para o governo e recebe a inflação mais uma taxa fixa, garantida só para quem espera o vencimento.',
    imposto: IMPOSTO_REGRESSIVO,
  },
  poupanca: {
    comArtigo: 'A poupança',
    curto: 'Poupança',
    oQueE: 'Rende 0,5% ao mês mais a TR enquanto a Selic estiver acima de 8,5% ao ano.',
    imposto: 'Não paga imposto, mas só rende quando o mês se completa.',
  },
}

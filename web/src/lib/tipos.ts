export interface Pedido {
  valor_inicial: number
  aporte_mensal: number
  prazo_meses: number
  percentual_cdi_cdb: number
  percentual_cdi_lci_lca: number
}

/** O que está nos campos. Null quando o texto não é um valor válido. */
export type Valores = { [campo in keyof Pedido]: number | null }

export type Codigo =
  'lci_lca' | 'tesouro_selic' | 'cdb' | 'tesouro_prefixado' | 'tesouro_ipca' | 'poupanca'

// A API devolve decimais como texto, para não perder precisão.
export interface Posicao {
  mes: number
  data: string
  investido: string
  bruto: string
  liquido: string
}

export interface Produto {
  codigo: Codigo
  nome: string
  investido: string
  bruto: string
  iof: string
  ir: string
  custodia: string
  liquido: string
  rendimento_liquido: string
  avisos: string[]
  evolucao: Posicao[]
}

export interface Premissa {
  nome: string
  valor: string
  unidade: string
  data: string
}

export interface Titulo {
  tipo: string
  vencimento: string
  data_base: string
  taxa_compra: string
}

export interface Simulacao {
  aviso: string
  inicio: string
  fim: string
  produtos: Produto[]
  premissas: Premissa[]
  titulos_usados: Titulo[]
  observacoes: string[]
}

export interface Indicador {
  codigo: string
  nome: string
  unidade: string
  data: string
  valor: string
}

/** Última vez em que todas as fontes responderam. */
export interface UltimaColeta {
  data: string | null
  atrasada: boolean
}

export type Resultado = { simulacao: Simulacao; erro: null } | { simulacao: null; erro: string }

import { emReais, emReaisCurto, numero, SEM_CENTAVOS } from './formato'
import { TEXTOS } from './investimentos'
import type { Produto, Titulo } from './tipos'

const lista = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

const centavos = (valor: string) => Math.round(Number(valor) * 100)

/** Espera os produtos do maior para o menor valor. */
export function conclusao(produtos: Produto[]): string {
  const [primeiro] = produtos
  if (!primeiro) return ''
  const empatados = produtos.filter((p) => centavos(p.liquido) === centavos(primeiro.liquido))
  const valor = emReaisCurto(primeiro.liquido)

  if (empatados.length > 1) {
    const nomes = empatados.map((p, i) => {
      const nome = TEXTOS[p.codigo].comArtigo
      return i === 0 ? nome : nome[0]?.toLowerCase() + nome.slice(1)
    })
    return `${lista.format(nomes)} terminam empatados na frente, com ${valor}.`
  }

  const inicio = `${TEXTOS[primeiro.codigo].comArtigo} termina na frente, com ${valor}.`
  const poupanca = produtos.find((p) => p.codigo === 'poupanca')
  const comparado = primeiro.codigo === 'poupanca' ? produtos[1] : poupanca
  if (!comparado) return inicio
  const diferenca = subtrair(primeiro.liquido, comparado.liquido)
  const quem = comparado.codigo === 'poupanca' ? 'na poupança' : 'no segundo colocado'
  return `${inicio} São ${diferenca} a mais que ${quem}.`
}

/** Sem centavos, subtrai os valores já arredondados, para bater com o que está escrito. */
function subtrair(maior: string, menor: string) {
  const inteiros = Math.round(Number(maior)) - Math.round(Number(menor))
  if (Number(maior) >= SEM_CENTAVOS && inteiros > 0) {
    return emReais(inteiros).replace(/,00$/, '')
  }
  return emReais((centavos(maior) - centavos(menor)) / 100)
}

export interface Parcela {
  sinal: '' | '+' | '−' | '='
  valor: string
  nome: string
}

/** Do valor guardado ao valor final. Descontos zerados não entram. */
export function conta(produto: Produto): Parcela[] {
  const rendimento = Number(produto.bruto) - Number(produto.investido)
  const descontos = [
    { valor: produto.ir, nome: 'de imposto' },
    { valor: produto.iof, nome: 'de IOF' },
    { valor: produto.custodia, nome: 'de taxa da B3' },
  ].filter((desconto) => centavos(desconto.valor) > 0)

  return [
    { sinal: '', valor: emReais(produto.investido), nome: 'guardados' },
    { sinal: '+', valor: emReais(rendimento), nome: 'de rendimento' },
    ...descontos.map(({ valor, nome }) => ({ sinal: '−' as const, valor: emReais(valor), nome })),
    { sinal: '=', valor: emReais(produto.liquido), nome: '' },
  ]
}

const ALEM_DE: Record<string, string> = {
  'Tesouro Selic': 'Selic + ',
  'Tesouro IPCA+': 'IPCA + ',
}

export function taxaDoTitulo({ tipo, taxa_compra }: Titulo) {
  const taxa = `${numero(taxa_compra, 2)}%`
  const alem = ALEM_DE[tipo]
  return alem ? alem + taxa : `${taxa} ao ano`
}

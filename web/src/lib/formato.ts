const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const moedaInteira = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
})
const compacto = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 2 })

export const emReais = (valor: number | string) => moeda.format(Number(valor))

/** A partir deste valor, os centavos só atrapalham a leitura. */
export const SEM_CENTAVOS = 100_000

export const emReaisCurto = (valor: number | string) =>
  (Number(valor) >= SEM_CENTAVOS ? moedaInteira : moeda).format(Number(valor))

export const resumido = (valor: number) => compacto.format(valor)

export function numero(valor: number | string, minimo = 0, maximo = 4) {
  return Number(valor).toLocaleString('pt-BR', {
    minimumFractionDigits: minimo,
    maximumFractionDigits: maximo,
  })
}

// Montada à mão: new Date('2026-12-22') seria meia-noite em UTC, dia 21 no Brasil.
export function data(iso: string) {
  const [ano, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${ano}`
}

export function mesEAno(iso: string) {
  const [ano, mes] = iso.split('-')
  return `${mes}/${ano}`
}

export function prazo(meses: number) {
  const anos = Math.floor(meses / 12)
  const resto = meses % 12
  const partes = []
  if (anos) partes.push(anos === 1 ? '1 ano' : `${anos} anos`)
  if (resto) partes.push(resto === 1 ? '1 mês' : `${resto} meses`)
  return partes.join(' e ')
}

/** Lê "1.234,56". Devolve null se não for um número. */
export function lerNumero(texto: string) {
  const limpo = texto.trim()
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{0,2})?$/.test(limpo)) return null
  return Number(limpo.replaceAll('.', '').replace(',', '.'))
}

/** Marcas redondas de zero até passar do valor máximo. */
export function marcasRedondas(maximo: number) {
  if (maximo <= 0) return [0]
  const base = 10 ** Math.floor(Math.log10(maximo / 4))
  const passo = [1, 2, 2.5, 5, 10].map((n) => n * base).find((passo) => maximo / passo <= 5)
  if (!passo) return [0, maximo]
  return Array.from({ length: Math.ceil(maximo / passo) + 1 }, (_, i) => i * passo)
}

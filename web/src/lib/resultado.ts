import type { Resultado, Simulacao } from './tipos'

export const FORA_DO_AR = 'Não foi possível calcular agora. Tente de novo em instantes.'

/** Null quando a API ainda está ligando ou ocupada, e vale a pena tentar de novo. */
export async function lerResultado(resposta: Response): Promise<Resultado | null> {
  // Enquanto liga a API, o Render pode responder com uma página dele.
  if (!resposta.headers.get('Content-Type')?.includes('application/json')) return null
  if (resposta.ok) return { simulacao: (await resposta.json()) as Simulacao, erro: null }
  if (resposta.status === 503) {
    return falha('Os dados do Banco Central e do Tesouro ainda não foram coletados.')
  }
  if (resposta.status === 422) return falha('Confira os valores informados.')
  return [429, 502, 504].includes(resposta.status) ? null : falha(FORA_DO_AR)
}

export function falha(erro: string): Resultado {
  return { simulacao: null, erro }
}

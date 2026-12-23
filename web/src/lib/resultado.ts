import type { Resultado, Simulacao } from './tipos'

export const FORA_DO_AR = 'Não foi possível calcular agora. Tente de novo em instantes.'

export async function lerResultado(resposta: Response): Promise<Resultado> {
  if (resposta.ok) return { simulacao: (await resposta.json()) as Simulacao, erro: null }
  if (resposta.status === 503) {
    return falha('Os dados do Banco Central e do Tesouro ainda não foram coletados.')
  }
  if (resposta.status === 422) return falha('Confira os valores informados.')
  return falha(FORA_DO_AR)
}

export function falha(erro: string): Resultado {
  return { simulacao: null, erro }
}

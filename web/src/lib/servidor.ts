import 'server-only'
import { falha, FORA_DO_AR, lerResultado } from './resultado'
import type { Indicador, Pedido, Resultado, UltimaColeta } from './tipos'

const LIMITE_MS = 10_000
const DEZ_MINUTOS = 600

// Lido a cada chamada, para a mesma imagem servir em qualquer ambiente.
const urlDaApi = () => process.env.API_URL ?? 'http://localhost:8000'

export function enviarSimulacao(corpo: string): Promise<Response> {
  return fetch(`${urlDaApi()}/simulacoes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: corpo,
    cache: 'no-store',
    signal: AbortSignal.timeout(LIMITE_MS),
  })
}

export async function simular(pedido: Pedido): Promise<Resultado> {
  try {
    return await lerResultado(await enviarSimulacao(JSON.stringify(pedido)))
  } catch {
    return falha(FORA_DO_AR)
  }
}

/** Lista vazia se a API não responder: a página abre mesmo assim. */
export const listarIndicadores = async () =>
  (await buscar<Indicador[]>('/indicadores/ultimos')) ?? []

export const buscarUltimaColeta = () => buscar<UltimaColeta>('/coletas/ultima')

async function buscar<T>(caminho: string): Promise<T | null> {
  try {
    const resposta = await fetch(urlDaApi() + caminho, {
      next: { revalidate: DEZ_MINUTOS },
      signal: AbortSignal.timeout(LIMITE_MS),
    })
    return resposta.ok ? ((await resposta.json()) as T) : null
  } catch {
    return null
  }
}

import 'server-only'
import { unstable_cache } from 'next/cache'
import { after } from 'next/server'
import { lerResultado } from './resultado'
import type { Indicador, Pedido, Simulacao, UltimaColeta } from './tipos'

const LIMITE_DO_PEDIDO_MS = 25_000
// No plano grátis, a API desliga sem visitas e leva cerca de um minuto para ligar.
const LIMITE_PARA_LIGAR_MS = 120_000
const ESPERA_DA_PAGINA_MS = 2_000
const TRES_HORAS = 3 * 60 * 60

export interface DadosDaPagina {
  simulacao: Simulacao
  indicadores: Indicador[]
  ultimaColeta: UltimaColeta
}

// Lido a cada chamada, para a mesma imagem servir em qualquer ambiente.
const urlDaApi = () => process.env.API_URL ?? 'http://localhost:8000'

export function enviarSimulacao(corpo: string, limite = LIMITE_DO_PEDIDO_MS): Promise<Response> {
  return fetch(`${urlDaApi()}/simulacoes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: corpo,
    cache: 'no-store',
    signal: AbortSignal.timeout(limite),
  })
}

/** Lança erro se faltar algo: assim, o cache fica com a última versão boa. */
export async function buscarDados(pedido: Pedido): Promise<DadosDaPagina> {
  const resultado = await lerResultado(
    await enviarSimulacao(JSON.stringify(pedido), LIMITE_PARA_LIGAR_MS),
  )
  if (!resultado?.simulacao) throw new Error(resultado?.erro ?? 'A API ainda está ligando')
  const [indicadores, ultimaColeta] = await Promise.all([
    buscar<Indicador[]>('/indicadores/ultimos'),
    buscar<UltimaColeta>('/coletas/ultima'),
  ])
  return { simulacao: resultado.simulacao, indicadores, ultimaColeta }
}

/** Null se não houver nada guardado e a API demorar. A busca continua depois da resposta. */
export async function dadosDaPagina(pedido: Pedido): Promise<DadosDaPagina | null> {
  const guardados = unstable_cache(buscarDados, ['dados-da-pagina', urlDaApi()], {
    revalidate: TRES_HORAS,
  })
  const dados = guardados(pedido).catch((erro: unknown) => {
    console.error('Dados da página não carregados:', erro)
    return null
  })
  after(() => dados)
  const espera = new Promise<null>((resolver) =>
    setTimeout(() => resolver(null), ESPERA_DA_PAGINA_MS),
  )
  return Promise.race([dados, espera])
}

async function buscar<T>(caminho: string): Promise<T> {
  const resposta = await fetch(urlDaApi() + caminho, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(LIMITE_DO_PEDIDO_MS),
  })
  if (!resposta.ok) throw new Error(`${caminho} respondeu ${resposta.status}`)
  return (await resposta.json()) as T
}

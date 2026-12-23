// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import { POST } from '@/app/api/simulacoes/route'
import { buscarUltimaColeta, listarIndicadores, simular } from '@/lib/servidor'
import type { Pedido } from '@/lib/tipos'

const PEDIDO: Pedido = {
  valor_inicial: 1000,
  aporte_mensal: 0,
  prazo_meses: 12,
  percentual_cdi_cdb: 100,
  percentual_cdi_lci_lca: 90,
}

function responder(resposta: () => Response) {
  const fetchFalso = vi.fn<typeof fetch>(async () => resposta())
  vi.stubGlobal('fetch', fetchFalso)
  return fetchFalso
}

const foraDoAr = () => {
  throw new TypeError('fetch failed')
}

const chamarRota = () =>
  POST(new Request('http://tela/api/simulacoes', { method: 'POST', body: JSON.stringify(PEDIDO) }))

afterEach(() => vi.unstubAllEnvs())

it('lê o endereço da API ao receber o pedido', async () => {
  const fetchFalso = responder(() => Response.json({ produtos: [] }))
  vi.stubEnv('API_URL', 'http://api:8000')

  const resposta = await chamarRota()

  expect(resposta.status).toBe(200)
  expect(await resposta.json()).toEqual({ produtos: [] })
  const [url, opcoes] = fetchFalso.mock.calls[0] ?? []
  expect(url).toBe('http://api:8000/simulacoes')
  expect(JSON.parse(String(opcoes?.body))).toEqual(PEDIDO)
})

it('repassa o código de erro da API', async () => {
  responder(() => Response.json({ detail: 'inválido' }, { status: 422 }))
  expect((await chamarRota()).status).toBe(422)
})

it('responde 502 quando a API está fora do ar', async () => {
  responder(foraDoAr)
  expect((await chamarRota()).status).toBe(502)
})

it('a página recebe uma mensagem, e não uma exceção', async () => {
  responder(foraDoAr)
  expect(await listarIndicadores()).toEqual([])
  expect(await buscarUltimaColeta()).toBeNull()
  expect(await simular(PEDIDO)).toMatchObject({ simulacao: null, erro: expect.any(String) })

  responder(() => new Response(null, { status: 503 }))
  expect((await simular(PEDIDO)).erro).toContain('ainda não foram coletados')
})

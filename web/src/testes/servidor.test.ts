// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import { POST } from '@/app/api/simulacoes/route'
import { buscarDados } from '@/lib/servidor'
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

it('repassa o tipo da resposta, para a tela reconhecer a página do Render', async () => {
  responder(() => new Response('<html>', { headers: { 'Content-Type': 'text/html' } }))
  expect((await chamarRota()).headers.get('Content-Type')).toBe('text/html')
})

it('só entrega os dados da página quando estão completos', async () => {
  responder(() => Response.json({ produtos: [] }))
  expect(await buscarDados(PEDIDO)).toMatchObject({ simulacao: { produtos: [] } })

  responder(foraDoAr)
  await expect(buscarDados(PEDIDO)).rejects.toThrow()

  responder(() => new Response('<html>', { headers: { 'Content-Type': 'text/html' } }))
  await expect(buscarDados(PEDIDO)).rejects.toThrow('ainda está ligando')

  responder(() => Response.json({}, { status: 503 }))
  await expect(buscarDados(PEDIDO)).rejects.toThrow('ainda não foram coletados')
})

import { enviarSimulacao } from '@/lib/servidor'

export async function POST(pedido: Request) {
  const corpo = await pedido.text()
  try {
    const resposta = await enviarSimulacao(corpo)
    return new Response(resposta.body, {
      status: resposta.status,
      headers: { 'Content-Type': resposta.headers.get('Content-Type') ?? 'text/plain' },
    })
  } catch {
    return Response.json({ detail: 'API indisponível' }, { status: 502 })
  }
}

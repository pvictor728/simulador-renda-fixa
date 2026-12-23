import { enviarSimulacao } from '@/lib/servidor'

export async function POST(pedido: Request) {
  const corpo = await pedido.text()
  try {
    const resposta = await enviarSimulacao(corpo)
    return new Response(resposta.body, {
      status: resposta.status,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch {
    return Response.json({ detail: 'API indisponível' }, { status: 502 })
  }
}

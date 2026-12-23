import { useEffect, useState } from 'react'
import { falha, FORA_DO_AR, lerResultado } from './resultado'
import type { Pedido, Resultado, Simulacao } from './tipos'

const ESPERA_MS = 300

interface Resposta {
  chave: string
  simulacao: Simulacao | null
  erro: string | null
}

const montarChave = (pedido: Pedido, tentativa: number) => JSON.stringify({ pedido, tentativa })

/** Recalcula quando o pedido muda. Enquanto isso, mantém o resultado anterior. */
export function useSimulacao(
  pedido: Pedido | null,
  pedidoInicial: Pedido,
  resultadoInicial: Resultado,
) {
  const [tentativa, setTentativa] = useState(0)
  const [resposta, setResposta] = useState<Resposta>(() => ({
    chave: montarChave(pedidoInicial, 0),
    ...resultadoInicial,
  }))
  const chave = pedido && montarChave(pedido, tentativa)
  const calculando = chave !== null && resposta.chave !== chave

  useEffect(() => {
    if (!chave || !calculando) return
    const { pedido } = JSON.parse(chave) as { pedido: Pedido }
    const cancelar = new AbortController()

    const espera = setTimeout(async () => {
      const resultado = await pedir(pedido, cancelar.signal)
      if (cancelar.signal.aborted) return
      setResposta((anterior) => ({
        chave,
        simulacao: resultado.simulacao ?? anterior.simulacao,
        erro: resultado.erro,
      }))
    }, ESPERA_MS)

    return () => {
      clearTimeout(espera)
      cancelar.abort()
    }
  }, [chave, calculando])

  return {
    simulacao: resposta.simulacao,
    erro: resposta.erro,
    calculando,
    tentarDeNovo: () => setTentativa((n) => n + 1),
  }
}

async function pedir(pedido: Pedido, signal: AbortSignal): Promise<Resultado> {
  try {
    const resposta = await fetch('/api/simulacoes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pedido),
      signal,
    })
    return await lerResultado(resposta)
  } catch {
    return falha(FORA_DO_AR)
  }
}

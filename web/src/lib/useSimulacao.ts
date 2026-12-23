import { useEffect, useState } from 'react'
import { falha, FORA_DO_AR, lerResultado } from './resultado'
import type { Pedido, Resultado, Simulacao } from './tipos'

const ESPERA_MS = 300
const DEMORA_MS = 4_000
const ENTRE_TENTATIVAS_MS = 3_000
const DESISTE_EM_MS = 180_000

interface Resposta {
  chave: string | null
  simulacao: Simulacao | null
  erro: string | null
  /** Falso enquanto o resultado é o que veio guardado com a página. */
  conferida: boolean
}

const montarChave = (pedido: Pedido, tentativa: number) => JSON.stringify({ pedido, tentativa })

/** Recalcula quando o pedido muda. Enquanto isso, mantém o resultado anterior. */
export function useSimulacao(
  pedido: Pedido | null,
  pedidoInicial: Pedido,
  simulacaoInicial: Simulacao | null,
) {
  const [tentativa, setTentativa] = useState(0)
  const [ligando, setLigando] = useState(false)
  const [resposta, setResposta] = useState<Resposta>(() => ({
    chave: simulacaoInicial && montarChave(pedidoInicial, 0),
    simulacao: simulacaoInicial,
    erro: null,
    conferida: false,
  }))
  const chave = pedido && montarChave(pedido, tentativa)
  const calculando = chave !== null && resposta.chave !== chave
  // O primeiro pedido sai mesmo com o resultado na tela: ele liga a API e traz as taxas do dia.
  const pendente = calculando || (chave !== null && !resposta.conferida)

  useEffect(() => {
    if (!chave || !pendente) return
    const { pedido } = JSON.parse(chave) as { pedido: Pedido }
    const cancelar = new AbortController()

    const espera = setTimeout(async () => {
      const demora = setTimeout(() => setLigando(true), DEMORA_MS)
      cancelar.signal.addEventListener('abort', () => clearTimeout(demora))
      const resultado = await insistir(pedido, cancelar.signal, () => setLigando(true))
      if (cancelar.signal.aborted) return
      clearTimeout(demora)
      setLigando(false)
      setResposta((anterior) => ({
        chave,
        simulacao: resultado.simulacao ?? anterior.simulacao,
        // Se só a conferência falhou, o que está na tela continua valendo.
        erro: anterior.chave === chave ? null : resultado.erro,
        conferida: true,
      }))
    }, ESPERA_MS)

    return () => {
      clearTimeout(espera)
      cancelar.abort()
    }
  }, [chave, pendente])

  return {
    simulacao: resposta.simulacao,
    erro: calculando ? null : resposta.erro,
    calculando,
    ligando: calculando && ligando,
    tentarDeNovo: () => setTentativa((n) => n + 1),
  }
}

/** Repete enquanto a API estiver ligando. */
async function insistir(
  pedido: Pedido,
  signal: AbortSignal,
  aoRepetir: () => void,
): Promise<Resultado> {
  const limite = Date.now() + DESISTE_EM_MS
  while (true) {
    const resultado = await pedir(pedido, signal)
    if (resultado) return resultado
    if (signal.aborted || Date.now() > limite) return falha(FORA_DO_AR)
    aoRepetir()
    await new Promise((resolver) => setTimeout(resolver, ENTRE_TENTATIVAS_MS))
    if (signal.aborted) return falha(FORA_DO_AR)
  }
}

async function pedir(pedido: Pedido, signal: AbortSignal): Promise<Resultado | null> {
  try {
    const resposta = await fetch('/api/simulacoes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pedido),
      signal,
    })
    return await lerResultado(resposta)
  } catch {
    return null
  }
}

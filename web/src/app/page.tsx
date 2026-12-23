import { connection } from 'next/server'
import { Simulador } from '@/componentes/Simulador'
import { buscarUltimaColeta, listarIndicadores, simular } from '@/lib/servidor'
import type { Pedido } from '@/lib/tipos'

const PEDIDO_INICIAL: Pedido = {
  valor_inicial: 5000,
  aporte_mensal: 300,
  prazo_meses: 24,
  percentual_cdi_cdb: 100,
  percentual_cdi_lci_lca: 90,
}

export default async function Pagina() {
  await connection()
  const [indicadores, ultimaColeta, resultado] = await Promise.all([
    listarIndicadores(),
    buscarUltimaColeta(),
    simular(PEDIDO_INICIAL),
  ])

  return (
    <Simulador
      pedidoInicial={PEDIDO_INICIAL}
      resultadoInicial={resultado}
      ultimaColeta={ultimaColeta}
      poupanca={indicadores.find((indicador) => indicador.codigo === 'poupanca')}
    />
  )
}

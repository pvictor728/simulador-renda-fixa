import { connection } from 'next/server'
import { Simulador } from '@/componentes/Simulador'
import { dadosDaPagina } from '@/lib/servidor'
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
  const dados = await dadosDaPagina(PEDIDO_INICIAL)

  return (
    <Simulador
      pedidoInicial={PEDIDO_INICIAL}
      simulacaoInicial={dados?.simulacao}
      ultimaColeta={dados?.ultimaColeta}
      poupanca={dados?.indicadores.find((indicador) => indicador.codigo === 'poupanca')}
    />
  )
}

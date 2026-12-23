import { prazo } from '@/lib/formato'
import type { Pedido, Valores } from '@/lib/tipos'
import { CampoLista } from './CampoLista'
import { CampoNumero } from './CampoNumero'
import { Guilhoche } from './Guilhoche'

const PRAZOS = [3, 6, 12, 18, 24, 36, 48, 60, 84, 120, 180, 240, 360].map((meses) => ({
  valor: meses,
  nome: prazo(meses),
}))
const VALOR_MAXIMO = 10_000_000
const APORTE_MAXIMO = 1_000_000

interface Props {
  inicial: Pedido
  valores: Valores
  aoMudar: (campo: keyof Pedido, valor: number | null) => void
}

export function Pergunta({ inicial, valores, aoMudar }: Props) {
  const meses = valores.prazo_meses ?? inicial.prazo_meses

  return (
    <header className="pergunta">
      <div className="largura">
        <h1>Simulador de renda fixa</h1>
        <form onSubmit={(evento) => evento.preventDefault()}>
          <p className="frase">
            Se eu guardar{' '}
            <CampoNumero
              rotulo="Valor para guardar agora, em reais"
              prefixo="R$"
              inicial={inicial.valor_inicial}
              minimo={0}
              maximo={VALOR_MAXIMO}
              idErro="erro-pergunta"
              aoMudar={(valor) => aoMudar('valor_inicial', valor)}
            />{' '}
            agora e mais{' '}
            <CampoNumero
              rotulo="Valor para guardar por mês, em reais"
              prefixo="R$"
              inicial={inicial.aporte_mensal}
              minimo={0}
              maximo={APORTE_MAXIMO}
              idErro="erro-pergunta"
              aoMudar={(valor) => aoMudar('aporte_mensal', valor)}
            />{' '}
            por mês, durante{' '}
            <CampoLista
              rotulo="Por quanto tempo"
              valor={meses}
              opcoes={PRAZOS}
              aoMudar={(valor) => aoMudar('prazo_meses', valor)}
            />
            , quanto eu teria?
          </p>
          <p id="erro-pergunta" className="erro-pergunta" role="status">
            {erroDe(valores)}
          </p>
        </form>
      </div>
      <Guilhoche />
    </header>
  )
}

function erroDe({ valor_inicial, aporte_mensal }: Valores) {
  if (valor_inicial === null) return 'O valor de agora precisa ser um número de 0 a 10 milhões.'
  if (aporte_mensal === null) return 'O valor por mês precisa ser um número de 0 a 1 milhão.'
  if (valor_inicial === 0 && aporte_mensal === 0) return 'Coloque algum valor para guardar.'
  return null
}

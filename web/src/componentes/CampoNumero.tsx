'use client'

import { useState } from 'react'
import { lerNumero, numero } from '@/lib/formato'

interface Props {
  rotulo: string
  inicial: number
  minimo: number
  maximo: number
  prefixo?: string
  /** Id do texto que explica o erro. */
  idErro: string
  /** Recebe null quando o texto não é um valor válido. */
  aoMudar: (valor: number | null) => void
}

const formatar = (valor: number) => numero(valor, Number.isInteger(valor) ? 0 : 2, 2)

/** Campo que fica no meio de uma frase e cresce com o que é digitado. */
export function CampoNumero({ rotulo, inicial, minimo, maximo, prefixo, idErro, aoMudar }: Props) {
  const [texto, setTexto] = useState(formatar(inicial))
  const valor = validar(texto)

  function validar(texto: string) {
    const valor = lerNumero(texto)
    return valor !== null && valor >= minimo && valor <= maximo ? valor : null
  }

  return (
    <label className="campo">
      {prefixo && <span aria-hidden="true">{prefixo}&nbsp;</span>}
      <span className="elastico" data-texto={texto}>
        <input
          aria-label={rotulo}
          inputMode="decimal"
          autoComplete="off"
          size={1}
          value={texto}
          aria-invalid={valor === null}
          aria-describedby={valor === null ? idErro : undefined}
          onFocus={(evento) => evento.target.select()}
          onChange={(evento) => {
            setTexto(evento.target.value)
            aoMudar(validar(evento.target.value))
          }}
          onBlur={() => valor !== null && setTexto(formatar(valor))}
        />
      </span>
    </label>
  )
}

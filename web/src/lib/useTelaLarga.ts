import { useSyncExternalStore } from 'react'

// O mesmo limite usado no CSS para pôr o detalhe ao lado da lista.
const CONSULTA = '(min-width: 1024px)'

function observar(avisar: () => void) {
  const consulta = window.matchMedia(CONSULTA)
  consulta.addEventListener('change', avisar)
  return () => consulta.removeEventListener('change', avisar)
}

export const useTelaLarga = () =>
  useSyncExternalStore(
    observar,
    () => window.matchMedia(CONSULTA).matches,
    () => false,
  )

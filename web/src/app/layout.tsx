import type { Metadata, Viewport } from 'next'
import { Gabarito } from 'next/font/google'
import type { ReactNode } from 'react'
import './globals.css'

const gabarito = Gabarito({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Simulador de renda fixa',
  description:
    'Descubra quanto seu dinheiro renderia na poupança, no CDB, na LCI/LCA e no Tesouro.',
}

// Usa a tela toda; o CSS desvia do recorte da câmera e da barra do sistema.
export const viewport: Viewport = { viewportFit: 'cover', themeColor: '#f7bf2d' }

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={gabarito.className}>
      <body>{children}</body>
    </html>
  )
}

import type { Metadata, Viewport } from 'next'
import { Gabarito } from 'next/font/google'
import type { ReactNode } from 'react'
import './globals.css'

const gabarito = Gabarito({ subsets: ['latin'] })

const title = 'Simulador de renda fixa'
const description =
  'Descubra quanto seu dinheiro renderia na poupança, no CDB, na LCI/LCA e no Tesouro.'

// Preenchido pela Vercel. O link compartilhado precisa do endereço completo.
const endereco = process.env.VERCEL_PROJECT_PRODUCTION_URL

export const metadata: Metadata = {
  metadataBase: new URL(endereco ? `https://${endereco}` : 'http://localhost:3000'),
  title,
  description,
  openGraph: { title, description, locale: 'pt_BR', type: 'website', url: '/' },
  twitter: { card: 'summary_large_image' },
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

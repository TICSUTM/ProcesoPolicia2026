import '@fontsource-variable/archivo/wdth.css'
import 'katex/dist/katex.min.css'
import './globals.css'
import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: { default: 'Proceso Policía 2026', template: '%s | Proceso Policía 2026' },
  description: 'Simuladores de práctica',
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { themeColor: '#0a3f2f' }

export default function Raiz({ children }: { children: ReactNode }) {
  return <html lang="es"><body>{children}</body></html>
}

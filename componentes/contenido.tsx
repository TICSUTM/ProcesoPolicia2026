'use client'
import { memo, useEffect, useRef } from 'react'
import { normalizarFormulas, tieneFormulas } from '@/lib/mate'

const ENTORNOS = ['equation', 'equation*', 'align', 'align*', 'alignat', 'alignat*', 'gather', 'gather*', 'cases', 'array', 'matrix', 'pmatrix', 'bmatrix', 'vmatrix', 'aligned']

/** Muestra el HTML ya limpiado de una pregunta y dibuja las fórmulas de LaTeX si las hay. */
export const Contenido = memo(function Contenido({ html, className = '', enLinea }: { html: string; className?: string; enLinea?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const listo = tieneFormulas(html) ? normalizarFormulas(html) : html
  useEffect(() => {
    if (!/\\\(|\\\[|\\begin\{/.test(listo)) return
    let vigente = true
    Promise.all([import('katex/contrib/auto-render'), import('katex/contrib/mhchem')]).then(([{ default: dibujar }]) => {
      if (vigente && ref.current)
        dibujar(ref.current, {
          throwOnError: false,
          strict: false,
          delimiters: [
            { left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false },
            ...ENTORNOS.map((e) => ({ left: `\\begin{${e}}`, right: `\\end{${e}}`, display: true })),
          ],
        })
    })
    return () => { vigente = false }
  }, [listo])
  const T = enLinea ? 'span' : 'div'
  return <T ref={ref as never} className={`contenido ${className}`} dangerouslySetInnerHTML={{ __html: listo }} />
})

const escapar = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** Texto sin formato (no HTML) que puede llevar fórmulas. */
export const Texto = ({ children }: { children: string }) => <Contenido enLinea html={escapar(children)} />

'use client'
import { memo, useEffect, useRef } from 'react'

/** Muestra el HTML ya limpiado de una pregunta y dibuja las fórmulas de LaTeX si las hay. */
export const Contenido = memo(function Contenido({ html, className = '' }: { html: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!/\\\(|\\\[|\$\$/.test(html)) return
    import('katex/contrib/auto-render').then(({ default: dibujar }) => {
      if (ref.current)
        dibujar(ref.current, {
          throwOnError: false,
          delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }],
        })
    })
  }, [html])
  return <div ref={ref} className={`contenido ${className}`} dangerouslySetInnerHTML={{ __html: html }} />
})

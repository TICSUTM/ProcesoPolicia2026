'use client'
import { useEffect, useId, useRef, type ReactNode } from 'react'

/** Ventana sobre la página. Se cierra con Esc, con la X o tocando afuera. */
export function Modal({ titulo, cerrar, children }: { titulo: string; cerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} className="modal" aria-labelledby={id} onCancel={(e) => { e.preventDefault(); cerrar() }} onMouseDown={(e) => { if (e.target === e.currentTarget) cerrar() }}>
      <div className="modal-caja">
        <header><h2 id={id}>{titulo}</h2><button type="button" className="cerrar" aria-label="Cerrar" onClick={cerrar}>×</button></header>
        {children}
      </div>
    </dialog>
  )
}

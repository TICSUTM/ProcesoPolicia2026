'use client'
import { startTransition, useActionState, type ReactNode } from 'react'

/** Formulario que muestra debajo el mensaje que devuelve la acción. No borra lo escrito al guardar. */
export function FormAccion({ accion, boton, children, className = 'pila' }: { accion: (p: string | null, f: FormData) => Promise<string | null>; boton: string; children: ReactNode; className?: string }) {
  const [mensaje, enviar, enviando] = useActionState(accion, null)
  return (
    <form className={className} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => enviar(f)) }}>
      {children}
      <div><button className="boton lleno" disabled={enviando}>{enviando ? 'Guardando…' : boton}</button></div>
      {mensaje && <p role="status" className={`aviso ${mensaje.startsWith('Error') ? 'mal' : 'bien'}`} style={{ userSelect: 'text' }}>{mensaje}</p>}
    </form>
  )
}

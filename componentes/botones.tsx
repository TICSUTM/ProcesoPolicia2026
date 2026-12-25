'use client'
import { useState, type ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

export function Enviar({ children, className = 'boton lleno' }: { children: ReactNode; className?: string }) {
  const { pending } = useFormStatus()
  return <button className={className} disabled={pending}>{children}</button>
}

/** Pide una segunda confirmación en el mismo lugar antes de ejecutar la acción. */
export function Confirmar({ accion, texto, pregunta, className = 'enlace rojo' }: { accion: () => Promise<void>; texto: string; pregunta: string; className?: string }) {
  const [abierto, setAbierto] = useState(false)
  if (!abierto) return <button type="button" className={className} onClick={() => setAbierto(true)}>{texto}</button>
  return (
    <form action={async () => { await accion(); setAbierto(false) }} className="fila aviso mal" role="alertdialog" aria-label={pregunta}>
      <span>{pregunta}</span>
      <Enviar className="boton rojo">{texto}</Enviar>
      <button type="button" className="enlace" onClick={() => setAbierto(false)}>Cancelar</button>
    </form>
  )
}

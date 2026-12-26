'use client'
import { useState, useTransition } from 'react'
import { Modal } from '@/componentes/modal'
import { crearSeccion, eliminarSeccion, moverBancos, renombrarSeccion } from '../acciones'

export type Seccion = { id: number; nombre: string }
const SIN_RED = 'No se pudo guardar. Revisa tu conexión y vuelve a intentarlo.'

export function ElegirSeccion({ secciones, valor, cambiar, nueva, cambiarNueva }: { secciones: Seccion[]; valor: string; cambiar: (v: string) => void; nueva: string; cambiarNueva: (v: string) => void }) {
  return (
    <div className="rejilla">
      <label className="campo">Sección
        <select value={valor} onChange={(e) => cambiar(e.target.value)}>
          <option value="" disabled>Elige una sección</option>
          {secciones.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          <option value="nueva">Nueva sección…</option>
          <option value="ninguna">Sin sección</option>
        </select>
      </label>
      {valor === 'nueva' && <label className="campo">Nombre de la nueva sección<input value={nueva} onChange={(e) => cambiarNueva(e.target.value)} maxLength={100} /></label>}
    </div>
  )
}

/** Convierte lo elegido en un número de sección, creándola si es nueva. null = sin sección. */
export async function resolverSeccion(valor: string, nueva: string): Promise<{ id: number | null } | { error: string }> {
  if (!valor) return { error: 'Elige a qué sección van los bancos.' }
  if (valor === 'ninguna') return { id: null }
  if (valor === 'nueva') return crearSeccion(nueva)
  return { id: Number(valor) }
}

export function NuevaSeccion() {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <button type="button" className="boton" onClick={() => setAbierto(true)}>Nueva sección</button>
      {abierto && <FormNombre titulo="Nueva sección" boton="Crear sección" inicial="" cerrar={() => setAbierto(false)} guardar={async (n) => { const r = await crearSeccion(n); return 'error' in r ? r.error : null }} />}
    </>
  )
}

function FormNombre({ titulo, boton, inicial, cerrar, guardar, children }: { titulo: string; boton: string; inicial: string; cerrar: () => void; guardar: (n: string) => Promise<string | null>; children?: React.ReactNode }) {
  const [nombre, setNombre] = useState(inicial)
  const [error, setError] = useState('')
  const [guardando, empezar] = useTransition()
  return (
    <Modal titulo={titulo} cerrar={cerrar}>
      <form className="pila" onSubmit={(e) => { e.preventDefault(); empezar(async () => { try { const m = await guardar(nombre); if (m) setError(m); else cerrar() } catch { setError(SIN_RED) } }) }}>
        <label className="campo">Nombre de la sección<input autoFocus value={nombre} onChange={(e) => { setNombre(e.target.value); setError('') }} required maxLength={100} /></label>
        {error && <p className="aviso mal" role="alert">{error}</p>}
        <div className="fila"><button className="boton lleno" disabled={guardando}>{guardando ? 'Guardando…' : boton}</button><button type="button" className="enlace" onClick={cerrar}>Cancelar</button></div>
      </form>
      {children}
    </Modal>
  )
}

export function EditarSeccion({ seccion, cerrar }: { seccion: Seccion; cerrar: () => void }) {
  const [error, setError] = useState('')
  const [borrando, empezar] = useTransition()
  return (
    <FormNombre titulo="Editar sección" boton="Guardar nombre" inicial={seccion.nombre} cerrar={cerrar} guardar={(n) => renombrarSeccion(seccion.id, n)}>
      <div className="pila junta" style={{ borderTop: '1px solid var(--formulario-claro)', paddingTop: '1rem' }}>
        <p className="suave chico">Al eliminar la sección, sus bancos y preguntas se conservan y pasan a «Sin sección».</p>
        <div><button type="button" className="boton rojo" disabled={borrando} onClick={() => empezar(async () => { try { const m = await eliminarSeccion(seccion.id); if (m) setError(m); else cerrar() } catch { setError(SIN_RED) } })}>Eliminar sección</button></div>
        {error && <p className="aviso mal" role="alert">{error}</p>}
      </div>
    </FormNombre>
  )
}

export function MoverBancos({ ids, secciones, cerrar, listo }: { ids: number[]; secciones: Seccion[]; cerrar: () => void; listo: () => void }) {
  const [valor, setValor] = useState('')
  const [nueva, setNueva] = useState('')
  const [error, setError] = useState('')
  const [moviendo, empezar] = useTransition()
  return (
    <Modal titulo={`Mover ${ids.length} ${ids.length === 1 ? 'banco' : 'bancos'}`} cerrar={cerrar}>
      <form className="pila" onSubmit={(e) => {
        e.preventDefault(); setError('')
        empezar(async () => {
          try {
            const r = await resolverSeccion(valor, nueva)
            if ('error' in r) return setError(r.error)
            setValor(String(r.id ?? 'ninguna'))
            const m = await moverBancos(ids, r.id)
            if (m) setError(m)
            else listo()
          } catch { setError(SIN_RED) }
        })
      }}>
        <ElegirSeccion secciones={secciones} valor={valor} cambiar={setValor} nueva={nueva} cambiarNueva={setNueva} />
        <p className="suave chico">Los simuladores que usan estos bancos siguen funcionando igual.</p>
        {error && <p className="aviso mal" role="alert">{error}</p>}
        <div className="fila"><button className="boton lleno" disabled={moviendo || !valor}>{moviendo ? 'Moviendo…' : 'Mover'}</button><button type="button" className="enlace" onClick={cerrar}>Cancelar</button></div>
      </form>
    </Modal>
  )
}

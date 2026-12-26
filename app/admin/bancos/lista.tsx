'use client'
import Link from 'next/link'
import { useEffect, useState, useTransition } from 'react'
import { Modal } from '@/componentes/modal'
import { eliminarBancos, vaciarBancos } from '../acciones'
import { EditarSeccion, MoverBancos, type Seccion } from './secciones'

export type Banco = { id: number; nombre: string; seccion: number | null; n: number; usos: string[] }
const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const cuantos = (n: number, uno: string, varios: string) => `${n.toLocaleString('es-EC')} ${n === 1 ? uno : varios}`

export function ListaBancos({ bancos, secciones }: { bancos: Banco[]; secciones: Seccion[] }) {
  const [texto, setTexto] = useState('')
  const [filtro, setFiltro] = useState<'todos' | 'usados' | 'libres'>('todos')
  const [ids, setIds] = useState<number[]>([])
  const [confirmar, setConfirmar] = useState<'vaciar' | 'eliminar' | 'mover' | null>(null)
  const [editar, setEditar] = useState<Seccion | null>(null)
  const [plegadas, setPlegadas] = useState<number[]>([])
  useEffect(() => { try { setPlegadas(JSON.parse(localStorage.getItem('secciones-plegadas') ?? '[]')) } catch {} }, [])
  const plegar = (id: number) => {
    const v = plegadas.includes(id) ? plegadas.filter((x) => x !== id) : [...plegadas, id]
    setPlegadas(v)
    try { localStorage.setItem('secciones-plegadas', JSON.stringify(v)) } catch {}
  }
  const ver = bancos.filter((b) => (filtro === 'todos' || (filtro === 'usados') === b.usos.length > 0) && simple(b.nombre).includes(simple(texto.trim())))
  // Solo cuentan los marcados que se ven: así nunca se elimina algo oculto por la búsqueda.
  const elegidos = ver.filter((b) => ids.includes(b.id))
  const conPreguntas = elegidos.filter((b) => b.n > 0)
  const todos = ver.length > 0 && elegidos.length === ver.length
  const filtrando = filtro !== 'todos' || texto.trim() !== ''
  const grupos = [...secciones.map((s) => ({ ...s, seccion: s as Seccion | null })), { id: 0, nombre: 'Sin sección', seccion: null }]
    .map((g) => ({ ...g, suyos: ver.filter((b) => (b.seccion ?? 0) === g.id) }))
    .filter((g) => g.suyos.length || (!filtrando && g.seccion))
  const marcar = (bs: Banco[], si: boolean) => setIds(si ? [...new Set([...ids, ...bs.map((b) => b.id)])] : ids.filter((x) => !bs.some((b) => b.id === x)))
  return (
    <div className="pila">
      <div className="herramientas dos">
        <label><span className="oculto">Buscar banco</span><input type="search" placeholder="Buscar banco" value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
        <label><span className="oculto">Mostrar</span>
          <select value={filtro} onChange={(e) => setFiltro(e.target.value as 'todos')}>
            <option value="todos">Todos</option><option value="usados">En algún simulador</option><option value="libres">Sin usar</option>
          </select>
        </label>
      </div>
      <div className="hoja">
        <div className="seleccion">
          <label className="opcion"><input type="checkbox" checked={todos} disabled={!ver.length} ref={(e) => { if (e) e.indeterminate = elegidos.length > 0 && !todos }} onChange={() => setIds(todos ? [] : ver.map((b) => b.id))} />
            <span role="status">{elegidos.length ? cuantos(elegidos.length, 'banco marcado', 'bancos marcados') : 'Marcar todos'}</span></label>
          <div className="fila">
            <button type="button" className="boton" disabled={!elegidos.length} onClick={() => setConfirmar('mover')}>Mover</button>
            <button type="button" className="boton" disabled={!conPreguntas.length} onClick={() => setConfirmar('vaciar')}>Vaciar</button>
            <button type="button" className="boton rojo" disabled={!elegidos.length} onClick={() => setConfirmar('eliminar')}>Eliminar</button>
          </div>
        </div>
      </div>
      {grupos.map((g) => {
        const m = g.suyos.filter((b) => ids.includes(b.id)).length
        const abierta = filtrando || !plegadas.includes(g.id)
        return (
          <section className="hoja grupo-bancos" key={g.id} aria-label={g.nombre}>
            <header>
              <input type="checkbox" aria-label={`Marcar la sección ${g.nombre}`} disabled={!g.suyos.length} checked={m > 0 && m === g.suyos.length} ref={(e) => { if (e) e.indeterminate = m > 0 && m < g.suyos.length }} onChange={() => marcar(g.suyos, m < g.suyos.length)} />
              <button type="button" className="plegar" aria-expanded={abierta} disabled={filtrando} onClick={() => plegar(g.id)}>
                <h2>{g.nombre}</h2><span className="suave chico num">{cuantos(g.suyos.length, 'banco', 'bancos')}, {cuantos(g.suyos.reduce((t, b) => t + b.n, 0), 'pregunta', 'preguntas')}</span>
              </button>
              {g.seccion && <div className="fila"><button type="button" className="enlace" onClick={() => setEditar(g.seccion)}>Editar<span className="oculto"> sección {g.nombre}</span></button><Link className="boton" href={`/admin/bancos/subir?seccion=${g.id}`}>Subir XML<span className="oculto"> a {g.nombre}</span></Link></div>}
            </header>
            {abierta && (
              <ul className="lista">
                {g.suyos.map((b) => (
                  <li key={b.id}>
                    <input type="checkbox" aria-label={`Marcar ${b.nombre}`} checked={ids.includes(b.id)} onChange={() => marcar([b], !ids.includes(b.id))} />
                    <div className="cuerpo"><Link href={`/admin/bancos/${b.id}`}>{b.nombre}</Link>
                      <span className="suave chico">{b.usos.length ? `Se usa en ${b.usos.slice(0, 3).join(', ')}${b.usos.length > 3 ? ` y ${b.usos.length - 3} más` : ''}` : 'Sin usar'}</span></div>
                    <span className="num">{b.n ? cuantos(b.n, 'pregunta', 'preguntas') : 'Vacío'}</span>
                    <Link className="boton" href={`/admin/bancos/subir?banco=${b.id}`}>Agregar<span className="oculto"> preguntas a {b.nombre}</span></Link>
                  </li>
                ))}
                {!g.suyos.length && <li className="vacio">Esta sección está vacía. Sube un XML aquí, o marca bancos y muévelos.</li>}
              </ul>
            )}
          </section>
        )
      })}
      {!grupos.length && <p className="hoja vacio">Ningún banco coincide.</p>}
      {editar && <EditarSeccion seccion={editar} cerrar={() => setEditar(null)} />}
      {confirmar === 'mover' && <MoverBancos ids={elegidos.map((b) => b.id)} secciones={secciones} cerrar={() => setConfirmar(null)} listo={() => { setIds([]); setConfirmar(null) }} />}
      {(confirmar === 'vaciar' || confirmar === 'eliminar') && <Borrar vaciar={confirmar === 'vaciar'} bancos={confirmar === 'vaciar' ? conPreguntas : elegidos} cerrar={() => setConfirmar(null)} listo={() => { setIds([]); setConfirmar(null) }} />}
    </div>
  )
}

function Borrar({ vaciar, bancos, cerrar, listo }: { vaciar: boolean; bancos: Banco[]; cerrar: () => void; listo: () => void }) {
  const [error, setError] = useState(false)
  const [borrando, empezar] = useTransition()
  const usos = [...new Set(bancos.flatMap((b) => b.usos))]
  const titulo = `${vaciar ? 'Vaciar' : 'Eliminar'} ${cuantos(bancos.length, 'banco', 'bancos')}`
  return (
    <Modal titulo={titulo} cerrar={cerrar}>
      <p>Se borrarán <strong>{cuantos(bancos.reduce((s, b) => s + b.n, 0), 'pregunta', 'preguntas')}</strong> y no se puede deshacer. {vaciar && 'Los bancos quedan vacíos, listos para cargar otras. '}Las notas de tus alumnos se conservan.</p>
      <ul className="elegir" style={{ margin: 0, listStylePosition: 'inside' }}>{bancos.map((b) => <li key={b.id}>{b.nombre}</li>)}</ul>
      {usos.length > 0 && (
        <div className="aviso"><p>{usos.length === 1 ? 'Este simulador se quedará' : 'Estos simuladores se quedarán'} sin esas preguntas{vaciar && ' hasta que cargues otras'}:</p>
          <ul style={{ margin: '0.3rem 0 0', paddingLeft: '1.2rem', maxHeight: '8rem', overflowY: 'auto' }}>{usos.map((u, i) => <li key={i}>{u}</li>)}</ul></div>
      )}
      {error && <p className="aviso mal" role="alert">No se pudo completar. Revisa tu conexión y vuelve a intentarlo.</p>}
      <div className="fila">
        <button type="button" className="boton rojo" disabled={borrando} onClick={() => { setError(false); empezar(async () => { try { await (vaciar ? vaciarBancos : eliminarBancos)(bancos.map((b) => b.id)); listo() } catch { setError(true) } }) }}>{borrando ? 'Borrando…' : titulo}</button>
        <button type="button" className="enlace" onClick={cerrar}>Cancelar</button>
      </div>
    </Modal>
  )
}

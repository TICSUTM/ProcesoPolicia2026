'use client'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Modal } from '@/componentes/modal'
import { eliminarBancos, vaciarBancos } from '../acciones'

export type Banco = { id: number; nombre: string; n: number; usos: string[] }
const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const cuantos = (n: number, uno: string, varios: string) => `${n.toLocaleString('es-EC')} ${n === 1 ? uno : varios}`

export function ListaBancos({ bancos }: { bancos: Banco[] }) {
  const [texto, setTexto] = useState('')
  const [filtro, setFiltro] = useState<'todos' | 'usados' | 'libres'>('todos')
  const [ids, setIds] = useState<number[]>([])
  const [confirmar, setConfirmar] = useState<'vaciar' | 'eliminar' | null>(null)
  const ver = bancos.filter((b) => (filtro === 'todos' || (filtro === 'usados') === b.usos.length > 0) && simple(b.nombre).includes(simple(texto.trim())))
  // Solo cuentan los marcados que se ven: así nunca se elimina algo oculto por la búsqueda.
  const elegidos = ver.filter((b) => ids.includes(b.id))
  const conPreguntas = elegidos.filter((b) => b.n > 0)
  const todos = ver.length > 0 && elegidos.length === ver.length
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
            <button type="button" className="boton" disabled={!conPreguntas.length} onClick={() => setConfirmar('vaciar')}>Vaciar</button>
            <button type="button" className="boton rojo" disabled={!elegidos.length} onClick={() => setConfirmar('eliminar')}>Eliminar</button>
          </div>
        </div>
        <ul className="lista">
          {ver.map((b) => (
            <li key={b.id}>
              <input type="checkbox" aria-label={`Marcar ${b.nombre}`} checked={ids.includes(b.id)} onChange={() => setIds(ids.includes(b.id) ? ids.filter((x) => x !== b.id) : [...ids, b.id])} />
              <div className="cuerpo"><Link href={`/admin/bancos/${b.id}`}>{b.nombre}</Link>
                <span className="suave chico">{b.usos.length ? `Se usa en ${b.usos.slice(0, 3).join(', ')}${b.usos.length > 3 ? ` y ${b.usos.length - 3} más` : ''}` : 'Sin usar'}</span></div>
              <span className="num">{b.n ? cuantos(b.n, 'pregunta', 'preguntas') : 'Vacío'}</span>
              <Link className="boton" href={`/admin/bancos/subir?banco=${b.id}`}>Agregar<span className="oculto"> preguntas a {b.nombre}</span></Link>
            </li>
          ))}
          {!ver.length && <li className="vacio">Ningún banco coincide.</li>}
        </ul>
      </div>
      {confirmar && <Borrar vaciar={confirmar === 'vaciar'} bancos={confirmar === 'vaciar' ? conPreguntas : elegidos} cerrar={() => setConfirmar(null)} listo={() => { setIds([]); setConfirmar(null) }} />}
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

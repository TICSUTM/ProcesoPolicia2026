'use client'
import Link from 'next/link'
import { useState } from 'react'
import type { Situacion, Tarjeta } from '@/lib/tablero'
import { Portada } from './portada'

export type Vista = 'tarjetas' | 'lista'
const FILTROS: [Situacion | 'todos', string][] = [['todos', 'Todos'], ['nuevo', 'Sin empezar'], ['en-curso', 'En curso'], ['practicado', 'Practicados']]
const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function Tablero({ simuladores, vistaInicial }: { simuladores: Tarjeta[]; vistaInicial: Vista }) {
  const [vista, setVista] = useState(vistaInicial)
  const [filtro, setFiltro] = useState<Situacion | 'todos'>('todos')
  const [texto, setTexto] = useState('')
  const cambiarVista = (v: Vista) => {
    setVista(v)
    document.cookie = `vista=${v}; path=/; max-age=31536000; samesite=lax`
  }
  const ver = simuladores.filter((s) => (filtro === 'todos' || s.situacion === filtro) && simple(s.nombre).includes(simple(texto.trim())))
  return (
    <>
      <div className="herramientas">
        <label><span className="oculto">Buscar simulador</span><input type="search" placeholder="Buscar" value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
        <label><span className="oculto">Mostrar</span>
          <select value={filtro} onChange={(e) => setFiltro(e.target.value as Situacion)}>
            {FILTROS.map(([k, t]) => <option key={k} value={k}>{t} ({k === 'todos' ? simuladores.length : simuladores.filter((s) => s.situacion === k).length})</option>)}
          </select>
        </label>
        <div className="conmutador" role="group" aria-label="Forma de ver">
          {(['tarjetas', 'lista'] as const).map((v) => <button key={v} type="button" aria-pressed={vista === v} onClick={() => cambiarVista(v)}>{v === 'tarjetas' ? 'Tarjetas' : 'Lista'}</button>)}
        </div>
      </div>
      {!ver.length && <p className="hoja vacio" role="status">Ningún simulador coincide. Cambia la búsqueda o elige «Todos».</p>}
      <ul className={vista === 'tarjetas' ? 'tarjetas' : 'lista hoja'}>
        {ver.map((s) => vista === 'tarjetas' ? (
          <li key={s.id} className="tarjeta">
            <Portada semilla={s.id} />
            <div className="interior">
              <h3><Link href={`/simulador/${s.id}`}>{s.nombre}</Link></h3>
              <p className="suave chico">{s.detalle}</p>
              <Etiquetas s={s} />
              <div className="pie">
                <Nota s={s} />
                <span className={`boton ${s.principal ? 'lleno' : ''}`} aria-hidden="true">{s.accion}</span>
              </div>
            </div>
          </li>
        ) : (
          <li key={s.id}>
            <div className="cuerpo"><h3>{s.nombre}</h3><p className="suave chico">{s.detalle}</p></div>
            <Etiquetas s={s} />
            <div style={{ flex: '0 1 11rem' }}><Nota s={s} /></div>
            <Link className={`boton ${s.principal ? 'lleno' : ''}`} href={`/simulador/${s.id}`}>{s.accion}<span className="oculto"> {s.nombre}</span></Link>
          </li>
        ))}
      </ul>
    </>
  )
}

function Etiquetas({ s }: { s: Tarjeta }) {
  if (!s.borrador && !s.aviso && s.situacion !== 'en-curso') return null
  return (
    <div className="fila">
      {s.situacion === 'en-curso' && <span className="estado ambar">En curso</span>}
      {s.aviso && <span className="estado gris">{s.aviso}</span>}
      {s.borrador && <span className="estado gris">Borrador</span>}
    </div>
  )
}

function Nota({ s }: { s: Tarjeta }) {
  if (s.porcentaje === null) return <p className="suave chico">{s.situacion === 'en-curso' ? 'Termínalo para ver tu nota' : 'Sin practicar todavía'}</p>
  return (
    <div className="tema chico">
      <span>Mejor nota</span><strong className="num">{s.nota}</strong>
      <div className="medida"><i style={{ width: `${s.porcentaje}%` }} /></div>
    </div>
  )
}

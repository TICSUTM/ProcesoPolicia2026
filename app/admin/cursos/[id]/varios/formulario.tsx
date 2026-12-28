'use client'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { crearVarios, type Ajustes as Datos } from '../../../acciones'
import { Ajustes, Mezclar, type Alumno } from '../../../ajustes'

type Banco = { id: number; nombre: string; n: number; seccion: string | null }
type Fila = { nombre: string; cantidad: string }
const simple = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

export function FormVarios({ curso, temas: bancos, alumnos, existentes }: { curso: number; temas: Banco[]; alumnos: Alumno[]; existentes: string[] }) {
  const [d, setD] = useState<Datos>({
    curso, instrucciones: '', minutos: '20', intentos: '', notaMax: '10', penalizacion: '0', mezclarPreguntas: true, mezclarOpciones: true,
    revision: 'final', abre: '', cierra: '', publicado: true, alumnos: [],
  })
  const [filas, setFilas] = useState<Record<number, Fila>>({})
  const [paraTodos, setParaTodos] = useState('20')
  const [buscar, setBuscar] = useState('')
  const [error, setError] = useState('')
  const [creando, empezar] = useTransition()
  const pon = (x: Partial<Datos>) => setD((v) => ({ ...v, ...x }))

  // Si un banco tiene menos preguntas que las pedidas para todos, toma las que hay.
  const tope = (b: Banco, c: string) => (c === '' ? '' : String(Math.min(b.n, Math.max(1, Math.floor(Number(c)) || 1))))
  const marcar = (bs: Banco[], si: boolean) => setFilas((v) => {
    const r = { ...v }
    for (const b of bs) if (!si) delete r[b.id]; else if (!r[b.id] && b.n) r[b.id] = { nombre: b.nombre, cantidad: tope(b, paraTodos) }
    return r
  })
  const cambiar = (id: number, x: Partial<Fila>) => setFilas((v) => ({ ...v, [id]: { ...v[id], ...x } }))
  const cambiarTodos = (c: string) => {
    setParaTodos(c)
    setFilas((v) => Object.fromEntries(bancos.filter((b) => v[b.id]).map((b) => [b.id, { ...v[b.id], cantidad: tope(b, c) }])))
  }
  const elegidos = bancos.filter((b) => filas[b.id])
  const visibles = bancos.filter((b) => filas[b.id] || simple(`${b.seccion ?? ''} ${b.nombre}`).includes(simple(buscar)))
  const secciones = [...new Set(visibles.map((b) => b.seccion))]
  const repetidos = new Set(existentes.map(simple))
  const n = elegidos.length

  return (
    <form className="pila" style={{ gap: '1.75rem' }} onSubmit={(e) => {
      e.preventDefault(); setError('')
      empezar(async () => {
        const m = await crearVarios(d, elegidos.map((b) => ({ banco: b.id, nombre: filas[b.id].nombre, cantidad: Number(filas[b.id].cantidad) })))
        if (m) setError(m)
      })
    }}>
      <div className="hoja aire pila">
        <h2>Bancos y preguntas</h2>
        <div className="rejilla">
          <label className="campo">Preguntas para todos<input type="number" inputMode="numeric" min={1} value={paraTodos} onChange={(e) => cambiarTodos(e.target.value)} /><small>Después puedes cambiar la cantidad de cada uno.</small></label>
          {bancos.length > 8 && <label className="campo">Buscar banco o sección<input type="search" value={buscar} onChange={(e) => setBuscar(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }} /></label>}
        </div>
        {secciones.map((s) => {
          const suyos = visibles.filter((b) => b.seccion === s)
          const utiles = suyos.filter((b) => b.n)
          const m = utiles.filter((b) => filas[b.id]).length
          const titulo = s ?? 'Sin sección'
          return (
            <section className="hoja grupo-bancos" key={titulo} aria-label={titulo}>
              <header><label className="opcion"><input type="checkbox" disabled={!utiles.length} checked={m > 0 && m === utiles.length} ref={(e) => { if (e) e.indeterminate = m > 0 && m < utiles.length }} onChange={() => marcar(utiles, m < utiles.length)} />
                <span><strong>{titulo}</strong> <span className="suave chico num">{m} de {suyos.length} marcados</span></span></label></header>
              {suyos.map((b) => {
                const f = filas[b.id]
                return (
                  <div className={`varios ${f ? 'marcado' : ''}`} key={b.id}>
                    <input id={`b${b.id}`} type="checkbox" disabled={!b.n} checked={!!f} onChange={() => marcar([b], !f)} />
                    <label htmlFor={`b${b.id}`}>{b.nombre}</label>
                    <span className="suave num chico">{b.n ? `${b.n.toLocaleString('es-EC')} preguntas` : 'Vacío'}</span>
                    {f && (
                      <div className="detalle">
                        <label className="campo chico">Nombre del simulador<input value={f.nombre} onChange={(e) => cambiar(b.id, { nombre: e.target.value })} required maxLength={200} />
                          {repetidos.has(simple(f.nombre)) && <small style={{ color: 'var(--ambar)' }}>Este curso ya tiene un simulador con ese nombre.</small>}</label>
                        <label className="campo chico">Preguntas<input type="number" inputMode="numeric" min={1} max={b.n} value={f.cantidad} onChange={(e) => cambiar(b.id, { cantidad: e.target.value })} required /></label>
                      </div>
                    )}
                  </div>
                )
              })}
            </section>
          )
        })}
        {!visibles.length && <p className="suave">Ningún banco coincide.</p>}
      </div>

      <div className="hoja aire pila">
        <h2>Ajustes para todos</h2>
        <label className="campo">Instrucciones (opcional)<textarea value={d.instrucciones} onChange={(e) => pon({ instrucciones: e.target.value })} style={{ minHeight: '4rem' }} /></label>
        <Mezclar d={d} pon={pon} />
      </div>
      <Ajustes d={d} pon={pon} alumnos={alumnos} varios />

      {error && <p className="aviso mal" role="alert">{error}</p>}
      <div className="fila">
        <button className="boton lleno" disabled={creando || !n}>{creando ? 'Creando…' : n ? `Crear ${n} ${n === 1 ? 'simulador' : 'simuladores'}` : 'Marca al menos un banco'}</button>
        <Link className="enlace" href={`/admin/cursos/${curso}`}>Cancelar</Link>
      </div>
    </form>
  )
}

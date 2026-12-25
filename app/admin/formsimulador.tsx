'use client'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { guardarSimulador, type DatosSimulador } from './acciones'

type Tema = { id: number; nombre: string; n: number }
type P = { id: number; tematica_id: number; texto: string }
type Alumno = { id: number; nombre: string; porCurso: boolean }

export function FormSimulador({ inicial, temas, preguntas, alumnos }: { inicial: DatosSimulador; temas: Tema[]; preguntas: P[]; alumnos: Alumno[] }) {
  const [d, setD] = useState(inicial)
  const [error, setError] = useState('')
  const [guardando, empezar] = useTransition()
  const pon = (x: Partial<DatosSimulador>) => setD((v) => ({ ...v, ...x }))
  const cantidad = (id: number) => d.tematicas.find((t) => t.id === id)?.cantidad ?? 0
  const ponCantidad = (id: number, c: number) => pon({ tematicas: [...d.tematicas.filter((t) => t.id !== id), { id, cantidad: c }] })
  const total = d.seleccion === 'azar' ? d.tematicas.reduce((s, t) => s + (t.cantidad || 0), 0) : d.preguntas.length
  const alternar = (l: number[], x: number) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x])
  const min = Number(d.minutos)

  return (
    <form className="pila" style={{ gap: '1.75rem' }} onSubmit={(e) => { e.preventDefault(); setError(''); empezar(async () => { const m = await guardarSimulador(d); if (m) setError(m) }) }}>
      <div className="hoja aire pila">
        <label className="campo">Nombre<input value={d.nombre} onChange={(e) => pon({ nombre: e.target.value })} required maxLength={200} placeholder="Ejemplo: Pasado simple" /></label>
        <label className="campo">Instrucciones (opcional)<textarea value={d.instrucciones} onChange={(e) => pon({ instrucciones: e.target.value })} style={{ minHeight: '4rem' }} /></label>
      </div>

      <fieldset className="hoja aire">
        <div className="pila">
          <h2>Preguntas</h2>
          <div>
            <label className="opcion"><input type="radio" name="sel" checked={d.seleccion === 'azar'} onChange={() => pon({ seleccion: 'azar' })} /><span>Al azar por temática <span className="suave">(cambian en cada intento)</span></span></label>
            <label className="opcion"><input type="radio" name="sel" checked={d.seleccion === 'fija'} onChange={() => pon({ seleccion: 'fija' })} /><span>Preguntas que yo elija</span></label>
          </div>
          {d.seleccion === 'azar' ? (
            <div className="tabla"><table className="datos">
              <thead><tr><th>Temática</th><th>Cuántas tomar</th></tr></thead>
              <tbody>{temas.map((t) => (
                <tr key={t.id}><td style={{ verticalAlign: 'middle' }}>{t.nombre}</td><td>
                  <div className="fila" style={{ flexWrap: 'nowrap' }}>
                    <input type="number" inputMode="numeric" min={0} max={t.n} style={{ width: '5.5rem' }} aria-label={`Preguntas de ${t.nombre}`} value={cantidad(t.id) || ''} placeholder="0" onChange={(e) => ponCantidad(t.id, Math.floor(Number(e.target.value)) || 0)} />
                    <span className="suave num" style={{ whiteSpace: 'nowrap' }}>de {t.n}</span>
                    <button type="button" className="enlace" disabled={!t.n} onClick={() => ponCantidad(t.id, t.n)}>Todas</button>
                  </div>
                  {cantidad(t.id) > t.n && <p className="chico" style={{ color: 'var(--rojo)' }}>Solo hay {t.n}.</p>}
                </td></tr>
              ))}</tbody>
            </table></div>
          ) : temas.filter((t) => t.n).map((t) => {
            const suyas = preguntas.filter((p) => p.tematica_id === t.id)
            const elegidas = suyas.filter((p) => d.preguntas.includes(p.id)).length
            return (
              <details key={t.id}><summary>{t.nombre} <span className="suave num" style={{ fontWeight: 400 }}>{elegidas} de {t.n}</span></summary>
                <div style={{ maxHeight: '22rem', overflowY: 'auto', paddingLeft: '0.3rem' }}>
                  {suyas.map((p) => <label className="opcion" key={p.id}><input type="checkbox" checked={d.preguntas.includes(p.id)} onChange={() => pon({ preguntas: alternar(d.preguntas, p.id) })} /><span>{p.texto}</span></label>)}
                </div>
              </details>
            )
          })}
          <p role="status"><strong className="num">{total} {total === 1 ? 'pregunta' : 'preguntas'} en total</strong>{total > 0 && min > 0 && `, unos ${min * 60 / total >= 90 ? `${(min / total).toLocaleString('es-EC', { maximumFractionDigits: 1 })} minutos` : `${Math.round(min * 60 / total)} segundos`} para cada una`}</p>
          <div>
            <label className="opcion"><input type="checkbox" checked={d.mezclarPreguntas} onChange={(e) => pon({ mezclarPreguntas: e.target.checked })} />Mezclar el orden de las preguntas</label>
            <label className="opcion"><input type="checkbox" checked={d.mezclarOpciones} onChange={(e) => pon({ mezclarOpciones: e.target.checked })} />Mezclar el orden de las opciones</label>
          </div>
        </div>
      </fieldset>

      <div className="hoja aire pila">
        <h2>Tiempo y calificación</h2>
        <div className="rejilla">
          <label className="campo">Minutos<input type="number" inputMode="numeric" min={1} max={1440} value={d.minutos} onChange={(e) => pon({ minutos: e.target.value })} /><small>Vacío: sin límite</small></label>
          <label className="campo">Intentos por alumno<input type="number" inputMode="numeric" min={1} value={d.intentos} onChange={(e) => pon({ intentos: e.target.value })} /><small>Vacío: ilimitados</small></label>
          <label className="campo">Nota máxima<input inputMode="decimal" value={d.notaMax} onChange={(e) => pon({ notaMax: e.target.value })} /><small>Por ejemplo 10, 20 o 1000</small></label>
          <label className="campo">Resta por incorrecta<input inputMode="decimal" value={d.penalizacion} onChange={(e) => pon({ penalizacion: e.target.value })} /><small>0 no resta; 0,25 quita un cuarto de pregunta</small></label>
        </div>
        <label className="campo">Respuestas correctas
          <select value={d.revision} onChange={(e) => pon({ revision: e.target.value as DatosSimulador['revision'] })}>
            <option value="inmediata">Se pueden comprobar después de cada pregunta</option>
            <option value="final">Se muestran al terminar</option>
            <option value="nunca">No se muestran, solo la nota</option>
          </select>
        </label>
      </div>

      <div className="hoja aire pila">
        <h2>Quién lo ve y cuándo</h2>
        <label className="opcion"><input type="checkbox" checked={d.publicado} onChange={(e) => pon({ publicado: e.target.checked })} /><span>Publicado <span className="suave">(si no, queda como borrador y solo lo ves tú)</span></span></label>
        <div className="rejilla">
          <label className="campo">Abre (opcional)<input type="datetime-local" value={d.abre} onChange={(e) => pon({ abre: e.target.value })} /></label>
          <label className="campo">Cierra (opcional)<input type="datetime-local" value={d.cierra} onChange={(e) => pon({ cierra: e.target.value })} /></label>
        </div>
        <div>
          <h3>Alumnos</h3>
          <p className="suave chico">Quienes tienen el curso completo lo ven siempre. Marca a otros para darles solo este simulador.</p>
          {alumnos.map((a) => (
            <label className="opcion" key={a.id}><input type="checkbox" disabled={a.porCurso} checked={a.porCurso || d.alumnos.includes(a.id)} onChange={() => pon({ alumnos: alternar(d.alumnos, a.id) })} /><span>{a.nombre}{a.porCurso && <span className="suave"> (tiene el curso)</span>}</span></label>
          ))}
          {!alumnos.length && <p>Todavía no hay alumnos. <Link href="/admin/usuarios">Crear alumnos</Link></p>}
        </div>
      </div>

      {error && <p className="aviso mal" role="alert">{error}</p>}
      <div className="fila"><button className="boton lleno" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar simulador'}</button><Link className="enlace" href={`/admin/cursos/${d.curso}`}>Cancelar</Link></div>
    </form>
  )
}

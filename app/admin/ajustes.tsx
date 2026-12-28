'use client'
import Link from 'next/link'
import type { Ajustes as Datos } from './acciones'

export type Alumno = { id: number; nombre: string; porCurso: boolean }
type Props = { d: Datos; pon: (x: Partial<Datos>) => void }

export function Mezclar({ d, pon }: Props) {
  return (
    <div>
      <label className="opcion"><input type="checkbox" checked={d.mezclarPreguntas} onChange={(e) => pon({ mezclarPreguntas: e.target.checked })} />Mezclar el orden de las preguntas</label>
      <label className="opcion"><input type="checkbox" checked={d.mezclarOpciones} onChange={(e) => pon({ mezclarOpciones: e.target.checked })} />Mezclar el orden de las opciones</label>
    </div>
  )
}

/** Tiempo, calificación, fechas y alumnos. La usan el simulador individual y la creación de varios. */
export function Ajustes({ d, pon, alumnos, varios }: Props & { alumnos: Alumno[]; varios?: boolean }) {
  return (
    <>
      <div className="hoja aire pila">
        <h2>Tiempo y calificación</h2>
        <div className="rejilla">
          <label className="campo">Minutos<input type="number" inputMode="numeric" min={1} max={1440} value={d.minutos} onChange={(e) => pon({ minutos: e.target.value })} /><small>Vacío: sin límite</small></label>
          <label className="campo">Intentos por alumno<input type="number" inputMode="numeric" min={1} value={d.intentos} onChange={(e) => pon({ intentos: e.target.value })} /><small>Vacío: ilimitados</small></label>
          <label className="campo">Nota máxima<input inputMode="decimal" value={d.notaMax} onChange={(e) => pon({ notaMax: e.target.value })} /><small>Por ejemplo 10, 20 o 1000</small></label>
          <label className="campo">Resta por incorrecta<input inputMode="decimal" value={d.penalizacion} onChange={(e) => pon({ penalizacion: e.target.value })} /><small>0 no resta; 0,25 quita un cuarto de pregunta</small></label>
        </div>
        <label className="campo">Respuestas correctas
          <select value={d.revision} onChange={(e) => pon({ revision: e.target.value as Datos['revision'] })}>
            <option value="inmediata">Se pueden comprobar después de cada pregunta</option>
            <option value="final">Se muestran al terminar</option>
            <option value="nunca">No se muestran, solo la nota</option>
          </select>
        </label>
      </div>

      <div className="hoja aire pila">
        <h2>Quién lo ve y cuándo</h2>
        <label className="opcion"><input type="checkbox" checked={d.publicado} onChange={(e) => pon({ publicado: e.target.checked })} /><span>{varios ? 'Publicados' : 'Publicado'} <span className="suave">(si no, {varios ? 'quedan como borradores y solo los ves tú' : 'queda como borrador y solo lo ves tú'})</span></span></label>
        <div className="rejilla">
          <label className="campo">Abre (opcional)<input type="datetime-local" value={d.abre} onChange={(e) => pon({ abre: e.target.value })} /></label>
          <label className="campo">Cierra (opcional)<input type="datetime-local" value={d.cierra} onChange={(e) => pon({ cierra: e.target.value })} /></label>
        </div>
        <div>
          <h3>Alumnos</h3>
          <p className="suave chico">Quienes tienen el curso completo {varios ? 'los ven' : 'lo ven'} siempre. {varios ? 'Marca a otros para darles solo estos simuladores.' : 'Marca a otros para darles solo este simulador.'}</p>
          {alumnos.map((a) => (
            <label className="opcion" key={a.id}><input type="checkbox" disabled={a.porCurso} checked={a.porCurso || d.alumnos.includes(a.id)} onChange={() => pon({ alumnos: d.alumnos.includes(a.id) ? d.alumnos.filter((x) => x !== a.id) : [...d.alumnos, a.id] })} /><span>{a.nombre}{a.porCurso && <span className="suave"> (tiene el curso)</span>}</span></label>
          ))}
          {!alumnos.length && <p>Todavía no hay alumnos. <Link href="/admin/usuarios">Crear alumnos</Link></p>}
        </div>
      </div>
    </>
  )
}

import Link from 'next/link'
import { notFound } from 'next/navigation'
import { exigirAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { aCampo } from '@/lib/fechas'
import { opcionesDe } from '@/lib/formulario'
import { simuladoresDe } from '@/lib/intentos'
import { FormSimulador } from '../../formsimulador'

export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirAdmin()
  const id = Number((await params).id)
  const [s] = Number.isInteger(id) ? await simuladoresDe(u, id) : []
  if (!s) notFound()
  const tematicas = await sql`select tematica_id, cantidad from simulador_tematicas where simulador_id = ${id}`
  const preguntas = await sql`select x.pregunta_id, p.tematica_id from simulador_preguntas x join preguntas p on p.id = x.pregunta_id where x.simulador_id = ${id} order by x.orden`
  const alumnos = await sql`select usuario_id from acceso_simuladores where simulador_id = ${id}`
  return (
    <>
      <div className="titulo"><div><Link className="volver" href={`/admin/cursos/${s.curso_id}`}>{s.curso}</Link><h1>Editar simulador</h1><p className="suave">Los cambios se aplican a los intentos nuevos.</p></div></div>
      <FormSimulador key={id} {...await opcionesDe(s.curso_id)} deBanco={Object.fromEntries(preguntas.map((p) => [p.pregunta_id, p.tematica_id]))} inicial={{
        id, curso: s.curso_id, nombre: s.nombre, instrucciones: s.instrucciones, seleccion: s.seleccion,
        tematicas: tematicas.map((t) => ({ id: t.tematica_id, cantidad: t.cantidad })), preguntas: preguntas.map((p) => p.pregunta_id),
        minutos: String(s.minutos ?? ''), intentos: String(s.max_intentos ?? ''), notaMax: s.nota_max.replace('.', ','), penalizacion: s.penalizacion.replace('.', ','),
        mezclarPreguntas: s.mezclar_preguntas, mezclarOpciones: s.mezclar_opciones, revision: s.revision,
        abre: aCampo(s.abre), cierra: aCampo(s.cierra), publicado: s.publicado, alumnos: alumnos.map((a) => a.usuario_id),
      }} />
    </>
  )
}

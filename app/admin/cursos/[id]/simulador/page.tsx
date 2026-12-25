import Link from 'next/link'
import { notFound } from 'next/navigation'
import { exigirAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { opcionesDe } from '@/lib/formulario'
import { FormSimulador } from '../../../formsimulador'

export default async function Nuevo({ params }: { params: Promise<{ id: string }> }) {
  await exigirAdmin()
  const id = Number((await params).id)
  const [c] = Number.isInteger(id) ? await sql`select nombre from cursos where id = ${id}` : []
  if (!c) notFound()
  return (
    <>
      <div className="titulo"><div><Link className="volver" href={`/admin/cursos/${id}`}>{c.nombre}</Link><h1>Crear simulador</h1></div></div>
      <FormSimulador {...await opcionesDe(id)} deBanco={{}} inicial={{
        curso: id, nombre: '', instrucciones: '', seleccion: 'azar', tematicas: [], preguntas: [], minutos: '20', intentos: '', notaMax: '10', penalizacion: '0',
        mezclarPreguntas: true, mezclarOpciones: true, revision: 'final', abre: '', cierra: '', publicado: true, alumnos: [],
      }} />
    </>
  )
}

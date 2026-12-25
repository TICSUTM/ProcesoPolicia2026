import Link from 'next/link'
import { notFound } from 'next/navigation'
import { exigirAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { Importador } from './importador'

export default async function Importar({ params }: { params: Promise<{ id: string }> }) {
  await exigirAdmin()
  const id = Number((await params).id)
  const [c] = Number.isInteger(id) ? await sql`select id, nombre from cursos where id = ${id}` : []
  if (!c) notFound()
  const temas = await sql<{ nombre: string }[]>`select nombre from tematicas where curso_id = ${id} order by nombre`
  return (
    <>
      <div className="titulo"><div><Link className="volver" href={`/admin/cursos/${id}`}>{c.nombre}</Link><h1>Subir XML de Moodle</h1></div></div>
      <Importador curso={id} temas={temas.map((t) => t.nombre)} />
    </>
  )
}

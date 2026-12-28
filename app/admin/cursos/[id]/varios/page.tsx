import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { exigirAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { opcionesDe } from '@/lib/formulario'
import { FormVarios } from './formulario'

export const metadata: Metadata = { title: 'Crear varios simuladores' }

export default async function Varios({ params }: { params: Promise<{ id: string }> }) {
  await exigirAdmin()
  const id = Number((await params).id)
  const [c] = Number.isInteger(id) ? await sql`select nombre from cursos where id = ${id}` : []
  if (!c) notFound()
  const existentes = await sql`select nombre from simuladores where curso_id = ${id}`
  return (
    <>
      <div className="titulo"><div><Link className="volver" href={`/admin/cursos/${id}`}>{c.nombre}</Link><h1>Crear varios simuladores</h1><p className="suave">Marca los bancos: cada uno será un simulador, todos con los mismos ajustes.</p></div></div>
      <FormVarios curso={id} existentes={existentes.map((s) => s.nombre as string)} {...await opcionesDe(id)} />
    </>
  )
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { exigirAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { Importador } from './importador'

export const metadata: Metadata = { title: 'Subir XML' }

export default async function Subir({ searchParams }: { searchParams: Promise<{ banco?: string }> }) {
  await exigirAdmin()
  const temas = await sql<{ id: number; nombre: string; n: number }[]>`select t.id, t.nombre, (select count(*) from preguntas p where p.tematica_id = t.id)::int as n from tematicas t order by t.nombre`
  const pedido = (await searchParams).banco
  const banco = temas.find((t) => String(t.id) === pedido)
  if (pedido && !banco) notFound()
  return (
    <>
      <div className="titulo"><div><Link className="volver" href={banco ? `/admin/bancos/${banco.id}` : '/admin/bancos'}>{banco ? banco.nombre : 'Bancos de preguntas'}</Link><h1>{banco ? 'Agregar preguntas' : 'Subir XML de Moodle'}</h1>{banco && <p className="suave">{banco.n ? `${banco.nombre} ya tiene ${banco.n}. Las nuevas se suman.` : `${banco.nombre} está vacío.`}</p>}</div></div>
      <Importador banco={banco && { id: banco.id, nombre: banco.nombre }} temas={temas.map((t) => t.nombre)} />
    </>
  )
}

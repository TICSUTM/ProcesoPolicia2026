import type { Metadata } from 'next'
import Link from 'next/link'
import { exigirAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { Importador } from './importador'

export const metadata: Metadata = { title: 'Subir XML' }

export default async function Subir() {
  await exigirAdmin()
  const temas = await sql<{ nombre: string }[]>`select nombre from tematicas order by nombre`
  return (
    <>
      <div className="titulo"><div><Link className="volver" href="/admin/bancos">Bancos de preguntas</Link><h1>Subir XML de Moodle</h1></div></div>
      <Importador temas={temas.map((t) => t.nombre)} />
    </>
  )
}

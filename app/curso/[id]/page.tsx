import { cookies } from 'next/headers'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Barra } from '@/componentes/barra'
import { Tablero } from '@/componentes/tablero'
import { exigirUsuario } from '@/lib/auth'
import { tableroDe } from '@/lib/tablero'

export default async function Curso({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirUsuario()
  const id = Number((await params).id)
  const suyos = (await tableroDe(u)).filter((s) => s.curso_id === id)
  if (!suyos.length) notFound()
  return (
    <>
      <Barra u={u} />
      <main>
        <div className="titulo"><div><Link className="volver" href="/inicio">Mis cursos</Link><h1>{suyos[0].curso}</h1></div></div>
        <Tablero simuladores={suyos} vistaInicial={(await cookies()).get('vista')?.value === 'lista' ? 'lista' : 'tarjetas'} />
      </main>
    </>
  )
}

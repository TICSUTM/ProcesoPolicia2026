import type { Metadata } from 'next'
import Link from 'next/link'
import { exigirAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { listaSecciones } from '@/lib/formulario'
import { ListaBancos, type Banco } from './lista'
import { NuevaSeccion } from './secciones'

export const metadata: Metadata = { title: 'Bancos de preguntas' }

export default async function Bancos() {
  await exigirAdmin()
  const bancos = await sql<Banco[]>`
    select t.id, t.nombre, t.seccion_id as seccion, (select count(*) from preguntas p where p.tematica_id = t.id)::int as n,
      array(select c.nombre || ': ' || s.nombre from simuladores s join cursos c on c.id = s.curso_id
        where exists (select 1 from simulador_tematicas x where x.simulador_id = s.id and x.tematica_id = t.id)
          or exists (select 1 from simulador_preguntas x join preguntas p on p.id = x.pregunta_id where x.simulador_id = s.id and p.tematica_id = t.id)
        order by c.id, s.id) as usos
    from tematicas t order by t.nombre`
  const secciones = await listaSecciones()
  const total = bancos.reduce((s, b) => s + b.n, 0)
  return (
    <>
      <div className="titulo">
        <div><h1>Bancos de preguntas</h1><p className="suave">{bancos.length ? `${total.toLocaleString('es-EC')} preguntas en ${bancos.length} ${bancos.length === 1 ? 'banco' : 'bancos'}. ` : ''}Sirven para los simuladores de cualquier curso.</p></div>
        <div className="fila"><NuevaSeccion /><Link className="boton lleno" href="/admin/bancos/subir">Subir XML</Link></div>
      </div>
      {bancos.length || secciones.length ? <ListaBancos bancos={bancos.map((b) => ({ ...b }))} secciones={secciones} /> : <p className="hoja vacio">Aún no hay bancos. Sube un XML de Moodle para empezar.</p>}
    </>
  )
}

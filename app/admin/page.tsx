import type { Metadata } from 'next'
import Link from 'next/link'
import { Enviar } from '@/componentes/botones'
import { exigirAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { crearCurso } from './acciones'

export const metadata: Metadata = { title: 'Cursos' }

export default async function Cursos() {
  await exigirAdmin()
  const cursos = await sql`
    select c.id, c.nombre, (select count(*) from tematicas t where t.curso_id = c.id)::int as temas,
      (select count(*) from preguntas p join tematicas t on t.id = p.tematica_id where t.curso_id = c.id)::int as preguntas,
      (select count(*) from simuladores s where s.curso_id = c.id)::int as simuladores,
      (select count(*) from acceso_cursos a join usuarios u on u.id = a.usuario_id where a.curso_id = c.id and u.rol = 'estudiante')::int as alumnos
    from cursos c order by c.id`
  return (
    <>
      <h1>Cursos</h1>
      <ul className="lista hoja">
        {cursos.map((c) => (
          <li key={c.id}>
            <div className="cuerpo"><h2>{c.nombre}</h2><p className="suave">{c.preguntas} preguntas en {c.temas} temáticas, {c.simuladores} simuladores, {c.alumnos} alumnos</p></div>
            <Link className="boton lleno" href={`/admin/cursos/${c.id}`}>Abrir<span className="oculto"> {c.nombre}</span></Link>
          </li>
        ))}
        {!cursos.length && <li className="vacio">Crea tu primer curso para empezar.</li>}
      </ul>
      <form action={crearCurso} className="hoja aire fila" style={{ alignItems: 'end' }}>
        <label className="campo" style={{ flex: '1 1 14rem' }}>Nuevo curso<input name="nombre" required maxLength={200} /></label>
        <Enviar className="boton">Crear curso</Enviar>
      </form>
    </>
  )
}

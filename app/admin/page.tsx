import type { Metadata } from 'next'
import Link from 'next/link'
import { Portada } from '@/componentes/portada'
import { exigirAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { listaAlumnos } from '@/lib/formulario'
import { AlumnosCurso, NuevoCurso } from './modales'

export const metadata: Metadata = { title: 'Cursos' }

const n = (x: number) => x.toLocaleString('es-EC')

export default async function Cursos() {
  await exigirAdmin()
  const cursos = await sql`
    select c.id, c.nombre, (select count(*) from tematicas t where t.curso_id = c.id)::int as temas,
      (select count(*) from preguntas p join tematicas t on t.id = p.tematica_id where t.curso_id = c.id)::int as preguntas,
      (select count(*) from simuladores s where s.curso_id = c.id)::int as simuladores,
      array(select u.id from acceso_cursos a join usuarios u on u.id = a.usuario_id where a.curso_id = c.id and u.rol = 'estudiante' order by u.id) as inscritos
    from cursos c order by c.id`
  const alumnos = await listaAlumnos()
  return (
    <>
      <h1>Cursos</h1>
      <ul className="tarjetas">
        {cursos.map((c) => (
          <li className="tarjeta" key={c.id}>
            <Portada semilla={c.id * 3} />
            <div className="interior">
              <h2><Link href={`/admin/cursos/${c.id}`}>{c.nombre}</Link></h2>
              <dl className="cifras">
                <div><dt>Simuladores</dt><dd>{n(c.simuladores)}</dd></div>
                <div><dt>Alumnos</dt><dd>{n(c.inscritos.length)}</dd></div>
                <div><dt>Temáticas</dt><dd>{n(c.temas)}</dd></div>
                <div><dt>Preguntas</dt><dd>{n(c.preguntas)}</dd></div>
              </dl>
              <div className="pie dos">
                <span className="boton lleno" aria-hidden="true">Abrir</span>
                <AlumnosCurso curso={c.id} nombre={c.nombre} alumnos={alumnos} inscritos={c.inscritos} />
              </div>
            </div>
          </li>
        ))}
        <li className="tarjeta nueva"><NuevoCurso alumnos={alumnos} /></li>
      </ul>
    </>
  )
}

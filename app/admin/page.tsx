import type { Metadata } from 'next'
import Link from 'next/link'
import { Enviar } from '@/componentes/botones'
import { Portada } from '@/componentes/portada'
import { exigirAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { crearCurso } from './acciones'

export const metadata: Metadata = { title: 'Cursos' }

const n = (x: number) => x.toLocaleString('es-EC')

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
      <ul className="tarjetas">
        {cursos.map((c) => (
          <li className="tarjeta" key={c.id}>
            <Portada semilla={c.id * 3} />
            <div className="interior">
              <h2><Link href={`/admin/cursos/${c.id}`}>{c.nombre}</Link></h2>
              <dl className="cifras">
                <div><dt>Simuladores</dt><dd>{n(c.simuladores)}</dd></div>
                <div><dt>Alumnos</dt><dd>{n(c.alumnos)}</dd></div>
                <div><dt>Temáticas</dt><dd>{n(c.temas)}</dd></div>
                <div><dt>Preguntas</dt><dd>{n(c.preguntas)}</dd></div>
              </dl>
              <div className="pie"><span className="boton lleno" aria-hidden="true">Abrir</span></div>
            </div>
          </li>
        ))}
        <li className="tarjeta nueva">
          <form action={crearCurso} className="interior">
            <h2>Nuevo curso</h2>
            <p className="suave chico">Después podrás subir sus preguntas y crear los simuladores.</p>
            <div className="pie">
              <label className="campo">Nombre<input name="nombre" required maxLength={200} /></label>
              <Enviar className="boton">Crear curso</Enviar>
            </div>
          </form>
        </li>
      </ul>
    </>
  )
}

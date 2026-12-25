import type { Metadata } from 'next'
import Link from 'next/link'
import { exigirAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { fecha } from '@/lib/fechas'
import { CrearAlumno } from './crear'

export const metadata: Metadata = { title: 'Alumnos' }

export default async function Usuarios() {
  await exigirAdmin()
  const us = await sql`
    select u.*, (select string_agg(c.nombre, ', ' order by c.id) from acceso_cursos a join cursos c on c.id = a.curso_id where a.usuario_id = u.id) as cursos,
      (select count(*) from acceso_simuladores a where a.usuario_id = u.id)::int as sueltos
    from usuarios u order by u.rol, u.nombre`
  const cursos = await sql<{ id: number; nombre: string }[]>`select id, nombre from cursos order by id`
  const sims = await sql<{ id: number; curso_id: number; nombre: string }[]>`select id, curso_id, nombre from simuladores order by id`
  return (
    <>
      <h1>Alumnos</h1>
      <CrearAlumno ocupados={us.map((u) => u.usuario)} cursos={cursos.map((c) => ({ ...c, simuladores: sims.filter((s) => s.curso_id === c.id).map((s) => ({ id: s.id, nombre: s.nombre })) }))} />
      <ul className="lista hoja">
        {us.map((u) => (
          <li key={u.id}>
            <div className="cuerpo">
              <div className="fila"><h2 style={{ fontSize: '1rem' }}>{u.nombre}</h2>{u.rol === 'admin' && <span className="estado">Administrador</span>}{!u.activo && <span className="estado gris">Desactivado</span>}</div>
              <p className="suave chico">Usuario: {u.usuario}. {u.rol === 'admin' ? '' : u.cursos || u.sueltos ? `Ve: ${[u.cursos, u.sueltos ? `${u.sueltos} ${u.sueltos === 1 ? 'simulador suelto' : 'simuladores sueltos'}` : ''].filter(Boolean).join(' y ')}. ` : 'Sin nada asignado. '}{u.ultimo_ingreso ? `Último ingreso: ${fecha(u.ultimo_ingreso)}` : 'Aún no ingresa'}</p>
            </div>
            <Link className="boton" href={`/admin/usuarios/${u.id}`}>Editar<span className="oculto"> {u.nombre}</span></Link>
          </li>
        ))}
      </ul>
    </>
  )
}

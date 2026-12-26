import { sql } from './db'

export const listaSecciones = async () => (await sql<{ id: number; nombre: string }[]>`select id, nombre from secciones order by nombre`).map((s) => ({ ...s }))

/** Lo que necesita el formulario de simulador: todos los bancos, y los alumnos según el curso. */
export async function opcionesDe(curso: number) {
  const temas = await sql<{ id: number; nombre: string; n: number; seccion: string | null }[]>`select t.id, t.nombre, s.nombre as seccion, count(p.id)::int as n from tematicas t left join secciones s on s.id = t.seccion_id left join preguntas p on p.tematica_id = t.id group by t.id, s.id order by s.nombre nulls last, t.nombre`
  const alumnos = await sql<{ id: number; nombre: string; porCurso: boolean }[]>`
    select u.id, u.nombre, exists (select 1 from acceso_cursos a where a.usuario_id = u.id and a.curso_id = ${curso}) as "porCurso" from usuarios u where u.rol = 'estudiante' order by u.nombre`
  return { temas: temas.map((t) => ({ ...t })), alumnos: alumnos.map((a) => ({ ...a })) }
}

export const listaAlumnos = async () =>
  (await sql<{ id: number; nombre: string; usuario: string }[]>`select id, nombre, usuario from usuarios where rol = 'estudiante' order by nombre`).map((a) => ({ ...a }))

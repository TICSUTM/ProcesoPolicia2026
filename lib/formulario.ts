import { sql } from './db'
import { aTexto } from './html'

/** Lo que necesita el formulario de simulador para un curso. */
export async function opcionesDe(curso: number) {
  const temas = await sql<{ id: number; nombre: string; n: number }[]>`select t.id, t.nombre, count(p.id)::int as n from tematicas t left join preguntas p on p.tematica_id = t.id where t.curso_id = ${curso} group by t.id order by t.nombre`
  const ps = await sql`select p.id, p.tematica_id, p.enunciado from preguntas p join tematicas t on t.id = p.tematica_id where t.curso_id = ${curso} order by p.id`
  const alumnos = await sql<{ id: number; nombre: string; porCurso: boolean }[]>`
    select u.id, u.nombre, exists (select 1 from acceso_cursos a where a.usuario_id = u.id and a.curso_id = ${curso}) as "porCurso" from usuarios u where u.rol = 'estudiante' order by u.nombre`
  return {
    temas: temas.map((t) => ({ ...t })), alumnos: alumnos.map((a) => ({ ...a })),
    preguntas: ps.map((p) => ({ id: p.id as number, tematica_id: p.tematica_id as number, texto: aTexto(p.enunciado).slice(0, 160) })),
  }
}

export const listaAlumnos = async () =>
  (await sql<{ id: number; nombre: string; usuario: string }[]>`select id, nombre, usuario from usuarios where rol = 'estudiante' order by nombre`).map((a) => ({ ...a }))

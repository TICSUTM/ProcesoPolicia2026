import { sql } from './db'
import { barajar, calificar, crearCopia, limpiarRespuesta, notaFinal } from './calificar'
import type { Copia, Datos, Respuesta, Revision } from './tipos'
import type { Usuario } from './auth'

export type Simulador = {
  id: number; curso_id: number; curso: string; nombre: string; instrucciones: string; seleccion: 'azar' | 'fija'
  minutos: number | null; max_intentos: number | null; nota_max: string; penalizacion: string
  mezclar_preguntas: boolean; mezclar_opciones: boolean; revision: Revision
  abre: Date | null; cierra: Date | null; publicado: boolean; preguntas: number
}
export type Intento = {
  id: number; simulador_id: number; usuario_id: number; inicio: Date; limite: Date | null; fin: Date | null
  nota: string | null; nota_max: string; penalizacion: string; revision: Revision
}
export type Item = { orden: number; tematica: string; copia: Copia; respuesta: Respuesta; comprobada: boolean; fraccion: string | null }

/** Simuladores que puede ver el usuario: los de sus cursos más los asignados uno por uno. */
export async function simuladoresDe(u: Usuario, id?: number) {
  return sql<Simulador[]>`
    select s.*, c.nombre as curso,
      case s.seleccion
        when 'fija' then (select count(*) from simulador_preguntas x where x.simulador_id = s.id)
        else (select coalesce(sum(least(x.cantidad, (select count(*) from preguntas p where p.tematica_id = x.tematica_id))), 0)
              from simulador_tematicas x where x.simulador_id = s.id)
      end::int as preguntas
    from simuladores s join cursos c on c.id = s.curso_id
    where ${id === undefined ? sql`true` : sql`s.id = ${id}`}
      and (${u.rol === 'admin'} or (s.publicado and (
        exists (select 1 from acceso_cursos a where a.usuario_id = ${u.id} and a.curso_id = s.curso_id)
        or exists (select 1 from acceso_simuladores a where a.usuario_id = ${u.id} and a.simulador_id = s.id))))
    order by c.id, s.id`
}

export type Estado = 'abierto' | 'pronto' | 'cerrado' | 'sin-intentos' | 'vacio'
export function estadoDe(s: Simulador, usados: number): Estado {
  const ahora = Date.now()
  if (!s.preguntas) return 'vacio'
  if (s.abre && s.abre.getTime() > ahora) return 'pronto'
  if (s.cierra && s.cierra.getTime() <= ahora) return 'cerrado'
  if (s.max_intentos && usados >= s.max_intentos) return 'sin-intentos'
  return 'abierto'
}

export async function iniciarIntento(u: Usuario, simuladorId: number): Promise<{ id: number } | { error: string }> {
  await cerrarVencidos({ usuario: u.id, simulador: simuladorId })
  const [s] = await simuladoresDe(u, simuladorId)
  if (!s) return { error: 'Este simulador no está disponible para ti.' }
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(${s.id}, ${u.id})`
    const [abierto] = await tx`select id from intentos where simulador_id = ${s.id} and usuario_id = ${u.id} and fin is null`
    if (abierto) return { id: abierto.id as number }
    const [{ n }] = await tx`select count(*)::int as n from intentos where simulador_id = ${s.id} and usuario_id = ${u.id}`
    if (u.rol !== 'admin') {
      const e = estadoDe(s, n)
      if (e !== 'abierto')
        return { error: { pronto: 'El simulador todavía no abre.', cerrado: 'El simulador ya cerró.', 'sin-intentos': 'Ya usaste todos tus intentos.', vacio: 'El simulador aún no tiene preguntas.' }[e] }
    }

    type Fila = { id: number; tematica: string; enunciado: string; retro: string; datos: Datos }
    let filas: Fila[] = []
    if (s.seleccion === 'fija') {
      filas = await tx<Fila[]>`
        select p.id, t.nombre as tematica, p.enunciado, p.retro, p.datos
        from simulador_preguntas x join preguntas p on p.id = x.pregunta_id join tematicas t on t.id = p.tematica_id
        where x.simulador_id = ${s.id} order by x.orden`
    } else {
      const partes = await tx`select tematica_id, cantidad from simulador_tematicas where simulador_id = ${s.id} order by tematica_id`
      for (const p of partes)
        filas.push(...(await tx<Fila[]>`
          select p.id, t.nombre as tematica, p.enunciado, p.retro, p.datos
          from preguntas p join tematicas t on t.id = p.tematica_id
          where p.tematica_id = ${p.tematica_id} order by random() limit ${p.cantidad}`))
    }
    if (!filas.length) return { error: 'El simulador aún no tiene preguntas.' }
    if (s.mezclar_preguntas) filas = barajar(filas)

    const topes = [s.minutos ? Date.now() + s.minutos * 60e3 : 0, u.rol !== 'admin' && s.cierra ? s.cierra.getTime() : 0].filter(Boolean)
    const limite = topes.length ? new Date(Math.min(...topes)) : null
    const [i] = await tx`
      insert into intentos (simulador_id, usuario_id, limite, nota_max, penalizacion, revision)
      values (${s.id}, ${u.id}, ${limite}, ${s.nota_max}, ${s.penalizacion}, ${s.revision}) returning id`
    await tx`insert into intento_preguntas ${tx(
      filas.map((f, k) => ({
        intento_id: i.id, orden: k + 1, pregunta_id: f.id, tematica: f.tematica,
        copia: tx.json(crearCopia(f, s.mezclar_opciones) as never),
      })),
    )}`
    return { id: i.id as number }
  })
}

export const itemsDe = (intento: number) =>
  sql<Item[]>`select orden, tematica, copia, respuesta, comprobada, fraccion from intento_preguntas where intento_id = ${intento} order by orden`

export async function terminarIntento(id: number) {
  await sql.begin(async (tx) => {
    const [i] = await tx<Intento[]>`select * from intentos where id = ${id} and fin is null for update`
    if (!i) return
    const items = await tx<Item[]>`select orden, copia, respuesta from intento_preguntas where intento_id = ${id}`
    const r = items.map((x) => {
      const resp = limpiarRespuesta(x.copia.datos, x.respuesta)
      return { orden: x.orden, fraccion: calificar(x.copia.datos, resp), respondida: resp !== null }
    })
    await tx`
      update intento_preguntas ip set fraccion = v.f
      from unnest(${r.map((x) => x.orden)}::int[], ${r.map((x) => x.fraccion)}::float8[]) as v(o, f)
      where ip.intento_id = ${id} and ip.orden = v.o`
    await tx`
      update intentos set fin = least(now(), coalesce(limite, now())), nota = ${notaFinal(r, Number(i.penalizacion), Number(i.nota_max))}
      where id = ${id}`
  })
}

/** Cierra y califica los intentos a los que se les acabó el tiempo con la página cerrada. */
export async function cerrarVencidos(f: { usuario?: number; simulador?: number }) {
  const v = await sql`
    select id from intentos where fin is null and limite < now() - interval '15 seconds'
      ${f.usuario ? sql`and usuario_id = ${f.usuario}` : sql``} ${f.simulador ? sql`and simulador_id = ${f.simulador}` : sql``}`
  for (const x of v) await terminarIntento(x.id)
}

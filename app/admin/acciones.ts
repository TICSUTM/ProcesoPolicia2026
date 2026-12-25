'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { exigirAdmin } from '@/lib/auth'
import { cifrarClave, generarClave } from '@/lib/claves'
import { sql } from '@/lib/db'
import { deCampo } from '@/lib/fechas'

const txt = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max)
const ids = (f: FormData, k: string) => f.getAll(k).map(Number).filter(Number.isInteger)
const refrescar = () => revalidatePath('/', 'layout')

// Cursos y temáticas
export async function crearCurso(f: FormData) {
  await exigirAdmin()
  const nombre = txt(f, 'nombre')
  if (nombre) await sql`insert into cursos (nombre) values (${nombre})`
  refrescar()
}
export async function renombrarCurso(id: number, f: FormData) {
  await exigirAdmin()
  const nombre = txt(f, 'nombre')
  if (nombre) await sql`update cursos set nombre = ${nombre} where id = ${id}`
  refrescar()
}
export async function eliminarCurso(id: number) {
  await exigirAdmin()
  await sql`delete from cursos where id = ${id}`
  await limpiarArchivos()
  refrescar()
  redirect('/admin')
}
export async function renombrarTematica(id: number, _: string | null, f: FormData) {
  await exigirAdmin()
  const nombre = txt(f, 'nombre')
  if (!nombre) return 'Escribe un nombre.'
  const [otra] = await sql`select 1 from tematicas where nombre = ${nombre} and id <> ${id} and curso_id = (select curso_id from tematicas where id = ${id})`
  if (otra) return 'Ya hay otra temática con ese nombre en el curso.'
  await sql`update tematicas set nombre = ${nombre} where id = ${id}`
  refrescar()
  return 'Nombre guardado.'
}
export async function eliminarTematica(id: number, curso: number) {
  await exigirAdmin()
  await sql`delete from tematicas where id = ${id}`
  await limpiarArchivos()
  refrescar()
  redirect(`/admin/cursos/${curso}`)
}
export async function eliminarPregunta(id: number) {
  await exigirAdmin()
  await sql`delete from preguntas where id = ${id}`
  await limpiarArchivos()
  refrescar()
}
/** Borra imágenes y audios que ya no usa ninguna pregunta ni ningún intento guardado. */
async function limpiarArchivos() {
  await sql`
    with usados as (
      select distinct m[1] as id from (
        select enunciado || retro || datos::text as t from preguntas union all select copia::text from intento_preguntas
      ) x, regexp_matches(x.t, '/api/archivo/([0-9a-f]{40})', 'g') m
    ) delete from archivos where id not in (select id from usados)`
}

// Simuladores
export type DatosSimulador = {
  id?: number; curso: number; nombre: string; instrucciones: string; seleccion: 'azar' | 'fija'
  tematicas: { id: number; cantidad: number }[]; preguntas: number[]; minutos: string; intentos: string
  notaMax: string; penalizacion: string; mezclarPreguntas: boolean; mezclarOpciones: boolean
  revision: 'inmediata' | 'final' | 'nunca'; abre: string; cierra: string; publicado: boolean; alumnos: number[]
}
export async function guardarSimulador(d: DatosSimulador): Promise<string> {
  await exigirAdmin()
  const entero = (s: string) => (s.trim() === '' ? null : Number(s))
  const nombre = d.nombre.trim().slice(0, 200)
  const minutos = entero(d.minutos)
  const intentos = entero(d.intentos)
  const notaMax = Number(d.notaMax.replace(',', '.'))
  const pena = Number(d.penalizacion.replace(',', '.'))
  const abre = deCampo(d.abre)
  const cierra = deCampo(d.cierra)
  if (!nombre) return 'Ponle un nombre al simulador.'
  if (minutos !== null && !(Number.isInteger(minutos) && minutos >= 1 && minutos <= 1440)) return 'El tiempo debe ser un número entero entre 1 y 1440 minutos.'
  if (intentos !== null && !(Number.isInteger(intentos) && intentos >= 1 && intentos <= 1000)) return 'Los intentos deben ser un número entero desde 1.'
  if (!(notaMax > 0 && notaMax <= 10000)) return 'La nota máxima debe ser mayor que 0.'
  if (!(pena >= 0 && pena <= 1)) return 'La penalización debe estar entre 0 y 1.'
  if (abre && cierra && abre >= cierra) return 'La fecha de cierre debe ser posterior a la de apertura.'
  if (!['azar', 'fija'].includes(d.seleccion) || !['inmediata', 'final', 'nunca'].includes(d.revision)) return 'Hay una opción no válida.'

  const disponibles = await sql`select t.id, t.nombre, count(p.id)::int as n from tematicas t left join preguntas p on p.tematica_id = t.id where t.curso_id = ${d.curso} group by t.id`
  const partes = d.tematicas.filter((t) => t.cantidad > 0)
  const fijas = [...new Set(d.preguntas)]
  if (d.seleccion === 'azar') {
    if (!partes.length) return 'Indica cuántas preguntas tomar de al menos una temática.'
    for (const t of partes) {
      const x = disponibles.find((v) => v.id === t.id)
      if (!x) return 'Una de las temáticas ya no existe. Recarga la página.'
      if (!Number.isInteger(t.cantidad) || t.cantidad > x.n) return `«${x.nombre}» tiene ${x.n} preguntas y pediste ${t.cantidad}.`
    }
  } else {
    if (!fijas.length) return 'Elige al menos una pregunta.'
    const [{ n }] = await sql`select count(*)::int as n from preguntas p join tematicas t on t.id = p.tematica_id where t.curso_id = ${d.curso} and p.id = any(${fijas}::int[])`
    if (n !== fijas.length) return 'Una de las preguntas elegidas ya no existe. Recarga la página.'
  }

  await sql.begin(async (tx) => {
    const fila = {
      curso_id: d.curso, nombre, instrucciones: d.instrucciones.trim().slice(0, 5000), seleccion: d.seleccion, minutos, max_intentos: intentos,
      nota_max: notaMax, penalizacion: pena, mezclar_preguntas: d.mezclarPreguntas, mezclar_opciones: d.mezclarOpciones,
      revision: d.revision, abre, cierra, publicado: d.publicado,
    }
    const [{ id }] = d.id
      ? await tx`update simuladores set ${tx(fila)} where id = ${d.id} and curso_id = ${d.curso} returning id`
      : await tx`insert into simuladores ${tx(fila)} returning id`
    await tx`delete from simulador_tematicas where simulador_id = ${id}`
    await tx`delete from simulador_preguntas where simulador_id = ${id}`
    if (d.seleccion === 'azar') await tx`insert into simulador_tematicas ${tx(partes.map((t) => ({ simulador_id: id, tematica_id: t.id, cantidad: t.cantidad })))}`
    else await tx`insert into simulador_preguntas ${tx(fijas.map((p, k) => ({ simulador_id: id, pregunta_id: p, orden: k + 1 })))}`
    await tx`delete from acceso_simuladores where simulador_id = ${id}`
    await tx`insert into acceso_simuladores (usuario_id, simulador_id) select id, ${id} from usuarios where id = any(${d.alumnos}::int[]) and rol = 'estudiante'`
  })
  refrescar()
  redirect(`/admin/cursos/${d.curso}`)
}
export async function duplicarSimulador(id: number) {
  await exigirAdmin()
  const nuevo = await sql.begin(async (tx) => {
    const [n] = await tx`
      insert into simuladores (curso_id, nombre, instrucciones, seleccion, minutos, max_intentos, nota_max, penalizacion, mezclar_preguntas, mezclar_opciones, revision, abre, cierra)
      select curso_id, nombre || ' (copia)', instrucciones, seleccion, minutos, max_intentos, nota_max, penalizacion, mezclar_preguntas, mezclar_opciones, revision, abre, cierra
      from simuladores where id = ${id} returning id`
    await tx`insert into simulador_tematicas select ${n.id}, tematica_id, cantidad from simulador_tematicas where simulador_id = ${id}`
    await tx`insert into simulador_preguntas select ${n.id}, pregunta_id, orden from simulador_preguntas where simulador_id = ${id}`
    await tx`insert into acceso_simuladores select usuario_id, ${n.id} from acceso_simuladores where simulador_id = ${id}`
    return n.id
  })
  refrescar()
  redirect(`/admin/simuladores/${nuevo}`)
}
export async function publicarSimulador(id: number, publicado: boolean) {
  await exigirAdmin()
  await sql`update simuladores set publicado = ${publicado} where id = ${id}`
  refrescar()
}
export async function eliminarSimulador(id: number) {
  await exigirAdmin()
  await sql`delete from simuladores where id = ${id}`
  refrescar()
}

// Alumnos
export type Creados = { creados: { nombre: string; usuario: string; clave: string }[]; errores: string[] }
const sinTildes = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
const USUARIO = /^[a-z0-9._@-]{3,60}$/

export async function crearAlumnos(_: Creados | null, f: FormData): Promise<Creados> {
  await exigirAdmin()
  const r: Creados = { creados: [], errores: [] }
  const lineas = String(f.get('lista') ?? '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 100)
  if (!lineas.length) return { creados: [], errores: ['Escribe al menos un nombre.'] }
  const cursos = ids(f, 'curso')
  for (const l of lineas) {
    const [nombre, u, c] = l.split(',').map((x) => x.trim())
    let usuario = u?.toLowerCase()
    if (!nombre) { r.errores.push(`«${l}»: falta el nombre.`); continue }
    if (usuario && !USUARIO.test(usuario)) { r.errores.push(`${nombre}: el usuario «${usuario}» solo puede tener letras sin tilde, números, punto o guion, y al menos 3 caracteres.`); continue }
    if (c && c.length < 6) { r.errores.push(`${nombre}: la contraseña debe tener al menos 6 caracteres.`); continue }
    if (!usuario) {
      const p = nombre.split(/\s+/).map(sinTildes).filter(Boolean)
      const base = (p.length > 1 ? `${p[0]}.${p[p.length > 3 ? 2 : 1]}` : p[0] ?? '').padEnd(3, '0')
      usuario = base
      for (let k = 2; (await sql`select 1 from usuarios where usuario = ${usuario}`).length; k++) usuario = `${base}${k}`
    }
    const clave = c || generarClave()
    const [n] = await sql`insert into usuarios (usuario, nombre, clave) values (${usuario}, ${nombre.slice(0, 200)}, ${await cifrarClave(clave)}) on conflict do nothing returning id`
    if (!n) { r.errores.push(`${nombre}: el usuario «${usuario}» ya existe.`); continue }
    await sql`insert into acceso_cursos (usuario_id, curso_id) select ${n.id}, id from cursos where id = any(${cursos}::int[])`
    r.creados.push({ nombre, usuario, clave })
  }
  refrescar()
  return r
}
export async function guardarAlumno(id: number, _: string | null, f: FormData) {
  const yo = await exigirAdmin()
  const nombre = txt(f, 'nombre')
  const usuario = txt(f, 'usuario', 60).toLowerCase()
  if (!nombre) return 'Error: escribe el nombre.'
  if (!USUARIO.test(usuario)) return 'Error: el usuario solo puede tener letras sin tilde, números, punto o guion, y al menos 3 caracteres.'
  const [otro] = await sql`select 1 from usuarios where usuario = ${usuario} and id <> ${id}`
  if (otro) return 'Error: ese usuario ya existe.'
  const activo = id === yo.id || f.get('activo') === 'on'
  await sql.begin(async (tx) => {
    await tx`update usuarios set nombre = ${nombre}, usuario = ${usuario}, activo = ${activo} where id = ${id}`
    if (!activo) await tx`delete from sesiones where usuario_id = ${id}`
    await tx`delete from acceso_cursos where usuario_id = ${id}`
    await tx`delete from acceso_simuladores where usuario_id = ${id}`
    await tx`insert into acceso_cursos select ${id}, id from cursos where id = any(${ids(f, 'curso')}::int[])`
    await tx`insert into acceso_simuladores select ${id}, id from simuladores where id = any(${ids(f, 'simulador')}::int[])`
  })
  refrescar()
  return 'Cambios guardados.'
}
export async function cambiarClave(id: number, _: string | null, f: FormData) {
  const yo = await exigirAdmin()
  const clave = String(f.get('clave') ?? '').trim() || generarClave()
  if (clave.length < 6 || clave.length > 200) return 'Error: la contraseña debe tener al menos 6 caracteres.'
  await sql`update usuarios set clave = ${await cifrarClave(clave)} where id = ${id}`
  if (id !== yo.id) await sql`delete from sesiones where usuario_id = ${id}`
  return `Nueva contraseña: ${clave}`
}
export async function eliminarAlumno(id: number) {
  const yo = await exigirAdmin()
  if (id !== yo.id) await sql`delete from usuarios where id = ${id}`
  refrescar()
  redirect('/admin/usuarios')
}

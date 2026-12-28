'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { exigirAdmin } from '@/lib/auth'
import { cifrarClave, generarClave } from '@/lib/claves'
import { sql } from '@/lib/db'
import { deCampo } from '@/lib/fechas'
import { aTexto } from '@/lib/html'
import { recortar } from '@/lib/mate'

const txt = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max)
const ids = (f: FormData, k: string) => f.getAll(k).map(Number).filter(Number.isInteger)
const refrescar = () => revalidatePath('/', 'layout')

// Cursos y bancos de preguntas
const enteros = (l: unknown) => (Array.isArray(l) ? l.filter((x): x is number => Number.isInteger(x)) : [])

export async function crearCurso(nombre: string, alumnos: number[]): Promise<string | null> {
  await exigirAdmin()
  const n = String(nombre).replace(/\s+/g, ' ').trim().slice(0, 200)
  if (!n) return 'Escribe el nombre del curso.'
  const [otro] = await sql`select 1 from cursos where lower(nombre) = lower(${n})`
  if (otro) return `Ya existe un curso llamado «${n}».`
  await sql.begin(async (tx) => {
    const [c] = await tx`insert into cursos (nombre) values (${n}) returning id`
    await tx`insert into acceso_cursos (usuario_id, curso_id) select id, ${c.id}::int from usuarios where rol = 'estudiante' and id = any(${enteros(alumnos)}::int[])`
  })
  refrescar()
  return null
}
export async function cambiarAlumnosCurso(curso: number, agregar: number[], quitar: number[]) {
  await exigirAdmin()
  await sql.begin(async (tx) => {
    await tx`delete from acceso_cursos where curso_id = ${curso} and usuario_id = any(${enteros(quitar)}::int[])`
    await tx`insert into acceso_cursos (usuario_id, curso_id) select u.id, c.id from usuarios u, cursos c
      where c.id = ${curso} and u.rol = 'estudiante' and u.id = any(${enteros(agregar)}::int[]) on conflict do nothing`
  })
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
  refrescar()
  redirect('/admin')
}
export async function renombrarBanco(id: number, _: string | null, f: FormData) {
  await exigirAdmin()
  const nombre = txt(f, 'nombre')
  if (!nombre) return 'Error: escribe un nombre.'
  const [otra] = await sql`select 1 from tematicas where nombre = ${nombre} and id <> ${id} and seccion_id is not distinct from (select seccion_id from tematicas where id = ${id})`
  if (otra) return 'Error: ya hay otro banco con ese nombre en la sección.'
  await sql`update tematicas set nombre = ${nombre} where id = ${id}`
  refrescar()
  return 'Nombre guardado.'
}
// Secciones: solo ordenan los bancos; no afectan a cursos ni simuladores.
const limpiarNombre = (x: string) => String(x).replace(/\s+/g, ' ').trim().slice(0, 100)
export async function crearSeccion(nombre: string): Promise<{ id: number } | { error: string }> {
  await exigirAdmin()
  const n = limpiarNombre(nombre)
  if (!n) return { error: 'Escribe el nombre de la sección.' }
  const [otra] = await sql`select 1 from secciones where lower(nombre) = lower(${n})`
  const [s] = otra ? [] : await sql`insert into secciones (nombre) values (${n}) on conflict do nothing returning id`
  if (!s) return { error: `Ya existe una sección llamada «${n}».` }
  refrescar()
  return { id: s.id as number }
}
export async function renombrarSeccion(id: number, nombre: string): Promise<string | null> {
  await exigirAdmin()
  const n = limpiarNombre(nombre)
  if (!n) return 'Escribe el nombre de la sección.'
  const [otra] = await sql`select 1 from secciones where lower(nombre) = lower(${n}) and id <> ${id}`
  if (otra) return `Ya existe una sección llamada «${n}».`
  await sql`update secciones set nombre = ${n} where id = ${id}`
  refrescar()
  return null
}
export async function moverBancos(bancos: number[], seccion: number | null): Promise<string | null> {
  await exigirAdmin()
  const ids = enteros(bancos)
  if (seccion !== null && !(await sql`select 1 from secciones where id = ${seccion}`).length) return 'La sección ya no existe. Recarga la página.'
  const [repetido] = await sql`
    select nombre from tematicas where id = any(${ids}::int[]) or seccion_id is not distinct from ${seccion}::int group by nombre having count(*) > 1 limit 1`
  if (repetido) return `Quedarían dos bancos llamados «${repetido.nombre}» en el mismo lugar. Cambia el nombre de uno antes.`
  await sql`update tematicas set seccion_id = ${seccion} where id = any(${ids}::int[])`
  refrescar()
  return null
}
/** Quita la sección; sus bancos quedan sin sección. */
export async function eliminarSeccion(id: number): Promise<string | null> {
  await exigirAdmin()
  const suyos = await sql`select id from tematicas where seccion_id = ${id}`
  const error = await moverBancos(suyos.map((b) => b.id as number), null)
  if (error) return error
  await sql`delete from secciones where id = ${id}`
  refrescar()
  return null
}

export async function eliminarBancos(bancos: number[]) {
  await exigirAdmin()
  await sql`delete from tematicas where id = any(${enteros(bancos)}::int[])`
  await limpiarArchivos()
  refrescar()
}
export async function eliminarBanco(id: number) {
  await eliminarBancos([id])
  redirect('/admin/bancos')
}
/** Borra las preguntas y deja los bancos. Los simuladores al azar conservan cuántas toman de cada uno. */
export async function vaciarBancos(bancos: number[]) {
  await exigirAdmin()
  await sql`delete from preguntas where tematica_id = any(${enteros(bancos)}::int[])`
  await limpiarArchivos()
  refrescar()
}
/** Preguntas de un banco, resumidas, para elegirlas una por una en un simulador. */
export async function preguntasDeBanco(id: number) {
  await exigirAdmin()
  const ps = await sql`select id, enunciado from preguntas where tematica_id = ${id} order by id`
  return ps.map((p) => ({ id: p.id as number, texto: recortar(aTexto(p.enunciado), 160) }))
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
/** Lo que comparten todos los simuladores que se crean juntos. */
export type Ajustes = {
  curso: number; instrucciones: string; minutos: string; intentos: string
  notaMax: string; penalizacion: string; mezclarPreguntas: boolean; mezclarOpciones: boolean
  revision: 'inmediata' | 'final' | 'nunca'; abre: string; cierra: string; publicado: boolean; alumnos: number[]
}
export type DatosSimulador = Ajustes & {
  id?: number; nombre: string; seleccion: 'azar' | 'fija'; tematicas: { id: number; cantidad: number }[]; preguntas: number[]
}
function revisarAjustes(d: Ajustes) {
  const entero = (s: string) => (s.trim() === '' ? null : Number(s))
  const minutos = entero(d.minutos)
  const intentos = entero(d.intentos)
  const notaMax = Number(d.notaMax.replace(',', '.'))
  const pena = Number(d.penalizacion.replace(',', '.'))
  const abre = deCampo(d.abre)
  const cierra = deCampo(d.cierra)
  if (minutos !== null && !(Number.isInteger(minutos) && minutos >= 1 && minutos <= 1440)) return 'El tiempo debe ser un número entero entre 1 y 1440 minutos.'
  if (intentos !== null && !(Number.isInteger(intentos) && intentos >= 1 && intentos <= 1000)) return 'Los intentos deben ser un número entero desde 1.'
  if (!(notaMax > 0 && notaMax <= 10000)) return 'La nota máxima debe ser mayor que 0.'
  if (!(pena >= 0 && pena <= 1)) return 'La penalización debe estar entre 0 y 1.'
  if (abre && cierra && abre >= cierra) return 'La fecha de cierre debe ser posterior a la de apertura.'
  if (!['inmediata', 'final', 'nunca'].includes(d.revision)) return 'Hay una opción no válida.'
  return {
    curso_id: d.curso, instrucciones: d.instrucciones.trim().slice(0, 5000), minutos, max_intentos: intentos,
    nota_max: notaMax, penalizacion: pena, mezclar_preguntas: d.mezclarPreguntas, mezclar_opciones: d.mezclarOpciones,
    revision: d.revision, abre, cierra, publicado: d.publicado,
  }
}

/** Crea un simulador por cada banco, todos con los mismos ajustes. O se crean todos o ninguno. */
export async function crearVarios(d: Ajustes, filas: { banco: number; nombre: string; cantidad: number }[]): Promise<string> {
  await exigirAdmin()
  const ajustes = revisarAjustes(d)
  if (typeof ajustes === 'string') return ajustes
  if (!filas.length || filas.length > 200) return 'Marca al menos un banco.'
  const bancos = await sql`select t.id, t.nombre, count(p.id)::int as n from tematicas t left join preguntas p on p.tematica_id = t.id where t.id = any(${enteros(filas.map((f) => f.banco))}::int[]) group by t.id`
  for (const f of filas) {
    const b = bancos.find((x) => x.id === f.banco)
    if (!b) return 'Uno de los bancos ya no existe. Recarga la página.'
    if (!f.nombre.trim()) return `Ponle nombre al simulador de «${b.nombre}».`
    if (!Number.isInteger(f.cantidad) || f.cantidad < 1) return `Indica cuántas preguntas tomar de «${b.nombre}».`
    if (f.cantidad > b.n) return `«${b.nombre}» tiene ${b.n} preguntas y pediste ${f.cantidad}.`
  }
  await sql.begin(async (tx) => {
    for (const f of filas) {
      const [{ id }] = await tx`insert into simuladores ${tx({ ...ajustes, nombre: f.nombre.trim().slice(0, 200), seleccion: 'azar' })} returning id`
      await tx`insert into simulador_tematicas (simulador_id, tematica_id, cantidad) values (${id}, ${f.banco}, ${f.cantidad})`
      await tx`insert into acceso_simuladores (usuario_id, simulador_id) select id, ${id}::int from usuarios where id = any(${enteros(d.alumnos)}::int[]) and rol = 'estudiante'`
    }
  })
  refrescar()
  redirect(`/admin/cursos/${d.curso}`)
}

export async function guardarSimulador(d: DatosSimulador): Promise<string> {
  await exigirAdmin()
  const nombre = d.nombre.trim().slice(0, 200)
  if (!nombre) return 'Ponle un nombre al simulador.'
  const ajustes = revisarAjustes(d)
  if (typeof ajustes === 'string') return ajustes
  if (!['azar', 'fija'].includes(d.seleccion)) return 'Hay una opción no válida.'

  const disponibles = await sql`select t.id, t.nombre, count(p.id)::int as n from tematicas t left join preguntas p on p.tematica_id = t.id group by t.id`
  const partes = d.tematicas.filter((t) => t.cantidad > 0)
  const fijas = [...new Set(d.preguntas)]
  if (d.seleccion === 'azar') {
    if (!partes.length) return 'Indica cuántas preguntas tomar de al menos un banco.'
    for (const t of partes) {
      const x = disponibles.find((v) => v.id === t.id)
      if (!x) return 'Uno de los bancos ya no existe. Recarga la página.'
      if (!Number.isInteger(t.cantidad) || t.cantidad > x.n) return `«${x.nombre}» tiene ${x.n} preguntas y pediste ${t.cantidad}.`
    }
  } else {
    if (!fijas.length) return 'Elige al menos una pregunta.'
    const [{ n }] = await sql`select count(*)::int as n from preguntas p where p.id = any(${fijas}::int[])`
    if (n !== fijas.length) return 'Una de las preguntas elegidas ya no existe. Recarga la página.'
  }

  await sql.begin(async (tx) => {
    const fila = { ...ajustes, nombre, seleccion: d.seleccion }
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
const USUARIO = /^[a-z0-9._@-]{3,60}$/

export type NuevoAlumno = { nombres: string; apellidos: string; usuario: string; clave: string; cursos: number[]; simuladores: number[] }
export type ErrorAlumno = { campo: 'nombres' | 'apellidos' | 'usuario' | 'clave'; mensaje: string }
export async function crearAlumno(d: NuevoAlumno): Promise<ErrorAlumno | null> {
  await exigirAdmin()
  const limpio = (x: string) => String(x).replace(/\s+/g, ' ').trim().slice(0, 100)
  const nombres = limpio(d.nombres)
  const apellidos = limpio(d.apellidos)
  const usuario = String(d.usuario).trim().toLowerCase()
  const clave = String(d.clave)
  if (!nombres) return { campo: 'nombres', mensaje: 'Escribe los nombres.' }
  if (!apellidos) return { campo: 'apellidos', mensaje: 'Escribe los apellidos.' }
  if (!USUARIO.test(usuario)) return { campo: 'usuario', mensaje: 'Usa al menos 3 caracteres: letras sin tilde, números, punto o guion.' }
  if (clave.length < 6 || clave.length > 200 || clave !== clave.trim()) return { campo: 'clave', mensaje: 'Usa al menos 6 caracteres, sin espacios al inicio ni al final.' }
  const cifrada = await cifrarClave(clave)
  const creado = await sql.begin(async (tx) => {
    const [n] = await tx`insert into usuarios (usuario, nombre, clave) values (${usuario}, ${`${nombres} ${apellidos}`}, ${cifrada}) on conflict do nothing returning id`
    if (!n) return false
    await tx`insert into acceso_cursos select ${n.id}, id from cursos where id = any(${d.cursos}::int[])`
    await tx`insert into acceso_simuladores select ${n.id}, id from simuladores where id = any(${d.simuladores}::int[]) and not (curso_id = any(${d.cursos}::int[]))`
    return true
  })
  if (!creado) return { campo: 'usuario', mensaje: `El usuario «${usuario}» ya existe. Elige otro.` }
  refrescar()
  return null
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

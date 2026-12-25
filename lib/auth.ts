import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { hayBase, listo, sql } from './db'
import { claveCorrecta, huella, nuevoToken } from './claves'

export type Usuario = { id: number; usuario: string; nombre: string; rol: 'admin' | 'estudiante' }
const GALLETA = 'sesion'
const DIAS = 14

export const usuarioActual = cache(async (): Promise<Usuario | null> => {
  const token = (await cookies()).get(GALLETA)?.value
  if (!token || !hayBase()) return null
  await listo()
  const [u] = await sql<Usuario[]>`
    select u.id, u.usuario, u.nombre, u.rol from sesiones s join usuarios u on u.id = s.usuario_id
    where s.token = ${huella(token)} and s.expira > now() and u.activo`
  return u ?? null
})

export async function exigirUsuario() {
  return (await usuarioActual()) ?? redirect('/ingresar')
}
export async function exigirAdmin() {
  const u = await exigirUsuario()
  if (u.rol !== 'admin') redirect('/inicio')
  return u
}

export async function ingresar(usuario: string, clave: string): Promise<string | null> {
  await listo()
  const h = await headers()
  const ip = h.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local'
  const nombre = usuario.trim().toLowerCase()
  const origen = `${ip}|${nombre}`
  await sql`delete from ingresos_fallidos where momento < now() - interval '10 minutes'`
  const [{ n }] = await sql`select count(*)::int as n from ingresos_fallidos where origen = ${origen}`
  if (n >= 8) return 'Demasiados intentos. Espera 10 minutos y vuelve a probar.'

  const [u] = await sql`select id, clave, activo from usuarios where usuario = ${nombre}`
  // Se calcula siempre, para que el tiempo de respuesta no revele si el usuario existe.
  const bien = await claveCorrecta(clave, u?.clave ?? `${'0'.repeat(32)}:${'0'.repeat(128)}`)
  if (!u || !bien) {
    await sql`insert into ingresos_fallidos (origen) values (${origen})`
    return 'El usuario o la contraseña no coinciden. Revísalos y vuelve a intentar.'
  }
  if (!u.activo) return 'Tu cuenta está desactivada. Habla con tu profesor.'

  const token = nuevoToken()
  await sql`delete from sesiones where expira < now()`
  await sql`insert into sesiones (token, usuario_id, expira) values (${huella(token)}, ${u.id}, now() + ${DIAS + ' days'}::interval)`
  await sql`update usuarios set ultimo_ingreso = now() where id = ${u.id}`
  ;(await cookies()).set(GALLETA, token, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: DIAS * 86400,
    secure: process.env.NODE_ENV === 'production' && h.get('x-forwarded-proto') !== 'http' && !h.get('host')?.startsWith('localhost'),
  })
  return null
}

export async function salir() {
  const c = await cookies()
  const token = c.get(GALLETA)?.value
  if (token) await sql`delete from sesiones where token = ${huella(token)}`
  c.delete(GALLETA)
}

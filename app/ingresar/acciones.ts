'use server'
import { redirect } from 'next/navigation'
import { ingresar, salir } from '@/lib/auth'

export async function accionIngresar(_: string | null, f: FormData) {
  const usuario = String(f.get('usuario') ?? '')
  const clave = String(f.get('clave') ?? '')
  if (!usuario.trim() || !clave) return 'Escribe tu usuario y tu contraseña.'
  const error = await ingresar(usuario, clave.slice(0, 200))
  if (error) return error
  redirect('/')
}
export async function accionSalir() {
  await salir()
  redirect('/ingresar')
}

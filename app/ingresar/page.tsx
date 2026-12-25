import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { usuarioActual } from '@/lib/auth'
import { hayBase, listo, sql } from '@/lib/db'
import { Formulario } from './formulario'

export const metadata: Metadata = { title: 'Ingresar' }
export const dynamic = 'force-dynamic'

export default async function Ingresar() {
  let falta = ''
  if (!hayBase()) falta = 'Falta conectar la base de datos: en Vercel, agrega DATABASE_URL y vuelve a publicar.'
  else {
    try {
      await listo()
      const [a] = await sql`select 1 from usuarios where rol = 'admin' limit 1`
      if (!a) falta = 'Falta crear el administrador: en Vercel, agrega ADMIN_USUARIO y ADMIN_CLAVE y vuelve a publicar.'
    } catch (e) {
      console.error(e)
      falta = 'No se pudo conectar con la base de datos. Revisa DATABASE_URL en Vercel.'
    }
  }
  if (!falta && (await usuarioActual())) redirect('/')
  return (
    <div className="ingreso">
      <div className="hoja">
        <div className="pila junta">
          <h1>Proceso Policía 2026</h1>
          <p className="suave">Simuladores para practicar por temática</p>
        </div>
        {falta ? <p className="aviso">{falta}</p> : <Formulario />}
      </div>
    </div>
  )
}

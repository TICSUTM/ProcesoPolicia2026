import { redirect } from 'next/navigation'
import { exigirUsuario } from '@/lib/auth'

export default async function Portada() {
  redirect((await exigirUsuario()).rol === 'admin' ? '/admin' : '/inicio')
}

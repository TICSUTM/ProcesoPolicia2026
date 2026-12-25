import Link from 'next/link'
import { accionSalir } from '@/app/ingresar/acciones'
import type { Usuario } from '@/lib/auth'

export function Barra({ u }: { u: Usuario }) {
  return (
    <header className="barra">
      <div>
        <Link href="/" className="marca">Proceso Policía 2026</Link>
        <nav aria-label="Principal">
          {u.rol === 'admin' && <><Link href="/admin">Cursos</Link><Link href="/admin/bancos">Preguntas</Link><Link href="/admin/usuarios">Alumnos</Link><Link href="/inicio">Vista de alumno</Link></>}
        </nav>
        <form action={accionSalir}><span>{u.nombre}</span><button>Salir</button></form>
      </div>
    </header>
  )
}

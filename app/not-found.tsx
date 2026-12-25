import Link from 'next/link'
export default function NoExiste() {
  return <main className="angosto"><h1>Esta página no está disponible</h1><p>Puede que se haya eliminado o que no la tengas asignada.</p><div><Link className="boton lleno" href="/">Ir al inicio</Link></div></main>
}

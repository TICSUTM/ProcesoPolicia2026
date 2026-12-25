import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { Barra } from '@/componentes/barra'
import { Enviar } from '@/componentes/botones'
import { exigirUsuario } from '@/lib/auth'
import { sql } from '@/lib/db'
import { duracion, fecha, num } from '@/lib/fechas'
import { cerrarVencidos, estadoDe, iniciarIntento, simuladoresDe, type Intento } from '@/lib/intentos'

export default async function PaginaSimulador({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const u = await exigirUsuario()
  const id = Number((await params).id)
  if (!Number.isInteger(id)) notFound()
  await cerrarVencidos({ usuario: u.id, simulador: id })
  const [s] = await simuladoresDe(u, id)
  if (!s) notFound()
  const intentos = await sql<Intento[]>`select * from intentos where simulador_id = ${id} and usuario_id = ${u.id} order by id desc`
  const abierto = intentos.find((i) => !i.fin)
  const e = estadoDe(s, intentos.length)
  const { error } = await searchParams

  async function empezar() {
    'use server'
    const r = await iniciarIntento(await exigirUsuario(), id)
    redirect('id' in r ? `/intento/${r.id}` : `/simulador/${id}?error=1`)
  }
  return (
    <>
      <Barra u={u} />
      <main className="angosto">
        <div className="titulo"><div>
          <Link className="volver" href="/inicio">Mis simuladores</Link>
          <h1>{s.nombre}</h1>
          <p className="suave">{s.curso}</p>
        </div></div>
        <div className="hoja aire pila">
          {s.instrucciones && <p style={{ whiteSpace: 'pre-line' }}>{s.instrucciones}</p>}
          <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
            <li>{s.preguntas} preguntas</li>
            <li>{s.minutos ? `${s.minutos} minutos. Al terminar el tiempo se envía solo.` : 'Sin límite de tiempo'}</li>
            <li>{s.max_intentos ? `${s.max_intentos} ${s.max_intentos === 1 ? 'intento' : 'intentos'}; has usado ${intentos.length}` : 'Intentos ilimitados'}</li>
            {Number(s.penalizacion) > 0 && <li>Cada respuesta incorrecta resta {num(s.penalizacion)} puntos. Las que dejes en blanco no restan.</li>}
            {s.revision === 'inmediata' && <li>Puedes comprobar cada respuesta mientras practicas.</li>}
            {s.revision === 'final' && <li>Verás las respuestas correctas al terminar.</li>}
            {s.cierra && <li>Cierra el {fecha(s.cierra)}</li>}
          </ul>
          {error && e !== 'abierto' && <p className="aviso mal" role="alert">No se pudo empezar.</p>}
          {abierto || e === 'abierto' || u.rol === 'admin' ? (
            s.preguntas || abierto ? <form action={empezar}><Enviar>{abierto ? 'Continuar intento' : intentos.length ? 'Practicar otra vez' : 'Empezar'}</Enviar></form>
              : <p className="aviso">Este simulador aún no tiene preguntas.</p>
          ) : (
            <p className="aviso">{{ pronto: `Abre el ${fecha(s.abre)}.`, cerrado: `Cerró el ${fecha(s.cierra)}.`, 'sin-intentos': 'Ya usaste todos tus intentos.', vacio: 'Este simulador aún no tiene preguntas.' }[e as 'pronto']}</p>
          )}
        </div>
        {intentos.some((i) => i.fin) && (
          <section className="seccion">
            <h2>Tus intentos</h2>
            <ul className="lista hoja">
              {intentos.filter((i) => i.fin).map((i) => (
                <li key={i.id}>
                  <div className="cuerpo"><strong className="num">{num(i.nota!)} de {num(i.nota_max)}</strong><span className="suave chico">{fecha(i.inicio)}, en {duracion(+i.fin! - +i.inicio)}</span></div>
                  <Link className="boton" href={`/intento/${i.id}`}>Ver resultado</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  )
}

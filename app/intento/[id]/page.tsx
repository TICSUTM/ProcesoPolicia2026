import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Barra } from '@/componentes/barra'
import { Pregunta } from '@/componentes/pregunta'
import { exigirUsuario } from '@/lib/auth'
import { solucion, visible } from '@/lib/calificar'
import { sql } from '@/lib/db'
import { duracion, fecha, num } from '@/lib/fechas'
import { itemsDe, terminarIntento, type Intento } from '@/lib/intentos'
import { Examen } from './examen'

export const metadata: Metadata = { title: 'Simulador' }
type Fila = Intento & { nombre: string; alumno: string }

export default async function PaginaIntento({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirUsuario()
  const id = Number((await params).id)
  if (!Number.isInteger(id)) notFound()
  const leer = async () => (await sql<Fila[]>`
    select i.*, s.nombre, u.nombre as alumno from intentos i join simuladores s on s.id = i.simulador_id join usuarios u on u.id = i.usuario_id
    where i.id = ${id} and (i.usuario_id = ${u.id} or ${u.rol === 'admin'})`)[0]
  let i = await leer()
  if (!i) notFound()
  if (!i.fin && i.limite && +i.limite <= Date.now()) {
    await terminarIntento(id)
    i = await leer()
  }
  const propio = i.usuario_id === u.id
  const items = await itemsDe(id)

  if (!i.fin) {
    if (!propio) return <><Barra u={u} /><main><p className="hoja vacio">{i.alumno} todavía está rindiendo este intento.</p></main></>
    return (
      <Examen
        id={id} nombre={i.nombre} inmediata={i.revision === 'inmediata'} restante={i.limite ? +i.limite - Date.now() : null}
        preguntas={items.map((x) => visible(x.orden, x.copia))} respuestas={items.map((x) => x.respuesta)}
        soluciones={items.map((x) => (x.comprobada ? solucion(x.copia, x.respuesta) : null))}
      />
    )
  }

  const temas = [...new Set(items.map((x) => x.tematica))].map((nombre) => {
    const xs = items.filter((x) => x.tematica === nombre)
    return { nombre, total: xs.length, bien: xs.reduce((s, x) => s + Number(x.fraccion), 0) }
  }).sort((a, b) => a.bien / a.total - b.bien / b.total)
  const verRevision = !propio || u.rol === 'admin' || i.revision !== 'nunca'
  return (
    <>
      <Barra u={u} />
      <main>
        <div className="titulo">
          <div>
            <Link className="volver" href={propio ? `/simulador/${i.simulador_id}` : `/admin/simuladores/${i.simulador_id}/resultados`}>{propio ? 'Volver al simulador' : 'Volver a resultados'}</Link>
            <h1>{i.nombre}</h1>
            <p className="suave">{propio ? '' : `${i.alumno}. `}{fecha(i.inicio)}, en {duracion(+i.fin - +i.inicio)}</p>
          </div>
        </div>
        <section className="hoja resultado" aria-label="Resultado">
          <p className="nota">{num(i.nota!)} <small>de {num(i.nota_max)}</small></p>
          <div className="temas">
            {temas.map((t) => (
              <div className="tema" key={t.nombre}>
                <span>{t.nombre}</span><strong className="num">{num(t.bien)} de {t.total}</strong>
                <div className="medida"><i style={{ width: `${(t.bien / t.total) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </section>
        {verRevision ? (
          <section className="seccion">
            <h2>Revisión</h2>
            {items.map((x) => (
              <article className="hoja pregunta" key={x.orden}>
                <h3>Pregunta {x.orden} <span className="suave" style={{ fontWeight: 400 }}>{x.tematica}</span></h3>
                <Pregunta p={visible(x.orden, x.copia)} respuesta={x.respuesta} solucion={solucion(x.copia, x.respuesta)} />
              </article>
            ))}
          </section>
        ) : <p className="aviso">En este simulador no se muestran las respuestas correctas.</p>}
      </main>
    </>
  )
}

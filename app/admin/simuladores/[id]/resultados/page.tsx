import Link from 'next/link'
import { notFound } from 'next/navigation'
import { exigirAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { fecha, num } from '@/lib/fechas'
import { Texto } from '@/componentes/contenido'
import { aTexto } from '@/lib/html'
import { recortar } from '@/lib/mate'
import { cerrarVencidos, simuladoresDe } from '@/lib/intentos'

export default async function Resultados({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirAdmin()
  const id = Number((await params).id)
  const [s] = Number.isInteger(id) ? await simuladoresDe(u, id) : []
  if (!s) notFound()
  await cerrarVencidos({ simulador: id })
  const alumnos = await sql`
    select u.id, u.nombre, count(*)::int as n, max(i.nota / i.nota_max) as mejor, avg(i.nota / i.nota_max) as media, max(i.inicio) as ultimo
    from intentos i join usuarios u on u.id = i.usuario_id where i.simulador_id = ${id} and i.fin is not null and u.rol = 'estudiante' group by u.id order by u.nombre`
  const temas = await sql`
    select u.id as alumno, ip.tematica, avg(ip.fraccion) as f from intento_preguntas ip join intentos i on i.id = ip.intento_id join usuarios u on u.id = i.usuario_id
    where i.simulador_id = ${id} and i.fin is not null and u.rol = 'estudiante' group by 1, 2 order by 2`
  const nombres = [...new Set(temas.map((t) => t.tematica as string))]
  const falladas = await sql`
    select ip.pregunta_id, min(p.enunciado) as enunciado, min(ip.tematica) as tematica, count(*)::int as n, count(*) filter (where ip.fraccion < 0.995)::int as mal
    from intento_preguntas ip join intentos i on i.id = ip.intento_id join usuarios u on u.id = i.usuario_id join preguntas p on p.id = ip.pregunta_id
    where i.simulador_id = ${id} and i.fin is not null and u.rol = 'estudiante' group by 1 having count(*) filter (where ip.fraccion < 0.995) > 0
    order by count(*) filter (where ip.fraccion < 0.995)::float / count(*) desc, count(*) desc limit 15`
  const intentos = await sql`
    select i.id, u.nombre, i.inicio, i.fin, i.nota, i.nota_max from intentos i join usuarios u on u.id = i.usuario_id
    where i.simulador_id = ${id} and u.rol = 'estudiante' order by i.id desc limit 200`
  const por = (f: unknown) => `${Math.round(Number(f) * 100)} %`
  const max = Number(s.nota_max)
  return (
    <>
      <div className="titulo"><div><Link className="volver" href={`/admin/cursos/${s.curso_id}`}>{s.curso}</Link><h1>Resultados de {s.nombre}</h1></div></div>
      {!intentos.length && <p className="hoja vacio">Ningún alumno lo ha rendido todavía.</p>}
      {alumnos.length > 0 && (
        <section className="seccion"><h2>Por alumno</h2>
          <div className="hoja tabla"><table className="datos">
            <thead><tr><th>Alumno</th><th className="der">Intentos</th><th className="der">Mejor nota</th><th className="der">Promedio</th>{nombres.length > 1 && nombres.map((n) => <th className="der" key={n}>{n}</th>)}</tr></thead>
            <tbody>{alumnos.map((a) => (
              <tr key={a.id}><td>{a.nombre}</td><td className="der">{a.n}</td><td className="der">{num(a.mejor * max)} de {num(max)}</td><td className="der">{num(a.media * max)}</td>
                {nombres.length > 1 && nombres.map((n) => { const t = temas.find((x) => x.alumno === a.id && x.tematica === n); return <td className="der" key={n}>{t ? por(t.f) : ''}</td> })}</tr>
            ))}</tbody></table></div>
        </section>
      )}
      {falladas.length > 0 && (
        <section className="seccion"><h2>Preguntas que más fallan</h2>
          <ul className="lista hoja">{falladas.map((f) => (
            <li key={f.pregunta_id}><div className="cuerpo"><Texto>{recortar(aTexto(f.enunciado), 220)}</Texto><span className="chico suave">{f.tematica}</span></div><span className="num">Fallada {f.mal} de {f.n} veces</span></li>
          ))}</ul>
        </section>
      )}
      {intentos.length > 0 && (
        <section className="seccion"><h2>Intentos</h2>
          <ul className="lista hoja">{intentos.map((i) => (
            <li key={i.id}><div className="cuerpo"><strong>{i.nombre}</strong><span className="suave chico">{fecha(i.inicio)}</span></div>
              {i.fin ? <><span className="num">{num(i.nota)} de {num(i.nota_max)}</span><Link className="boton" href={`/intento/${i.id}`}>Ver respuestas</Link></> : <span className="estado ambar">En curso</span>}</li>
          ))}</ul>
        </section>
      )}
    </>
  )
}

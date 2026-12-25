import type { Metadata } from 'next'
import Link from 'next/link'
import { Barra } from '@/componentes/barra'
import { exigirUsuario } from '@/lib/auth'
import { sql } from '@/lib/db'
import { fecha, num } from '@/lib/fechas'
import { cerrarVencidos, estadoDe, simuladoresDe } from '@/lib/intentos'

export const metadata: Metadata = { title: 'Mis simuladores' }

export default async function Inicio() {
  const u = await exigirUsuario()
  await cerrarVencidos({ usuario: u.id })
  const lista = await simuladoresDe(u)
  const uso = await sql`select simulador_id, count(*)::int as n, max(nota / nota_max) as mejor, bool_or(fin is null) as abierto from intentos where usuario_id = ${u.id} group by 1`
  const cursos = [...new Set(lista.map((s) => s.curso_id))].map((id) => lista.filter((s) => s.curso_id === id))
  return (
    <>
      <Barra u={u} />
      <main>
        <h1>Mis simuladores</h1>
        {!lista.length && <p className="hoja vacio">Todavía no tienes simuladores asignados. Cuando tu profesor te asigne uno, aparecerá aquí.</p>}
        {cursos.map((ss) => (
          <section className="seccion" key={ss[0].curso_id}>
            <h2>{ss[0].curso}</h2>
            <ul className="lista hoja">
              {ss.map((s) => {
                const x = uso.find((v) => v.simulador_id === s.id)
                const e = estadoDe(s, x?.n ?? 0)
                return (
                  <li key={s.id}>
                    <div className="cuerpo">
                      <h3>{s.nombre}</h3>
                      <p className="suave">{s.preguntas} preguntas, {s.minutos ? `${s.minutos} minutos` : 'sin límite de tiempo'}</p>
                      {x?.mejor != null && <p className="chico">Tu mejor nota: <strong className="num">{num(x.mejor * Number(s.nota_max))} de {num(s.nota_max)}</strong></p>}
                      {e === 'pronto' && <p className="chico">Abre el {fecha(s.abre)}</p>}
                      {e === 'abierto' && s.cierra && <p className="chico">Cierra el {fecha(s.cierra)}</p>}
                    </div>
                    {!s.publicado && <span className="estado gris">Borrador</span>}
                    {e === 'cerrado' && <span className="estado gris">Cerrado</span>}
                    <Link className={`boton ${x?.abierto || e === 'abierto' ? 'lleno' : ''}`} href={`/simulador/${s.id}`}>
                      {x?.abierto ? 'Continuar' : e === 'abierto' ? 'Practicar' : 'Ver'}<span className="oculto"> {s.nombre}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </main>
    </>
  )
}

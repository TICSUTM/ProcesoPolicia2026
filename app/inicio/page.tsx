import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import Link from 'next/link'
import { Barra } from '@/componentes/barra'
import { Portada } from '@/componentes/portada'
import { Tablero } from '@/componentes/tablero'
import { exigirUsuario } from '@/lib/auth'
import { tableroDe } from '@/lib/tablero'

export const metadata: Metadata = { title: 'Mis cursos' }

export default async function Inicio() {
  const u = await exigirUsuario()
  const todos = await tableroDe(u)
  const cursos = [...new Set(todos.map((s) => s.curso_id))].map((id) => todos.filter((s) => s.curso_id === id))
  // Con un solo curso se muestran de una vez sus simuladores, para ahorrar un paso.
  const unico = cursos.length === 1
  return (
    <>
      <Barra u={u} />
      <main>
        <h1>{unico ? cursos[0][0].curso : 'Mis cursos'}</h1>
        {!cursos.length && <p className="hoja vacio">Todavía no tienes simuladores asignados. Cuando tu profesor te asigne uno, aparecerá aquí.</p>}
        {unico && <Tablero simuladores={cursos[0]} vistaInicial={(await cookies()).get('vista')?.value === 'lista' ? 'lista' : 'tarjetas'} />}
        {cursos.length > 1 && (
          <ul className="tarjetas">
            {cursos.map((ss) => {
              const hechos = ss.filter((s) => s.intentos > 0).length
              return (
                <li className="tarjeta" key={ss[0].curso_id}>
                  <Portada semilla={ss[0].curso_id * 3} />
                  <div className="interior">
                    <h2><Link href={`/curso/${ss[0].curso_id}`}>{ss[0].curso}</Link></h2>
                    <div className="pie">
                      <div className="tema chico">
                        <span>Simuladores practicados</span><strong className="num">{hechos} de {ss.length}</strong>
                        <div className="medida"><i style={{ width: `${(hechos / ss.length) * 100}%` }} /></div>
                      </div>
                      <span className="boton lleno" aria-hidden="true">Entrar</span>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </main>
    </>
  )
}

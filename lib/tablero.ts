import type { Usuario } from './auth'
import { sql } from './db'
import { fecha, num } from './fechas'
import { cerrarVencidos, estadoDe, simuladoresDe } from './intentos'

export type Situacion = 'nuevo' | 'en-curso' | 'practicado'
export type Tarjeta = {
  id: number; curso_id: number; curso: string; nombre: string; detalle: string; situacion: Situacion
  intentos: number; porcentaje: number | null; nota: string; aviso: string; borrador: boolean; accion: string; principal: boolean
}

/** Los simuladores del alumno, listos para mostrarse como tarjetas o como lista. */
export async function tableroDe(u: Usuario): Promise<Tarjeta[]> {
  await cerrarVencidos({ usuario: u.id })
  const [lista, uso] = await Promise.all([
    simuladoresDe(u),
    sql`select simulador_id, count(*)::int as n, count(fin)::int as hechos, max(nota / nota_max)::float8 as mejor, bool_or(fin is null) as abierto
      from intentos where usuario_id = ${u.id} group by 1`,
  ])
  return lista.map((s) => {
    const x = uso.find((v) => v.simulador_id === s.id)
    const e = estadoDe(s, x?.n ?? 0)
    const hechos: number = x?.hechos ?? 0
    const mejor: number | null = x?.mejor ?? null
    return {
      id: s.id, curso_id: s.curso_id, curso: s.curso, nombre: s.nombre,
      detalle: `${s.preguntas} ${s.preguntas === 1 ? 'pregunta' : 'preguntas'}, ${s.minutos ? `${s.minutos} minutos` : 'sin límite de tiempo'}`,
      situacion: x?.abierto ? 'en-curso' : hechos ? 'practicado' : 'nuevo',
      intentos: hechos,
      porcentaje: mejor === null ? null : Math.round(mejor * 100),
      nota: mejor === null ? '' : `${num(mejor * Number(s.nota_max))} de ${num(s.nota_max)}`,
      aviso: x?.abierto ? '' : e === 'pronto' ? `Abre el ${fecha(s.abre)}` : e === 'cerrado' ? 'Cerrado' : e === 'sin-intentos' ? 'Sin más intentos'
        : e === 'vacio' ? 'Aún sin preguntas' : s.cierra ? `Cierra el ${fecha(s.cierra)}` : '',
      borrador: !s.publicado,
      accion: x?.abierto ? 'Continuar' : e !== 'abierto' ? 'Ver' : hechos ? 'Practicar otra vez' : 'Empezar',
      principal: Boolean(x?.abierto) || e === 'abierto',
    }
  })
}

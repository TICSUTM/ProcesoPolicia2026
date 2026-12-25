import { usuarioActual } from '@/lib/auth'
import { limpiarRespuesta, solucion } from '@/lib/calificar'
import { sql } from '@/lib/db'
import { terminarIntento, type Intento, type Item } from '@/lib/intentos'

const error = (mensaje: string, status: number, extra = {}) => Response.json({ error: mensaje, ...extra }, { status })

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await usuarioActual()
  if (!u) return error('Tu sesión terminó. Vuelve a ingresar.', 401)
  const id = Number((await params).id)
  const [i] = Number.isInteger(id) ? await sql<Intento[]>`select * from intentos where id = ${id} and usuario_id = ${u.id}` : []
  if (!i) return error('Este intento no existe.', 404)
  if (i.fin) return error('El intento ya terminó.', 409, { terminado: true })

  const cuerpo = await req.json()
  // 10 segundos de gracia para lo que venía en camino cuando se acabó el tiempo.
  const vencido = i.limite && i.limite.getTime() + 10_000 < Date.now()
  if (cuerpo.accion === 'terminar' || vencido) {
    await terminarIntento(id)
    return Response.json({ terminado: true })
  }

  const orden = Number(cuerpo.orden)
  const [x] = Number.isInteger(orden) ? await sql<Item[]>`select copia, comprobada, respuesta from intento_preguntas where intento_id = ${id} and orden = ${orden}` : []
  if (!x) return error('Esa pregunta no existe.', 404)
  if (x.comprobada) return Response.json({ solucion: solucion(x.copia, x.respuesta) })

  const r = limpiarRespuesta(x.copia.datos, cuerpo.respuesta)
  const comprobar = cuerpo.accion === 'comprobar' && i.revision === 'inmediata'
  if (comprobar && r === null) return error('Responde la pregunta antes de comprobarla.', 400)
  const g = await sql`
    update intento_preguntas set respuesta = ${r === null ? null : sql.json(r as never)}, comprobada = ${comprobar}
    where intento_id = ${id} and orden = ${orden} and not comprobada
      and exists (select 1 from intentos where id = ${id} and fin is null)`
  if (!g.count) return error('La respuesta ya no se puede cambiar.', 409)
  return Response.json(comprobar ? { solucion: solucion(x.copia, r) } : { ok: true })
}

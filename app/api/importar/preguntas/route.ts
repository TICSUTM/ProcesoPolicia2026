import { usuarioActual } from '@/lib/auth'
import { huella } from '@/lib/claves'
import { sql } from '@/lib/db'
import { limpiarHtml } from '@/lib/html'
import type { Datos, PreguntaBanco } from '@/lib/tipos'

const s = (x: unknown) => (typeof x === 'string' ? x : '')
const n = (x: unknown) => (Number.isFinite(Number(x)) ? Number(x) : 0)

function limpiarDatos(d: Datos): Datos | null {
  if (d?.tipo === 'opcion' && d.opciones?.length >= 2)
    return { tipo: 'opcion', unica: !!d.unica, mezclar: !!d.mezclar, opciones: d.opciones.map((o) => ({ html: limpiarHtml(s(o.html)), fraccion: n(o.fraccion), retro: limpiarHtml(s(o.retro)) })) }
  if (d?.tipo === 'corta' && d.respuestas?.length)
    return { tipo: 'corta', mayusculas: !!d.mayusculas, respuestas: d.respuestas.map((r) => ({ texto: s(r.texto), fraccion: n(r.fraccion) })) }
  if (d?.tipo === 'numerica' && d.respuestas?.length)
    return { tipo: 'numerica', respuestas: d.respuestas.map((r) => ({ valor: n(r.valor), tolerancia: n(r.tolerancia), fraccion: n(r.fraccion) })) }
  if (d?.tipo === 'emparejar' && d.pares?.length >= 2)
    return { tipo: 'emparejar', pares: d.pares.map((p) => ({ html: limpiarHtml(s(p.html)), respuesta: s(p.respuesta) })) }
  return null
}

export async function POST(req: Request) {
  if ((await usuarioActual())?.rol !== 'admin') return Response.json({ error: 'Vuelve a ingresar como administrador.' }, { status: 403 })
  const { curso, tematica, preguntas } = (await req.json()) as { curso: number; tematica: string; preguntas: PreguntaBanco[] }
  const nombre = s(tematica).trim().slice(0, 200)
  if (!nombre || !Array.isArray(preguntas) || !Number.isInteger(curso)) return Response.json({ error: 'Faltan datos para guardar.' }, { status: 400 })
  const [c] = await sql`select 1 from cursos where id = ${curso}`
  if (!c) return Response.json({ error: 'El curso ya no existe.' }, { status: 404 })

  const filas = preguntas.flatMap((p) => {
    const datos = limpiarDatos(p.datos)
    const enunciado = limpiarHtml(s(p.enunciado))
    if (!datos || !enunciado) return []
    return [{ nombre: s(p.nombre).slice(0, 300), tipo: datos.tipo, enunciado, retro: limpiarHtml(s(p.retro)), datos, huella: huella(JSON.stringify([enunciado, datos])) }]
  })
  const nuevas = await sql.begin(async (tx) => {
    const [t] = await tx`insert into tematicas (curso_id, nombre) values (${curso}, ${nombre})
      on conflict (curso_id, nombre) do update set nombre = excluded.nombre returning id`
    let k = 0
    for (const f of filas) {
      const r = await tx`insert into preguntas (tematica_id, nombre, tipo, enunciado, retro, datos, huella)
        values (${t.id}, ${f.nombre}, ${f.tipo}, ${f.enunciado}, ${f.retro}, ${tx.json(f.datos as never)}, ${f.huella})
        on conflict (tematica_id, huella) do nothing`
      k += r.count
    }
    return k
  })
  return Response.json({ nuevas, repetidas: filas.length - nuevas })
}

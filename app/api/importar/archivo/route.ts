import { usuarioActual } from '@/lib/auth'
import { huella } from '@/lib/claves'
import { sql } from '@/lib/db'

const PERMITIDOS = /^(image\/(png|jpeg|gif|webp|svg\+xml)|audio\/(mpeg|ogg|wav|mp4))$/

export async function POST(req: Request) {
  if ((await usuarioActual())?.rol !== 'admin') return Response.json({ error: 'Vuelve a ingresar como administrador.' }, { status: 403 })
  const mime = req.headers.get('content-type') ?? ''
  if (!PERMITIDOS.test(mime)) return Response.json({ error: 'Formato no admitido.' }, { status: 415 })
  const datos = Buffer.from(await req.arrayBuffer())
  if (!datos.length || datos.length > 4_100_000) return Response.json({ error: 'El archivo está vacío o pesa más de 4 MB.' }, { status: 413 })
  const id = huella(datos).slice(0, 40)
  await sql`insert into archivos (id, mime, datos) values (${id}, ${mime}, ${datos}) on conflict do nothing`
  return Response.json({ url: `/api/archivo/${id}` })
}

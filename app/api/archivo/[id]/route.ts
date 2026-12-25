import { usuarioActual } from '@/lib/auth'
import { sql } from '@/lib/db'

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await usuarioActual())) return new Response('Ingresa para ver este archivo.', { status: 401 })
  const [a] = await sql<{ mime: string; datos: Buffer }[]>`select mime, datos from archivos where id = ${(await params).id}`
  if (!a) return new Response('No existe.', { status: 404 })
  const cabeceras: Record<string, string> = {
    'Content-Type': a.mime, 'Cache-Control': 'private, max-age=31536000, immutable', 'Accept-Ranges': 'bytes',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  }
  // Safari en iPhone solo reproduce audio si el servidor entrega el archivo por partes.
  const r = req.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/)
  if (r) {
    const ini = Number(r[1])
    const fin = Math.min(r[2] ? Number(r[2]) : Infinity, a.datos.length - 1)
    if (ini > fin) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${a.datos.length}` } })
    return new Response(new Uint8Array(a.datos.subarray(ini, fin + 1)), {
      status: 206, headers: { ...cabeceras, 'Content-Range': `bytes ${ini}-${fin}/${a.datos.length}` },
    })
  }
  return new Response(new Uint8Array(a.datos), { headers: cabeceras })
}

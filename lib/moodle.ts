// Lee un XML de Moodle en el navegador. Así el archivo puede pesar más que el límite de envío de Vercel.
import type { Datos, PreguntaBanco } from './tipos'

export type Archivo = { ficha: string; nombre: string; blob: Blob }
export type Grupo = { categoria: string; preguntas: PreguntaBanco[] }
export type Lectura = { grupos: Grupo[]; archivos: Archivo[]; omitidas: { nombre: string; motivo: string }[]; avisos: string[] }

const MIME: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml',
  mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4',
}
export const MAX_ARCHIVO = 4_000_000

const TIPOS: Record<string, string> = {
  essay: 'ensayo (requiere calificación manual)', cloze: 'respuestas incrustadas (Cloze)', gapselect: 'seleccionar palabras faltantes',
  ddwtos: 'arrastrar palabras al texto', ddimageortext: 'arrastrar sobre imagen', ddmarker: 'arrastrar marcadores', calculated: 'calculada',
  calculatedmulti: 'calculada', calculatedsimple: 'calculada', description: 'descripción (no es una pregunta)', ordering: 'ordenar',
}

const hijos = (e: Element | null | undefined, t: string) => (e ? [...e.children].filter((x) => x.tagName === t) : [])
const hijo = (e: Element | null | undefined, t: string) => hijos(e, t)[0]
const texto = (e: Element | null | undefined) => hijo(e, 'text')?.textContent ?? ''
const escapar = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function nombreCategoria(ruta: string) {
  const partes = ruta.replace(/\/\//g, '\u0001').split('/').map((x) => x.replace(/\u0001/g, '/').trim())
  return partes.filter((x) => x && !/^\$\w+\$$/.test(x) && x.toLowerCase() !== 'top').join(' / ')
}

export async function leerMoodle(xml: string): Promise<Lectura> {
  const doc = new DOMParser().parseFromString(xml.replace(/^\uFEFF?\s*/, ''), 'text/xml')
  const error = doc.querySelector('parsererror')
  if (error) throw new Error(`El archivo no es un XML válido. ${(error.textContent ?? '').match(/error on line \d+[^\n]*/)?.[0] ?? ''}`)
  if (doc.documentElement.tagName !== 'quiz') throw new Error('El archivo no es un banco de preguntas de Moodle: debe empezar con <quiz>.')

  const archivos: Archivo[] = []
  const avisos: string[] = []
  const omitidas: Lectura['omitidas'] = []
  const grupos = new Map<string, PreguntaBanco[]>()
  let categoria = ''

  const guardar = async (nombre: string, base64: string, mime: string) => {
    let blob = await (await fetch(`data:${mime};base64,${base64.replace(/\s/g, '')}`)).blob()
    if (blob.size > MAX_ARCHIVO && /^image\/(png|jpeg|webp)$/.test(mime)) blob = await reducir(blob)
    if (blob.size > MAX_ARCHIVO) {
      avisos.push(`«${nombre}» pesa más de 4 MB y no se subirá.`)
      return ''
    }
    const ficha = `@@ARCHIVO:${archivos.length}@@`
    archivos.push({ ficha, nombre, blob })
    return ficha
  }

  /** Texto de Moodle a HTML, con sus archivos reemplazados por fichas que se cambian al subirlos. */
  const html = async (e: Element | undefined, formatoPadre = 'html'): Promise<string> => {
    if (!e) return ''
    let h = texto(e).trim()
    if (!h) return ''
    const formato = e.getAttribute('format') ?? formatoPadre
    if (formato === 'plain_text') h = escapar(h).replace(/\n/g, '<br>')
    else if (formato !== 'html' && !/<(p|br|div|table|ul|ol)\b/i.test(h)) h = h.replace(/\n/g, '<br>')

    for (const f of hijos(e, 'file')) {
      const nombre = f.getAttribute('name') ?? ''
      const mime = MIME[nombre.split('.').pop()?.toLowerCase() ?? '']
      if (!mime) { avisos.push(`«${nombre}» tiene un formato que no se puede mostrar.`); continue }
      const ficha = await guardar(nombre, f.textContent ?? '', mime)
      h = h.replace(/@@PLUGINFILE@@\/([^"'<>?]+)(\?[^"'<>]*)?/g, (todo, ruta: string) => {
        let r = ruta
        try { r = decodeURIComponent(ruta) } catch {}
        return r.split('/').pop() === nombre ? ficha : todo
      })
    }
    const incrustadas = [...h.matchAll(/data:(image\/[\w+.-]+|audio\/[\w+.-]+);base64,([A-Za-z0-9+/=\s]+)/g)]
    for (const [todo, mime, b64] of incrustadas)
      if (h.includes(todo)) h = h.split(todo).join(await guardar('imagen incrustada', b64, mime))
    if (h.includes('@@PLUGINFILE@@')) avisos.push('Hay una pregunta que menciona una imagen o audio que no viene dentro del XML.')
    return h
  }

  for (const q of hijos(doc.documentElement, 'question')) {
    const tipo = q.getAttribute('type') ?? ''
    if (tipo === 'category') { categoria = nombreCategoria(texto(hijo(q, 'category'))); continue }
    const nombre = texto(hijo(q, 'name')).trim()
    const omitir = (motivo: string) => omitidas.push({ nombre: nombre || '(sin nombre)', motivo })
    const formato = hijo(q, 'questiontext')?.getAttribute('format') ?? 'html'
    const frac = (a: Element) => Number(a.getAttribute('fraction') ?? 0) / 100
    let datos: Datos

    if (tipo === 'multichoice' || tipo === 'multichoiceset' || tipo === 'truefalse') {
      const vf = tipo === 'truefalse'
      const opciones = []
      for (const a of hijos(q, 'answer')) {
        const h = vf ? (texto(a).trim().toLowerCase() === 'true' ? 'Verdadero' : 'Falso') : await html(a, formato)
        if (h) opciones.push({ html: h, fraccion: frac(a), retro: await html(hijo(a, 'feedback')) })
      }
      if (vf) opciones.sort((a) => (a.html === 'Verdadero' ? -1 : 1))
      if (opciones.length < 2) { omitir('tiene menos de dos opciones'); continue }
      if (!opciones.some((o) => o.fraccion > 0)) { omitir('no tiene marcada la respuesta correcta'); continue }
      const unica = vf || !/^(false|0)$/i.test(hijo(q, 'single')?.textContent?.trim() ?? 'true')
      datos = { tipo: 'opcion', unica: unica && tipo !== 'multichoiceset', mezclar: !vf && !/^(false|0)$/i.test(hijo(q, 'shuffleanswers')?.textContent?.trim() ?? 'true'), opciones }
    } else if (tipo === 'shortanswer') {
      const respuestas = hijos(q, 'answer').map((a) => ({ texto: texto(a).trim(), fraccion: frac(a) })).filter((r) => r.texto && r.fraccion > 0)
      if (!respuestas.length) { omitir('no tiene respuesta correcta'); continue }
      datos = { tipo: 'corta', mayusculas: hijo(q, 'usecase')?.textContent?.trim() === '1', respuestas }
    } else if (tipo === 'numerical') {
      const respuestas = hijos(q, 'answer')
        .map((a) => ({ valor: Number(texto(a).trim().replace(',', '.') || NaN), tolerancia: Math.abs(Number(hijo(a, 'tolerance')?.textContent)) || 0, fraccion: frac(a) }))
        .filter((r) => Number.isFinite(r.valor) && r.fraccion > 0)
      if (!respuestas.length) { omitir('no tiene respuesta correcta'); continue }
      datos = { tipo: 'numerica', respuestas }
    } else if (tipo === 'matching') {
      const pares = []
      for (const s of hijos(q, 'subquestion')) {
        const respuesta = texto(hijo(s, 'answer')).trim()
        if (respuesta) pares.push({ html: await html(s, formato), respuesta })
      }
      if (pares.filter((p) => p.html).length < 2) { omitir('tiene menos de dos parejas'); continue }
      datos = { tipo: 'emparejar', pares }
    } else {
      omitir(`tipo no compatible: ${TIPOS[tipo] ?? tipo}`)
      continue
    }

    const enunciado = await html(hijo(q, 'questiontext'))
    if (!enunciado) { omitir('no tiene enunciado'); continue }
    const lista = grupos.get(categoria) ?? grupos.set(categoria, []).get(categoria)!
    lista.push({ nombre, enunciado, retro: await html(hijo(q, 'generalfeedback')), datos })
  }
  return { grupos: [...grupos].map(([categoria, preguntas]) => ({ categoria, preguntas })), archivos, omitidas, avisos: [...new Set(avisos)] }
}

async function reducir(blob: Blob) {
  const img = await createImageBitmap(blob)
  const k = Math.min(1, 1600 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * k)
  c.height = Math.round(img.height * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return new Promise<Blob>((ok) => c.toBlob((b) => ok(b ?? blob), 'image/webp', 0.88))
}

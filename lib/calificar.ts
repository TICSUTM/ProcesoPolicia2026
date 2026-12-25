import type { Copia, Datos, PreguntaBanco, PreguntaVisible, Respuesta, Solucion } from './tipos'

export function barajar<T>(lista: T[]): T[] {
  const a = [...lista]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function crearCopia(p: Pick<PreguntaBanco, 'enunciado' | 'retro' | 'datos'>, mezclar: boolean): Copia {
  const d = p.datos
  if (d.tipo === 'opcion' && mezclar && d.mezclar)
    return { enunciado: p.enunciado, retro: p.retro, datos: { ...d, opciones: barajar(d.opciones) } }
  if (d.tipo === 'emparejar') {
    const conTexto = d.pares.filter((x) => x.html)
    return {
      enunciado: p.enunciado,
      retro: p.retro,
      datos: { ...d, pares: mezclar ? barajar(conTexto) : conTexto },
      // Siempre desordenada: en el orden original revelaría las parejas.
      lista: barajar([...new Set(d.pares.map((x) => x.respuesta))]),
    }
  }
  return { enunciado: p.enunciado, retro: p.retro, datos: d }
}

export function visible(orden: number, c: Copia): PreguntaVisible {
  const d = c.datos
  return {
    orden,
    enunciado: c.enunciado,
    tipo: d.tipo,
    ...(d.tipo === 'opcion' && { unica: d.unica, opciones: d.opciones.map((o) => o.html) }),
    ...(d.tipo === 'emparejar' && { pares: d.pares.map((p) => p.html), lista: c.lista }),
  }
}

/** Descarta cualquier respuesta que no corresponda a la pregunta. null = sin responder. */
export function limpiarRespuesta(d: Datos, r: unknown): Respuesta {
  const indice = (x: unknown): x is number =>
    d.tipo === 'opcion' && Number.isInteger(x) && (x as number) >= 0 && (x as number) < d.opciones.length
  if (d.tipo === 'opcion') {
    if (d.unica) return indice(r) ? r : null
    if (!Array.isArray(r)) return null
    const sel = [...new Set(r.filter(indice))].sort((a, b) => a - b)
    return sel.length ? sel : null
  }
  if (d.tipo === 'emparejar') {
    if (!Array.isArray(r)) return null
    const v = d.pares.map((_, i) => (typeof r[i] === 'string' ? r[i].slice(0, 2000) : ''))
    return v.some(Boolean) ? v : null
  }
  return typeof r === 'string' && r.trim() ? r.slice(0, 500) : null
}

const compactar = (s: string) => s.normalize('NFC').replace(/[’‘´`]/g, "'").replace(/\s+/g, ' ').trim()

function coincide(texto: string, patron: string, mayusculas: boolean) {
  const re = compactar(patron)
    .split(/(?<!\\)\*/)
    .map((x) => x.replace(/\\\*/g, '*').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*')
  return new RegExp(`^${re}$`, mayusculas ? 'su' : 'siu').test(compactar(texto))
}

export function leerNumero(s: string) {
  const t = s.replace(/\s/g, '')
  const n = t.includes(',') && !t.includes('.') ? t.replace(',', '.') : t
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(n) ? Number(n) : NaN
}

/** Devuelve de 0 a 1: qué parte de la pregunta está bien. */
export function calificar(d: Datos, r: Respuesta): number {
  if (r === null) return 0
  let f = 0
  if (d.tipo === 'opcion') {
    if (d.unica) f = d.opciones[r as number]?.fraccion ?? 0
    else {
      // Si el XML no resta por marcar opciones incorrectas, marcar todas daría el puntaje completo.
      const buenas = d.opciones.filter((o) => o.fraccion > 0).length || 1
      for (const i of r as number[]) f += d.opciones[i].fraccion || -1 / buenas
    }
  } else if (d.tipo === 'corta') {
    f = Math.max(0, ...d.respuestas.filter((x) => coincide(r as string, x.texto, d.mayusculas)).map((x) => x.fraccion))
  } else if (d.tipo === 'numerica') {
    const n = leerNumero(r as string)
    f = Math.max(0, ...d.respuestas.filter((x) => Math.abs(n - x.valor) <= x.tolerancia + 1e-9).map((x) => x.fraccion))
  } else {
    f = d.pares.filter((p, i) => p.respuesta === (r as string[])[i]).length / (d.pares.length || 1)
  }
  f = Math.min(1, Math.max(0, f))
  return f > 0.995 ? 1 : f < 0.005 ? 0 : f
}

export function solucion(c: Copia, r: Respuesta): Solucion {
  const d = c.datos
  const base = { fraccion: calificar(d, r), retro: c.retro }
  if (d.tipo === 'opcion') {
    const max = Math.max(...d.opciones.map((o) => o.fraccion))
    return {
      ...base,
      correctas: d.opciones.flatMap((o, i) => ((d.unica ? o.fraccion === max : o.fraccion > 0) ? [i] : [])),
      retros: d.opciones.map((o) => o.retro),
    }
  }
  if (d.tipo === 'emparejar') return { ...base, pares: d.pares.map((p) => p.respuesta) }
  const buenas = d.respuestas.filter((x) => x.fraccion >= 0.995)
  return {
    ...base,
    texto: (buenas.length ? buenas : d.respuestas)
      .map((x) => ('texto' in x ? x.texto : String(x.valor).replace('.', ',')))
      .join(' / '),
  }
}

export function notaFinal(items: { fraccion: number; respondida: boolean }[], penalizacion: number, notaMax: number) {
  if (!items.length) return 0
  const puntos = items.reduce((s, x) => s + (x.fraccion > 0 ? x.fraccion : x.respondida ? -penalizacion : 0), 0)
  return Math.round((Math.max(0, puntos) / items.length) * notaMax * 100) / 100
}

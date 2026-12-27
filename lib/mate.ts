// Reconoce las formas habituales de escribir LaTeX en Moodle: \( \), \[ \], $$ $$, $ $, [tex] y \begin{…}.
const REGION = /\\\([\s\S]{1,3000}?\\\)|\\\[[\s\S]{1,3000}?\\\]|\$\$[\s\S]{1,3000}?\$\$|\[tex\][\s\S]{1,3000}?\[\/tex\]|\\begin\{(\w+\*?)\}[\s\S]{1,3000}?\\end\{\1\}/g
// Un solo $ también se usa para dinero: solo vale como fórmula si lo de adentro parece una.
const SIMPLE = /(?<![\\$\w])\$(?![\s$])([^$\n]{0,300}?[^\s$\\])\$(?![\d$])/g
const pareceFormula = (x: string) => /[\\^_={}]/.test(x) || /^[a-zA-Z]$/.test(x) || /^[\da-zA-Z\s.,()|<>/*+-]*[a-zA-Z<>/*+-][\da-zA-Z\s.,()|<>/*+-]*$/.test(x) && !/[a-zA-Z]{2}/.test(x)
const ETIQUETA = /<\/?(span|b|i|em|strong|u|font|p|div|br|sub|sup)(\s+[\w-]+=("[^"]*"|'[^']*'))*\s*\/?>/gi

const limpiar = (f: string) => f.replace(ETIQUETA, (_, t: string) => (/^(br|p|div)$/i.test(t) ? ' ' : '')).replace(/</g, '&lt;')

/** Antes de limpiar el HTML: evita que «a<b» se tome por una etiqueta y quita el formato metido dentro de la fórmula. */
export const protegerFormulas = (h: string) =>
  h.replace(REGION, limpiar).replace(SIMPLE, (todo, x: string) => (pareceFormula(x) ? limpiar(todo) : todo))

export const tieneFormulas = (h: string) => /\\\(|\\\[|\$|\[tex\]|\\begin\{/.test(h)

/** Deja solo los delimitadores que entiende KaTeX. $$ va en su propia línea únicamente si está solo en su párrafo. */
export function normalizarFormulas(h: string) {
  const r = h.replace(REGION, (f: string, _entorno: string, pos: number) => {
    if (f.startsWith('[tex]')) return `\\(${f.slice(5, -6)}\\)`
    if (!f.startsWith('$$')) return f
    const sola = /(^|<(p|div|br|li|td)[^>]*>|<\/(p|div)>)(\s|&nbsp;)*$/i.test(h.slice(0, pos)) && /^(\s|&nbsp;)*($|<\/?(p|div|br|li|td)\b)/i.test(h.slice(pos + f.length))
    return sola ? `\\[${f.slice(2, -2)}\\]` : `\\(${f.slice(2, -2)}\\)`
  })
  // Los $ sueltos se buscan fuera de las fórmulas ya reconocidas.
  let salida = ''
  let fin = 0
  const simples = (t: string) => t.replace(SIMPLE, (todo, x: string) => (pareceFormula(x.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) ? `\\(${x}\\)` : todo))
  for (const m of r.matchAll(REGION)) {
    salida += simples(r.slice(fin, m.index)) + m[0]
    fin = m.index + m[0].length
  }
  return salida + simples(r.slice(fin))
}

/** Recorta un texto sin partir una fórmula por la mitad. */
export function recortar(t: string, max: number) {
  if (t.length <= max) return t
  for (const m of t.matchAll(REGION)) {
    if (m.index >= max) break
    if (m.index + m[0].length > max) return m.index + m[0].length <= max * 2 ? `${t.slice(0, m.index + m[0].length)}…` : `${t.slice(0, m.index)}…`
  }
  return `${t.slice(0, max)}…`
}

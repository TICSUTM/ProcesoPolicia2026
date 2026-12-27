import type { PreguntaBanco } from './tipos'
import { normalizarFormulas, protegerFormulas, tieneFormulas } from './mate'

const FORMULA = /\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]|(\\begin\{(\w+\*?)\}[\s\S]+?\\end\{\4\})/g

/** Busca preguntas con LaTeX mal escrito, para avisar antes de guardarlas. */
export async function formulasConError(preguntas: PreguntaBanco[]) {
  const textosDe = (p: PreguntaBanco) => {
    const d = p.datos
    return [p.enunciado, p.retro, ...(d.tipo === 'opcion' ? d.opciones.flatMap((o) => [o.html, o.retro]) : d.tipo === 'emparejar' ? d.pares.flatMap((x) => [x.html, x.respuesta]) : [])].filter(tieneFormulas)
  }
  const con = preguntas.map((p) => ({ nombre: p.nombre, textos: textosDe(p) })).filter((x) => x.textos.length)
  if (!con.length) return []
  const [{ default: katex }] = await Promise.all([import('katex'), import('katex/contrib/mhchem')])
  const caja = document.createElement('textarea')
  return con.flatMap(({ nombre, textos }) => {
    for (const t of textos)
      for (const m of normalizarFormulas(protegerFormulas(t)).matchAll(FORMULA)) {
        caja.innerHTML = m[1] ?? m[2] ?? m[3]
        try { katex.renderToString(caja.value, { displayMode: !m[1], strict: false }) } catch { return [{ nombre, formula: caja.value.slice(0, 120) }] }
      }
    return []
  })
}

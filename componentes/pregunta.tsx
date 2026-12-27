'use client'
import type { PreguntaVisible, Respuesta, Solucion } from '@/lib/tipos'
import { tieneFormulas } from '@/lib/mate'
import { Contenido, Texto } from './contenido'

export const letra = (i: number) => String.fromCharCode(65 + i)

/** Dibuja una pregunta. Con `solucion` queda bloqueada y muestra la corrección. */
export function Pregunta({ p, respuesta, cambiar, solucion, previa }: { p: PreguntaVisible; respuesta: Respuesta; cambiar?: (r: Respuesta) => void; solucion?: Solucion; previa?: boolean }) {
  const fija = !cambiar || Boolean(solucion)
  const marcadas = Array.isArray(respuesta) ? (respuesta as number[]) : [respuesta as number]
  const s = solucion
  // Una lista desplegable no puede dibujar fórmulas: se muestran aparte con una letra.
  const conLetras = p.lista?.some(tieneFormulas)
  return (
    <>
      <Contenido html={p.enunciado} className="enunciado" />
      {p.tipo === 'opcion' && (
        <fieldset className="alternativas">
          <legend className="oculto">{p.unica ? 'Elige una opción' : 'Elige una o más opciones'}</legend>
          {!p.unica && <p className="suave chico">Puedes marcar más de una.</p>}
          {p.opciones!.map((html, i) => {
            const llena = marcadas.includes(i)
            const buena = s?.correctas?.includes(i)
            return (
              <label key={i} className={`alternativa ${fija ? 'quieta' : ''} ${s && buena ? 'bien' : s && llena ? 'mal' : ''}`}>
                <input
                  className="oculto" type={p.unica ? 'radio' : 'checkbox'} name={`p${p.orden}`} checked={llena} disabled={fija}
                  onChange={() => cambiar?.(p.unica ? i : llena ? marcadas.filter((x) => x !== i) : [...marcadas.filter((x) => typeof x === 'number'), i])}
                />
                <span aria-hidden className={`burbuja ${p.unica ? '' : 'cuadro'} ${llena ? 'llena' : ''}`}>{letra(i)}</span>
                <div className="contenido">
                  <Contenido html={html} />
                  {s && (buena || llena) && <span className="chico"><strong>{buena ? 'Correcta' : 'Incorrecta'}</strong>{llena ? ', tu respuesta' : ''}</span>}
                  {s && llena && s.retros?.[i] && <Contenido html={s.retros[i]} className="chico" />}
                </div>
              </label>
            )
          })}
        </fieldset>
      )}
      {(p.tipo === 'corta' || p.tipo === 'numerica') && (
        <label className="campo" style={{ maxWidth: '26rem' }}>Tu respuesta
          <input
            value={(respuesta as string) ?? ''} disabled={fija} onChange={(e) => cambiar?.(e.target.value)} maxLength={500}
            inputMode={p.tipo === 'numerica' ? 'decimal' : 'text'} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
          />
        </label>
      )}
      {p.tipo === 'emparejar' && (
        <div>
          {conLetras && <ul className="claves">{p.lista!.map((x, k) => <li key={x}><span className="burbuja" aria-hidden>{letra(k)}</span><Texto>{x}</Texto></li>)}</ul>}
          {p.pares!.map((html, i) => {
            const v = (respuesta as string[] | null)?.[i] ?? ''
            return (
              <div className="pareja" key={i}>
                <Contenido html={html} />
                <div>
                  <select
                    aria-label={`Pareja ${i + 1}`} value={v} disabled={fija}
                    onChange={(e) => cambiar?.(p.pares!.map((_, k) => (k === i ? e.target.value : (respuesta as string[] | null)?.[k] ?? '')))}
                  >
                    <option value="">Elige…</option>
                    {p.lista!.map((x, k) => <option key={x} value={x}>{conLetras ? `Opción ${letra(k)}` : x}</option>)}
                  </select>
                  {s && <span className="chico">{v === s.pares![i] ? <strong>Correcta</strong> : <>Correcta: <strong><Texto>{s.pares![i]}</Texto></strong></>}</span>}
                </div>
              </div>
            )
          })}
        </div>
      )}
      {s && (!previa || s.texto || s.retro) && (
        <div className={`explica ${s.fraccion < 1 ? 'mal' : ''}`} role="status">
          {!previa && <strong>{respuesta === null ? 'Sin responder' : s.fraccion >= 1 ? 'Correcto' : s.fraccion > 0 ? `Parcialmente correcto (${Math.round(s.fraccion * 100)} %)` : 'Incorrecto'}</strong>}
          {s.texto && (previa || s.fraccion < 1) && <p>Respuesta correcta: <strong><Texto>{s.texto}</Texto></strong></p>}
          {s.retro && <Contenido html={s.retro} />}
        </div>
      )}
    </>
  )
}

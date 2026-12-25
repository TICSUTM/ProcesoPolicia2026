'use client'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { letra, Pregunta } from '@/componentes/pregunta'
import type { PreguntaVisible, Respuesta, Solucion } from '@/lib/tipos'

type Props = {
  id: number; nombre: string; preguntas: PreguntaVisible[]; respuestas: Respuesta[]; soluciones: (Solucion | null)[]
  restante: number | null; inmediata: boolean
}
const contestada = (r: Respuesta) => r !== null && (typeof r === 'number' || (typeof r === 'string' ? r.trim() !== '' : (r as unknown[]).some((x) => x !== '')))

export function Examen({ id, nombre, preguntas, respuestas: iniciales, soluciones: hechas, restante, inmediata }: Props) {
  const router = useRouter()
  const [actual, setActual] = useState(() => Math.max(0, iniciales.findIndex((r) => r === null)))
  const [respuestas, setRespuestas] = useState(iniciales)
  const [soluciones, setSoluciones] = useState(hechas)
  const [queda, setQueda] = useState(restante)
  const [estado, setEstado] = useState<'guardado' | 'guardando' | 'sin-red'>('guardado')
  const [error, setError] = useState('')
  const [hoja, setHoja] = useState(false)
  const [cerrando, setCerrando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const pendientes = useRef(new Map<number, Respuesta>())
  const vuelo = useRef<Promise<boolean> | null>(null)
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined)
  const tarjeta = useRef<HTMLDivElement>(null)

  const pedir = useCallback(async (cuerpo: object) => {
    const r = await fetch(`/api/intento/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })
    const j = await r.json()
    if (j.terminado) { router.refresh(); return j }
    if (r.status === 401) location.href = '/ingresar'
    if (r.status >= 500) throw new Error('servidor')
    return j as { error?: string; solucion?: Solucion; terminado?: boolean }
  }, [id, router])

  /** Copia en esta pestaña de lo que falta confirmar, para no perderlo de vista si se recarga la página. */
  const respaldar = useCallback(() => {
    try {
      if (pendientes.current.size) sessionStorage.setItem(`intento-${id}`, JSON.stringify([...pendientes.current]))
      else sessionStorage.removeItem(`intento-${id}`)
    } catch {}
  }, [id])

  /** Envía las respuestas pendientes de una en una; si no hay red, reintenta cada 4 segundos. */
  const vaciar = useCallback((): Promise<boolean> => {
    if (vuelo.current) return vuelo.current.then((ok) => (ok && pendientes.current.size ? vaciar() : ok))
    if (!pendientes.current.size) return Promise.resolve(true)
    clearTimeout(espera.current)
    setEstado('guardando')
    vuelo.current = (async () => {
      try {
        while (pendientes.current.size) {
          const [orden, respuesta] = pendientes.current.entries().next().value!
          await pedir({ accion: 'guardar', orden, respuesta })
          if (pendientes.current.get(orden) === respuesta) pendientes.current.delete(orden)
          respaldar()
        }
        setEstado('guardado')
        return true
      } catch {
        setEstado('sin-red')
        espera.current = setTimeout(vaciar, 4000)
        return false
      } finally { vuelo.current = null }
    })()
    return vuelo.current
  }, [pedir, respaldar])

  useEffect(() => {
    try {
      const previas = JSON.parse(sessionStorage.getItem(`intento-${id}`) ?? '[]') as [number, Respuesta][]
      const utiles = new Map(previas.filter(([o]) => { const i = preguntas.findIndex((p) => p.orden === o); return i >= 0 && !hechas[i] }))
      if (!utiles.size) return
      for (const [o, x] of utiles) if (!pendientes.current.has(o)) pendientes.current.set(o, x)
      setRespuestas((v) => v.map((x, i) => (utiles.has(preguntas[i].orden) ? utiles.get(preguntas[i].orden)! : x)))
      vaciar()
    } catch {}
    // Solo al abrir la página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const terminar = useCallback(async () => {
    setEnviando(true)
    setError('')
    const ok = await vaciar()
    try {
      if (!ok) throw new Error()
      await pedir({ accion: 'terminar' })
    } catch {
      setEnviando(false)
      setError('No hay conexión. Tus respuestas siguen aquí: no cierres la página y vuelve a tocar «Terminar».')
    }
  }, [pedir, vaciar])

  const terminarRef = useRef(terminar)
  terminarRef.current = terminar
  useEffect(() => {
    if (restante === null) return
    const fin = performance.now() + restante
    let pedido = -Infinity
    const t = setInterval(() => {
      const q = Math.max(0, fin - performance.now())
      setQueda(q)
      if (q === 0 && performance.now() - pedido > 5000) { pedido = performance.now(); terminarRef.current() }
    }, 250)
    return () => clearInterval(t)
  }, [restante])

  useEffect(() => {
    const avisar = (e: BeforeUnloadEvent) => { if (pendientes.current.size) e.preventDefault() }
    // En el celular la página puede cerrarse sin aviso: al ocultarse, se envía lo que falte.
    const ocultar = () => {
      if (document.visibilityState === 'hidden')
        for (const [orden, respuesta] of pendientes.current)
          fetch(`/api/intento/${id}`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accion: 'guardar', orden, respuesta }) }).catch(() => {})
    }
    addEventListener('beforeunload', avisar)
    document.addEventListener('visibilitychange', ocultar)
    return () => { removeEventListener('beforeunload', avisar); document.removeEventListener('visibilitychange', ocultar); clearTimeout(espera.current) }
  }, [id])

  const cambiar = (r: Respuesta) => {
    const p = preguntas[actual]
    setRespuestas((v) => v.map((x, i) => (i === actual ? r : x)))
    pendientes.current.set(p.orden, r)
    respaldar()
    setEstado('guardando')
    clearTimeout(espera.current)
    espera.current = setTimeout(vaciar, typeof r === 'string' ? 600 : 50)
  }
  const ir = (i: number) => {
    setActual(i); setHoja(false); setCerrando(false); setError('')
    requestAnimationFrame(() => { scrollTo({ top: 0 }); tarjeta.current?.focus({ preventScroll: true }) })
  }
  const comprobar = async () => {
    setError('')
    const i = actual
    try {
      pendientes.current.delete(preguntas[i].orden)
      respaldar()
      await vuelo.current
      const j = await pedir({ accion: 'comprobar', orden: preguntas[i].orden, respuesta: respuestas[i] })
      if (j.solucion) { setSoluciones((v) => v.map((x, k) => (k === i ? j.solucion! : x))); if (!pendientes.current.size) setEstado('guardado') }
      else if (j.error) setError(j.error)
    } catch {
      pendientes.current.set(preguntas[i].orden, respuestas[i])
      vaciar()
      setError('No hay conexión. Vuelve a intentarlo en un momento.')
    }
  }

  const p = preguntas[actual]
  const faltan = respuestas.filter((r) => !contestada(r)).length
  const seg = queda === null ? 0 : Math.ceil(queda / 1000)
  const dos = (n: number) => String(n).padStart(2, '0')
  const acabado = queda === 0
  return (
    <>
      <header className="cabecera">
        <div>
          <strong>{nombre}</strong>
          <div className="fila" style={{ flexWrap: 'nowrap' }}>
            <span className="chico suave" role="status">{{ guardado: '', guardando: 'Guardando…', 'sin-red': 'Sin conexión' }[estado]}</span>
            {queda !== null && <span role="timer" className={`reloj ${queda < 60_000 ? 'poco' : ''}`}>{seg >= 3600 && `${Math.floor(seg / 3600)}:`}{dos(Math.floor(seg / 60) % 60)}:{dos(seg % 60)}</span>}
          </div>
        </div>
      </header>
      <main>
        <div className="examen">
          <div className="hoja pregunta" ref={tarjeta} tabIndex={-1} style={{ outline: 'none' }}>
            <div className="fila" style={{ justifyContent: 'space-between' }}>
              <h1 style={{ fontSize: '1.1rem' }}>Pregunta {actual + 1} de {preguntas.length}</h1>
              <button type="button" className="boton ver-hoja" aria-expanded={hoja} onClick={() => setHoja(!hoja)}>Hoja de respuestas</button>
            </div>
            <Pregunta key={p.orden} p={p} respuesta={respuestas[actual]} cambiar={enviando || acabado ? undefined : cambiar} solucion={soluciones[actual] ?? undefined} />
            {error && <p className="aviso mal" role="alert">{error}</p>}
            {inmediata && !soluciones[actual] && <div><button type="button" className="boton" disabled={!contestada(respuestas[actual]) || enviando || acabado} onClick={comprobar}>Comprobar</button></div>}
            <div className="pasos">
              <button type="button" className="boton" disabled={!actual} onClick={() => ir(actual - 1)}>Anterior</button>
              {actual < preguntas.length - 1
                ? <button type="button" className="boton lleno" onClick={() => ir(actual + 1)}>Siguiente</button>
                : <button type="button" className="boton lleno" onClick={() => setCerrando(true)}>Terminar</button>}
            </div>
            {cerrando && (
              <div className="aviso pila">
                <p>{faltan ? `Te ${faltan === 1 ? 'falta 1 pregunta' : `faltan ${faltan} preguntas`} por responder. ` : 'Respondiste todas las preguntas. '}Después de terminar no podrás cambiar tus respuestas.</p>
                <div className="fila">
                  <button type="button" className="boton lleno" disabled={enviando} onClick={terminar}>{enviando ? 'Calificando…' : 'Terminar y calificar'}</button>
                  <button type="button" className="enlace" onClick={() => setCerrando(false)}>Seguir respondiendo</button>
                </div>
              </div>
            )}
          </div>
          <aside className={`hoja respuestas ${hoja ? 'abierta' : ''}`} aria-label="Hoja de respuestas">
            <h2 style={{ fontSize: '1rem' }}>{preguntas.length - faltan} de {preguntas.length} respondidas</h2>
            <ol className="renglones">
              {preguntas.map((q, i) => {
                const r = respuestas[i]
                const lleno = (k: number) => r === k || (Array.isArray(r) && (r as unknown[]).includes(k))
                return (
                  <li key={q.orden}>
                    <button type="button" aria-current={i === actual || undefined} onClick={() => ir(i)} aria-label={`Pregunta ${i + 1}, ${contestada(r) ? 'respondida' : 'sin responder'}`}>
                      <span className="n">{i + 1}</span>
                      {q.opciones && q.opciones.length <= 7
                        ? q.opciones.map((_, k) => <span key={k} className={`mini ${lleno(k) ? 'llena' : ''}`}>{letra(k)}</span>)
                        : <span className={`mini larga ${contestada(r) ? 'llena' : ''}`} />}
                    </button>
                  </li>
                )
              })}
            </ol>
            <button type="button" className="boton" onClick={() => { setHoja(false); setCerrando(true) }}>Terminar</button>
          </aside>
        </div>
      </main>
    </>
  )
}

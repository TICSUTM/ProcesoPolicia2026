'use client'
import { useEffect, useRef, useState, useTransition } from 'react'
import { crearAlumno, type ErrorAlumno } from '../acciones'

type Curso = { id: number; nombre: string; simuladores: { id: number; nombre: string }[] }
type Creado = { nombre: string; usuario: string; clave: string }

const palabra = (s: string) => (s.trim().split(/\s+/)[0] ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')

/** nombre.apellido, con un número al final si ya está ocupado. */
function sugerir(nombres: string, apellidos: string, ocupados: string[]) {
  const base = [palabra(nombres), palabra(apellidos)].filter(Boolean).join('.')
  if (!base) return ''
  let u = base
  for (let k = 2; ocupados.includes(u); k++) u = `${base}${k}`
  return u
}
/** Clave legible, sin caracteres que se confundan (0/o, 1/l/i). */
function nuevaClave() {
  const letras = 'abcdefghjkmnpqrstuvwxyz23456789'
  const azar: string[] = []
  while (azar.length < 8) {
    const [n] = crypto.getRandomValues(new Uint8Array(1))
    if (n < 248) azar.push(letras[n % 31])
  }
  return `${azar.slice(0, 4).join('')}-${azar.slice(4).join('')}`
}

export function CrearAlumno({ cursos, ocupados }: { cursos: Curso[]; ocupados: string[] }) {
  const [nombres, setNombres] = useState('')
  const [apellidos, setApellidos] = useState('')
  const [propio, setPropio] = useState<string | null>(null)
  const [clave, setClave] = useState('')
  const [enCursos, setEnCursos] = useState<number[]>(cursos.length === 1 ? [cursos[0].id] : [])
  const [enSims, setEnSims] = useState<number[]>([])
  const [error, setError] = useState<ErrorAlumno | null>(null)
  const [falla, setFalla] = useState(false)
  const [creados, setCreados] = useState<Creado[]>([])
  const [copiado, setCopiado] = useState('')
  const [creando, empezar] = useTransition()
  const primero = useRef<HTMLInputElement>(null)
  const formulario = useRef<HTMLFormElement>(null)
  useEffect(() => setClave(nuevaClave()), [])

  const usuario = propio ?? sugerir(nombres, apellidos, [...ocupados, ...creados.map((c) => c.usuario)])
  const alternar = (l: number[], x: number) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x])

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    setError(null); setFalla(false)
    empezar(async () => {
      try {
        const r = await crearAlumno({ nombres, apellidos, usuario, clave, cursos: enCursos, simuladores: enSims })
        if (r) {
          setError(r)
          formulario.current?.querySelector<HTMLInputElement>(`[name=${r.campo}]`)?.focus()
          return
        }
        setCreados((v) => [{ nombre: `${nombres.trim()} ${apellidos.trim()}`, usuario: usuario.trim().toLowerCase(), clave }, ...v])
        // Los accesos marcados se conservan para el siguiente alumno.
        setNombres(''); setApellidos(''); setPropio(null); setClave(nuevaClave()); setCopiado('')
        primero.current?.focus()
      } catch { setFalla(true) }
    })
  }
  const copiar = (c: Creado) =>
    navigator.clipboard.writeText(`Hola, ${c.nombre}. Estos son tus datos para practicar en los simuladores:\n\nPágina: ${location.origin}\nUsuario: ${c.usuario}\nContraseña: ${c.clave}`)
      .then(() => setCopiado(c.usuario))
  const mal = (campo: ErrorAlumno['campo']) => error?.campo === campo && <span className="chico" role="alert" id={`error-${campo}`} style={{ color: 'var(--rojo)' }}>{error.mensaje}</span>
  const aria = (campo: ErrorAlumno['campo']) => ({ 'aria-invalid': error?.campo === campo || undefined, 'aria-describedby': error?.campo === campo ? `error-${campo}` : undefined })

  return (
    <>
      <form ref={formulario} onSubmit={enviar} onChange={() => setError(null)} className="hoja aire pila" style={{ gap: '1.6rem' }} autoComplete="off">
        <h2>Crear alumno</h2>
        <div className="rejilla">
          <div className="campo"><label htmlFor="a-nombres">Nombres</label>
            <input ref={primero} id="a-nombres" name="nombres" value={nombres} onChange={(e) => setNombres(e.target.value)} required maxLength={100} {...aria('nombres')} />{mal('nombres')}</div>
          <div className="campo"><label htmlFor="a-apellidos">Apellidos</label>
            <input id="a-apellidos" name="apellidos" value={apellidos} onChange={(e) => setApellidos(e.target.value)} required maxLength={100} {...aria('apellidos')} />{mal('apellidos')}</div>
        </div>
        <fieldset>
          <legend>Credenciales de acceso</legend>
          <div className="rejilla">
            <div className="campo"><label htmlFor="a-usuario">Usuario</label>
              <input id="a-usuario" name="usuario" value={usuario} onChange={(e) => setPropio(e.target.value)} required maxLength={60} autoCapitalize="none" spellCheck={false} {...aria('usuario')} />
              {mal('usuario') || <small>{propio === null ? 'Se arma con el nombre; puedes cambiarlo.' : <button type="button" className="enlace" style={{ padding: 0 }} onClick={() => setPropio(null)}>Volver al sugerido</button>}</small>}</div>
            <div className="campo"><label htmlFor="a-clave">Contraseña</label>
              <div className="fila" style={{ flexWrap: 'nowrap' }}>
                <input id="a-clave" name="clave" value={clave} onChange={(e) => setClave(e.target.value)} required maxLength={200} autoCapitalize="none" spellCheck={false} {...aria('clave')} />
                <button type="button" className="boton" onClick={() => setClave(nuevaClave())}>Generar<span className="oculto"> otra contraseña</span></button>
              </div>
              {mal('clave') || <small>Puedes escribir otra de al menos 6 caracteres.</small>}</div>
          </div>
        </fieldset>
        <fieldset>
          <legend>Qué puede ver</legend>
          {cursos.map((c) => (
            <div key={c.id}>
              <label className="opcion"><input type="checkbox" checked={enCursos.includes(c.id)} onChange={() => setEnCursos(alternar(enCursos, c.id))} /><span><strong>{c.nombre}</strong>, curso completo</span></label>
              {!enCursos.includes(c.id) && c.simuladores.length > 0 && (
                <div style={{ paddingLeft: '1.75rem' }}>
                  {c.simuladores.map((s) => <label className="opcion" key={s.id}><input type="checkbox" checked={enSims.includes(s.id)} onChange={() => setEnSims(alternar(enSims, s.id))} />Solo {s.nombre}</label>)}
                </div>
              )}
            </div>
          ))}
          {!cursos.length && <p className="suave">Aún no hay cursos.</p>}
        </fieldset>
        {falla && <p className="aviso mal" role="alert">No se pudo crear. Revisa tu conexión y vuelve a intentarlo; lo que escribiste sigue aquí.</p>}
        <div><button className="boton lleno" disabled={creando}>{creando ? 'Creando…' : 'Crear alumno'}</button></div>
      </form>
      {creados.length > 0 && (
        <section className="seccion" aria-live="polite">
          <h2>Credenciales para entregar</h2>
          <p className="aviso">Cópialas antes de salir de esta página. Las contraseñas se guardan cifradas y después no se pueden ver, solo cambiar.</p>
          <ul className="lista hoja">
            {creados.map((c) => (
              <li key={c.usuario}>
                <div className="cuerpo"><h3>{c.nombre}</h3><p>Usuario: <strong>{c.usuario}</strong></p><p>Contraseña: <strong>{c.clave}</strong></p></div>
                <button type="button" className="boton" onClick={() => copiar(c)}>{copiado === c.usuario ? 'Copiado' : 'Copiar mensaje'}<span className="oculto"> para {c.nombre}</span></button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

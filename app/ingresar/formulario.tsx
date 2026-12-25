'use client'
import { useActionState, useState } from 'react'
import { accionIngresar } from './acciones'

export function Formulario() {
  const [error, accion, enviando] = useActionState(accionIngresar, null)
  const [usuario, setUsuario] = useState('')
  const [ver, setVer] = useState(false)
  return (
    <form action={accion} className="pila">
      <label className="campo">Usuario
        <input name="usuario" value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} required />
      </label>
      <label className="campo">Contraseña
        <input name="clave" type={ver ? 'text' : 'password'} autoComplete="current-password" autoCapitalize="none" required />
      </label>
      <label className="opcion"><input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} />Mostrar contraseña</label>
      {error && <p className="aviso mal" role="alert">{error}</p>}
      <button className="boton lleno" disabled={enviando}>{enviando ? 'Ingresando…' : 'Ingresar'}</button>
    </form>
  )
}

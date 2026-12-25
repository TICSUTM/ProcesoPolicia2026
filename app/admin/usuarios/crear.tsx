'use client'
import { useActionState, useState } from 'react'
import { crearAlumnos } from '../acciones'

export function CrearAlumnos({ cursos }: { cursos: { id: number; nombre: string }[] }) {
  const [r, accion, enviando] = useActionState(crearAlumnos, null)
  const [copiado, setCopiado] = useState(false)
  const texto = r?.creados.map((c) => `${c.nombre}\nUsuario: ${c.usuario}\nContraseña: ${c.clave}`).join('\n\n') ?? ''
  return (
    <section className="hoja aire pila">
      <h2>Crear alumnos</h2>
      <form action={accion} className="pila">
        <label className="campo">Nombres, uno por línea
          <textarea name="lista" required />
          <small>El usuario y la contraseña se generan solos. Si quieres elegirlos, escribe: nombre, usuario, contraseña</small>
        </label>
        <div><strong>Darles acceso a</strong>{cursos.map((c, i) => <label className="opcion" key={c.id}><input type="checkbox" name="curso" value={c.id} defaultChecked={cursos.length === 1 && i === 0} />{c.nombre}</label>)}</div>
        <div><button className="boton lleno" disabled={enviando}>{enviando ? 'Creando…' : 'Crear alumnos'}</button></div>
      </form>
      {r?.errores.map((e) => <p className="aviso mal" role="alert" key={e}>{e}</p>)}
      {!!r?.creados.length && (
        <div className="aviso bien pila" role="status">
          <p><strong>Copia estas contraseñas ahora.</strong> Se guardan cifradas y no se pueden volver a ver; si alguien la pierde, le pones una nueva.</p>
          <div className="tabla"><table className="datos"><thead><tr><th>Nombre</th><th>Usuario</th><th>Contraseña</th></tr></thead>
            <tbody>{r.creados.map((c) => <tr key={c.usuario}><td>{c.nombre}</td><td>{c.usuario}</td><td>{c.clave}</td></tr>)}</tbody></table></div>
          <div><button type="button" className="boton" onClick={() => navigator.clipboard.writeText(texto).then(() => setCopiado(true))}>{copiado ? 'Copiado' : 'Copiar todo'}</button></div>
        </div>
      )}
    </section>
  )
}

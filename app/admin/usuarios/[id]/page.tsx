import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Confirmar } from '@/componentes/botones'
import { FormAccion } from '@/componentes/formaccion'
import { exigirAdmin } from '@/lib/auth'
import { sql } from '@/lib/db'
import { cambiarClave, eliminarAlumno, guardarAlumno } from '../../acciones'

export default async function Usuario({ params }: { params: Promise<{ id: string }> }) {
  const yo = await exigirAdmin()
  const id = Number((await params).id)
  const [u] = Number.isInteger(id) ? await sql`select * from usuarios where id = ${id}` : []
  if (!u) notFound()
  const cursos = await sql`select c.id, c.nombre, exists (select 1 from acceso_cursos a where a.curso_id = c.id and a.usuario_id = ${id}) as si from cursos c order by c.id`
  const sims = await sql`select s.id, s.curso_id, s.nombre, s.publicado, exists (select 1 from acceso_simuladores a where a.simulador_id = s.id and a.usuario_id = ${id}) as si from simuladores s order by s.id`
  return (
    <>
      <div className="titulo"><div><Link className="volver" href="/admin/usuarios">Alumnos</Link><h1>{u.nombre}</h1></div></div>
      <div className="hoja aire">
        <FormAccion accion={guardarAlumno.bind(null, id)} boton="Guardar cambios">
          <div className="rejilla">
            <label className="campo">Nombre<input name="nombre" defaultValue={u.nombre} required /></label>
            <label className="campo">Usuario<input name="usuario" defaultValue={u.usuario} required autoCapitalize="none" /></label>
          </div>
          {id !== yo.id && <label className="opcion"><input type="checkbox" name="activo" defaultChecked={u.activo} />Puede ingresar</label>}
          {u.rol !== 'admin' && (
            <div className="pila">
              <h2>Qué puede ver</h2>
              {cursos.map((c) => (
                <div key={c.id}>
                  <label className="opcion"><input type="checkbox" name="curso" value={c.id} defaultChecked={c.si} /><strong>{c.nombre}, curso completo</strong></label>
                  <div style={{ paddingLeft: '1.75rem' }}>
                    {sims.filter((s) => s.curso_id === c.id).map((s) => <label className="opcion" key={s.id}><input type="checkbox" name="simulador" value={s.id} defaultChecked={s.si} /><span>Solo {s.nombre}{!s.publicado && <span className="suave"> (borrador)</span>}</span></label>)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </FormAccion>
      </div>
      <div className="hoja aire">
        <FormAccion accion={cambiarClave.bind(null, id)} boton="Cambiar contraseña">
          <label className="campo">Nueva contraseña<input name="clave" autoComplete="off" autoCapitalize="none" /><small>Déjala vacía para generar una.</small></label>
        </FormAccion>
      </div>
      {id !== yo.id && <div><Confirmar className="boton rojo" accion={eliminarAlumno.bind(null, id)} texto="Eliminar alumno" pregunta="Se borrarán también sus notas. No se puede deshacer." /></div>}
    </>
  )
}

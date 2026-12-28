import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Confirmar, Enviar } from '@/componentes/botones'
import { sql } from '@/lib/db'
import { fecha } from '@/lib/fechas'
import { exigirAdmin } from '@/lib/auth'
import { listaAlumnos } from '@/lib/formulario'
import { simuladoresDe } from '@/lib/intentos'
import { duplicarSimulador, eliminarCurso, eliminarSimulador, publicarSimulador, renombrarCurso } from '../../acciones'
import { AlumnosCurso } from '../../modales'

export default async function Curso({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirAdmin()
  const id = Number((await params).id)
  const [c] = Number.isInteger(id) ? await sql`select * from cursos where id = ${id}` : []
  if (!c) notFound()
  const [{ hay }] = await sql`select exists (select 1 from preguntas) as hay`
  const sims = (await simuladoresDe(u)).filter((s) => s.curso_id === id)
  const alumnos = await listaAlumnos()
  const inscritos = (await sql`select a.usuario_id from acceso_cursos a join usuarios u on u.id = a.usuario_id where a.curso_id = ${id} and u.rol = 'estudiante'`).map((a) => a.usuario_id as number)
  return (
    <>
      <div className="titulo"><div><Link className="volver" href="/admin">Cursos</Link><h1>{c.nombre}</h1><p className="suave">{inscritos.length} {inscritos.length === 1 ? 'alumno' : 'alumnos'}</p></div><AlumnosCurso curso={id} nombre={c.nombre} alumnos={alumnos} inscritos={inscritos} /></div>
      <section className="seccion">
        <header><h2>Simuladores</h2>{hay && <div className="fila"><Link className="boton" href={`/admin/cursos/${id}/varios`}>Crear varios</Link><Link className="boton lleno" href={`/admin/cursos/${id}/simulador`}>Crear simulador</Link></div>}</header>
        <ul className="lista hoja">
          {sims.map((s) => (
            <li key={s.id}>
              <div className="cuerpo">
                <div className="fila"><h3>{s.nombre}</h3><span className={`estado ${s.publicado ? '' : 'gris'}`}>{s.publicado ? 'Publicado' : 'Borrador'}</span></div>
                <p className="suave">{s.preguntas} preguntas, {s.minutos ? `${s.minutos} minutos` : 'sin límite de tiempo'}{s.cierra && `, cierra el ${fecha(s.cierra)}`}</p>
              </div>
              <div className="fila">
                <Link className="boton" href={`/admin/simuladores/${s.id}`}>Editar</Link>
                <Link className="boton" href={`/admin/simuladores/${s.id}/resultados`}>Resultados</Link>
                <form action={publicarSimulador.bind(null, s.id, !s.publicado)}><Enviar className="enlace">{s.publicado ? 'Ocultar' : 'Publicar'}</Enviar></form>
                <Link className="enlace" href={`/simulador/${s.id}`}>Probar</Link>
                <form action={duplicarSimulador.bind(null, s.id)}><Enviar className="enlace">Duplicar</Enviar></form>
                <Confirmar accion={eliminarSimulador.bind(null, s.id)} texto="Eliminar" pregunta="Se borrará con las notas de sus intentos." />
              </div>
            </li>
          ))}
          {!sims.length && <li className="vacio">{hay ? 'Este curso aún no tiene simuladores. Crea el primero con tus bancos de preguntas.' : <>Primero <Link href="/admin/bancos/subir">sube un XML con preguntas</Link>; después podrás crear simuladores.</>}</li>}
        </ul>
      </section>
      <details>
        <summary>Cambiar nombre o eliminar el curso</summary>
        <div className="hoja aire pila">
          <form action={renombrarCurso.bind(null, id)} className="fila" style={{ alignItems: 'end' }}>
            <label className="campo" style={{ flex: '1 1 14rem' }}>Nombre del curso<input name="nombre" defaultValue={c.nombre} required /></label><Enviar className="boton">Guardar nombre</Enviar>
          </form>
          <div><Confirmar className="boton rojo" accion={eliminarCurso.bind(null, id)} texto="Eliminar curso" pregunta="Se borrarán sus simuladores y las notas. Los bancos de preguntas se conservan. No se puede deshacer." /></div>
        </div>
      </details>
    </>
  )
}

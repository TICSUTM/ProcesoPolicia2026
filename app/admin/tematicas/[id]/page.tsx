import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Confirmar } from '@/componentes/botones'
import { FormAccion } from '@/componentes/formaccion'
import { Pregunta } from '@/componentes/pregunta'
import { exigirAdmin } from '@/lib/auth'
import { crearCopia, solucion, visible } from '@/lib/calificar'
import { sql } from '@/lib/db'
import type { Datos } from '@/lib/tipos'
import { eliminarPregunta, eliminarTematica, renombrarTematica } from '../../acciones'

const POR_PAGINA = 25
type Fila = { id: number; nombre: string; enunciado: string; retro: string; datos: Datos }

export default async function Tematica({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pagina?: string }> }) {
  await exigirAdmin()
  const id = Number((await params).id)
  const [t] = Number.isInteger(id) ? await sql`select t.*, c.nombre as curso, (select count(*)::int from preguntas where tematica_id = t.id) as n from tematicas t join cursos c on c.id = t.curso_id where t.id = ${id}` : []
  if (!t) notFound()
  const paginas = Math.max(1, Math.ceil(t.n / POR_PAGINA))
  const pag = Math.min(paginas, Math.max(1, Math.floor(Number((await searchParams).pagina)) || 1))
  const filas = await sql<Fila[]>`select id, nombre, enunciado, retro, datos from preguntas where tematica_id = ${id} order by id limit ${POR_PAGINA} offset ${(pag - 1) * POR_PAGINA}`
  return (
    <>
      <div className="titulo"><div><Link className="volver" href={`/admin/cursos/${t.curso_id}`}>{t.curso}</Link><h1>{t.nombre}</h1><p className="suave">{t.n} preguntas</p></div></div>
      <details>
        <summary>Cambiar nombre o eliminar la temática</summary>
        <div className="hoja aire pila">
          <FormAccion accion={renombrarTematica.bind(null, id)} boton="Guardar nombre"><label className="campo">Nombre<input name="nombre" defaultValue={t.nombre} required /></label></FormAccion>
          <div><Confirmar className="boton rojo" accion={eliminarTematica.bind(null, id, t.curso_id)} texto="Eliminar temática" pregunta={`Se borrarán sus ${t.n} preguntas. Las notas anteriores se conservan.`} /></div>
        </div>
      </details>
      {filas.map((f, k) => {
        const c = crearCopia(f, false)
        return (
          <article className="hoja pregunta" key={f.id}>
            <div className="fila" style={{ justifyContent: 'space-between' }}>
              <h2 style={{ fontSize: '1rem' }}>{(pag - 1) * POR_PAGINA + k + 1}. <span className="suave" style={{ fontWeight: 400 }}>{f.nombre}</span></h2>
              <Confirmar accion={eliminarPregunta.bind(null, f.id)} texto="Eliminar" pregunta="¿Quitar esta pregunta del banco?" />
            </div>
            <Pregunta p={visible(f.id, c)} respuesta={null} solucion={{ ...solucion(c, null), fraccion: 1 }} previa />
          </article>
        )
      })}
      {paginas > 1 && (
        <nav className="pasos" aria-label="Páginas">
          {pag > 1 ? <Link className="boton" href={`?pagina=${pag - 1}`}>Anterior</Link> : <span />}
          <span>Página {pag} de {paginas}</span>
          {pag < paginas ? <Link className="boton" href={`?pagina=${pag + 1}`}>Siguiente</Link> : <span />}
        </nav>
      )}
    </>
  )
}

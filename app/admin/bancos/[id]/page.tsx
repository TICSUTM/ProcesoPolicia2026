import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Confirmar } from '@/componentes/botones'
import { FormAccion } from '@/componentes/formaccion'
import { Pregunta } from '@/componentes/pregunta'
import { exigirAdmin } from '@/lib/auth'
import { crearCopia, solucion, visible } from '@/lib/calificar'
import { sql } from '@/lib/db'
import type { Datos } from '@/lib/tipos'
import { eliminarPregunta, eliminarBanco, renombrarBanco, vaciarBancos } from '../../acciones'

const POR_PAGINA = 25
type Fila = { id: number; nombre: string; enunciado: string; retro: string; datos: Datos }

export default async function PaginaBanco({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pagina?: string }> }) {
  await exigirAdmin()
  const id = Number((await params).id)
  const [t] = Number.isInteger(id) ? await sql`select t.id, t.nombre, (select nombre from secciones where id = t.seccion_id) as seccion, (select count(*)::int from preguntas where tematica_id = t.id) as n from tematicas t where t.id = ${id}` : []
  if (!t) notFound()
  const paginas = Math.max(1, Math.ceil(t.n / POR_PAGINA))
  const pag = Math.min(paginas, Math.max(1, Math.floor(Number((await searchParams).pagina)) || 1))
  const filas = await sql<Fila[]>`select id, nombre, enunciado, retro, datos from preguntas where tematica_id = ${id} order by id limit ${POR_PAGINA} offset ${(pag - 1) * POR_PAGINA}`
  return (
    <>
      <div className="titulo"><div><Link className="volver" href="/admin/bancos">Bancos de preguntas</Link><h1>{t.nombre}</h1><p className="suave">{t.n} {t.n === 1 ? 'pregunta' : 'preguntas'}{t.seccion && `, en la sección ${t.seccion}`}</p></div>
        <div className="fila">
          <Link className="boton lleno" href={`/admin/bancos/subir?banco=${id}`}>Agregar preguntas</Link>
          {t.n > 0 && <Confirmar className="boton rojo" accion={vaciarBancos.bind(null, [id])} texto="Vaciar banco" pregunta={`¿Borrar sus ${t.n} preguntas y dejar el banco vacío?`} />}
        </div>
      </div>
      {!t.n && <p className="hoja vacio">Este banco está vacío. Agrega preguntas desde un XML para volver a usarlo.</p>}
      <details>
        <summary>Cambiar nombre o eliminar el banco</summary>
        <div className="hoja aire pila">
          <FormAccion accion={renombrarBanco.bind(null, id)} boton="Guardar nombre"><label className="campo">Nombre<input name="nombre" defaultValue={t.nombre} required /></label></FormAccion>
          <div><Confirmar className="boton rojo" accion={eliminarBanco.bind(null, id)} texto="Eliminar banco" pregunta={`Se borrarán sus ${t.n} preguntas. Los simuladores que lo usan se quedan sin ellas. Las notas anteriores se conservan.`} /></div>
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

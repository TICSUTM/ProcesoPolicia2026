'use client'
import Link from 'next/link'
import { useState } from 'react'
import { Pregunta } from '@/componentes/pregunta'
import { crearCopia, solucion, visible } from '@/lib/calificar'
import { limpiarHtml } from '@/lib/html'
import { leerMoodle, type Lectura } from '@/lib/moodle'
import { formulasConError } from '@/lib/revisarmate'
import type { PreguntaBanco } from '@/lib/tipos'
import { ElegirSeccion, resolverSeccion, type Seccion } from '../secciones'

type Fila = { tematica: string; incluir: boolean; preguntas: PreguntaBanco[] }
const LOTE = 1_500_000

export function Importador({ temas: todos, secciones, seccionInicial, banco }: { temas: { nombre: string; seccion: number | null }[]; secciones: Seccion[]; seccionInicial: string; banco?: { id: number; nombre: string } }) {
  const [destino, setDestino] = useState(seccionInicial)
  const [nueva, setNueva] = useState('')
  const temas = todos.filter((t) => String(t.seccion ?? 'ninguna') === destino).map((t) => t.nombre)
  const [lectura, setLectura] = useState<Lectura | null>(null)
  const [filas, setFilas] = useState<Fila[]>([])
  const [error, setError] = useState('')
  const [malas, setMalas] = useState<{ nombre: string; formula: string }[]>([])
  const [avance, setAvance] = useState<{ hecho: number; total: number } | null>(null)
  const [fin, setFin] = useState<{ nuevas: number; repetidas: number } | null>(null)

  async function elegir(lista: FileList | null) {
    setError(''); setFin(null); setLectura(null)
    if (!lista?.length) return
    try {
      const total: Lectura = { grupos: [], archivos: [], omitidas: [], avisos: [] }
      const nuevas: Fila[] = []
      for (const f of lista) {
        let l: Lectura
        try { l = await leerMoodle(await f.text()) } catch (e) { throw new Error(`${f.name}: ${(e as Error).message}`) }
        // Las fichas se numeran por archivo; aquí se corren para que no choquen entre varios XML.
        const base = total.archivos.length
        const mover = (s: string) => s.replace(/@@ARCHIVO:(\d+)@@/g, (_, n) => `@@ARCHIVO:${Number(n) + base}@@`)
        total.archivos.push(...l.archivos.map((a) => ({ ...a, ficha: mover(a.ficha) })))
        total.omitidas.push(...l.omitidas)
        total.avisos.push(...l.avisos)
        for (const g of l.grupos)
          nuevas.push({ tematica: g.categoria || f.name.replace(/\.xml$/i, ''), incluir: true, preguntas: JSON.parse(mover(JSON.stringify(g.preguntas))) })
      }
      setMalas(await formulasConError(nuevas.flatMap((f) => f.preguntas)).catch(() => []))
      setLectura(total); setFilas(nuevas)
      if (!nuevas.length) setError('No se encontró ninguna pregunta que se pueda usar.')
    } catch (e) { setError((e as Error).message) }
  }

  const enviar = async (url: string, init: RequestInit) => {
    const r = await fetch(url, { method: 'POST', ...init })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(j.error ?? 'El servidor no respondió.')
    return j
  }

  async function guardar() {
    const usar = filas.filter((f) => f.incluir)
    if (usar.some((f) => !f.tematica.trim())) return setError('Ponle nombre a todos los bancos que vas a guardar.')
    setError('')
    let seccion: number | null = null
    if (!banco) {
      const r = await resolverSeccion(destino, nueva).catch(() => ({ error: 'No hay conexión. Vuelve a intentarlo.' }))
      if ('error' in r) return setError(r.error)
      seccion = r.id
      setDestino(String(r.id ?? 'ninguna'))
    }
    const crudo = JSON.stringify(usar)
    const archivos = lectura!.archivos.filter((a) => crudo.includes(a.ficha))
    const total = archivos.length + usar.reduce((s, f) => s + f.preguntas.length, 0)
    let hecho = 0
    setAvance({ hecho, total })
    try {
      const urls = new Map<string, string>()
      for (const a of archivos) {
        const { url } = await enviar('/api/importar/archivo', { body: a.blob, headers: { 'Content-Type': a.blob.type } })
        urls.set(a.ficha, url)
        setAvance({ hecho: ++hecho, total })
      }
      const listo = (p: PreguntaBanco) => JSON.stringify(p).replace(/@@ARCHIVO:\d+@@/g, (f) => urls.get(f) ?? '')
      const suma = { nuevas: 0, repetidas: 0 }
      for (const f of usar) {
        const partes = f.preguntas.map(listo)
        while (partes.length) {
          const lote = [partes.shift()!]
          let peso = lote[0].length
          while (partes.length && lote.length < 50 && peso + partes[0].length < LOTE) { peso += partes[0].length; lote.push(partes.shift()!) }
          const r = await enviar('/api/importar/preguntas', { headers: { 'Content-Type': 'application/json' }, body: `{${banco ? `"banco":${banco.id},` : `"seccion":${seccion},`}"tematica":${JSON.stringify(f.tematica)},"preguntas":[${lote.join(',')}]}` })
          suma.nuevas += r.nuevas; suma.repetidas += r.repetidas
          hecho += lote.length
          setAvance({ hecho, total })
        }
      }
      setFin(suma); setLectura(null); setFilas([])
    } catch (e) {
      setError(`${(e as Error).message} Vuelve a tocar «Guardar»: las preguntas que ya se guardaron no se repiten.`)
    } finally { setAvance(null) }
  }

  const cambiar = (i: number, x: Partial<Fila>) => setFilas((v) => v.map((f, k) => (k === i ? { ...f, ...x } : f)))
  const n = filas.filter((f) => f.incluir).reduce((s, f) => s + f.preguntas.length, 0)
  /** Para la vista previa: mismo limpiado que al guardar, con las imágenes tomadas del propio archivo. */
  const previa = (p: PreguntaBanco): PreguntaBanco =>
    JSON.parse(JSON.stringify(p, (k, v) =>
      typeof v === 'string' && ['enunciado', 'retro', 'html'].includes(k)
        ? limpiarHtml(v.replace(/@@ARCHIVO:(\d+)@@/g, '/previa/$1')).replace(/\/previa\/(\d+)/g, (_, n) => {
            const a = lectura!.archivos[Number(n)]
            return a ? URL.createObjectURL(a.blob) : ''
          })
        : v))

  return (
    <>
      <div className="hoja aire pila">
        <label className="campo">Archivos XML
          <input type="file" accept=".xml,text/xml" multiple disabled={!!avance} onChange={(e) => elegir(e.target.files)} />
          <small>Expórtalos desde Moodle con el formato «Moodle XML». Puedes elegir varios. {banco ? `Todas sus preguntas irán a ${banco.nombre}. Las que ya estén no se repiten.` : 'Cada categoría del archivo se guarda como un banco.'}</small>
        </label>
      </div>
      {error && <p className="aviso mal" role="alert">{error}</p>}
      {fin && (
        <div className="aviso bien pila" role="status">
          <p><strong>{fin.nuevas} preguntas guardadas.</strong>{fin.repetidas > 0 && ` ${fin.repetidas} ya estaban en su banco y no se repitieron.`}</p>
          <div className="fila"><Link className="boton lleno" href={banco ? `/admin/bancos/${banco.id}` : '/admin/bancos'}>{banco ? 'Ver el banco' : 'Ver los bancos'}</Link><Link className="boton" href="/admin">Ir a cursos</Link></div>
        </div>
      )}
      {lectura && filas.length > 0 && (
        <section className="seccion">
          <h2>Revisa antes de guardar</h2>
          <datalist id="temas">{temas.map((t) => <option key={t} value={t} />)}</datalist>
          {!banco && <div className="hoja aire"><ElegirSeccion secciones={secciones} valor={destino} cambiar={setDestino} nueva={nueva} cambiarNueva={setNueva} /></div>}
          <ul className="lista hoja">
            {filas.map((f, i) => (
              <li key={i}>
                <input type="checkbox" checked={f.incluir} aria-label={`Incluir ${f.tematica}`} onChange={(e) => cambiar(i, { incluir: e.target.checked })} />
                {banco ? <strong className="cuerpo">{f.tematica}</strong> : <label className="cuerpo campo">Banco<input list="temas" value={f.tematica} onChange={(e) => cambiar(i, { tematica: e.target.value })} /></label>}
                <span className="num">{f.preguntas.length} preguntas{!banco && temas.includes(f.tematica.trim()) && <><br /><span className="chico suave">Se suman al que ya existe</span></>}</span>
                <VistaPrevia preguntas={f.preguntas} previa={previa} />
              </li>
            ))}
          </ul>
          {lectura.omitidas.length > 0 && (
            <details className="aviso"><summary>{lectura.omitidas.length} preguntas no se pueden usar</summary>
              <ul>{lectura.omitidas.slice(0, 200).map((o, i) => <li key={i}>{o.nombre}: {o.motivo}</li>)}</ul></details>
          )}
          {malas.length > 0 && (
            <details className="aviso"><summary>{malas.length} {malas.length === 1 ? 'pregunta tiene una fórmula mal escrita' : 'preguntas tienen fórmulas mal escritas'}</summary>
              <p>Se pueden guardar, pero esa fórmula se verá en rojo y sin dibujar. Conviene corregirla en el XML.</p>
              <ul>{malas.slice(0, 200).map((o, i) => <li key={i}>{o.nombre || '(sin nombre)'}: <code>{o.formula}</code></li>)}</ul></details>
          )}
          {lectura.avisos.map((a) => <p className="aviso" key={a}>{a}</p>)}
          <div className="fila">
            <button className="boton lleno" disabled={!n || !!avance} onClick={guardar}>{avance ? `Guardando ${avance.hecho} de ${avance.total}…` : `Guardar ${n} preguntas`}</button>
            {avance && <progress value={avance.hecho} max={avance.total} />}
          </div>
        </section>
      )}
    </>
  )
}

function VistaPrevia({ preguntas, previa }: { preguntas: PreguntaBanco[]; previa: (p: PreguntaBanco) => PreguntaBanco }) {
  const [ver, setVer] = useState<ReturnType<typeof crearCopia>[] | null>(null)
  return (
    <div style={{ flexBasis: '100%' }}>
      <button type="button" className="enlace" aria-expanded={!!ver} onClick={() => setVer(ver ? null : preguntas.slice(0, 5).map((p) => crearCopia(previa(p), false)))}>
        {ver ? 'Ocultar vista previa' : 'Ver las primeras preguntas'}
      </button>
      {ver?.map((c, k) => <div className="pregunta" key={k} style={{ paddingInline: 0 }}><Pregunta p={visible(k, c)} respuesta={null} solucion={{ ...solucion(c, null), fraccion: 1 }} previa /></div>)}
    </div>
  )
}

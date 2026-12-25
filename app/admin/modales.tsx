'use client'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Modal } from '@/componentes/modal'
import { cambiarAlumnosCurso, crearCurso } from './acciones'

export type Alumno = { id: number; nombre: string; usuario: string }
const simple = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

function Elegir({ alumnos, marcados, cambiar }: { alumnos: Alumno[]; marcados: number[]; cambiar: (ids: number[]) => void }) {
  const [texto, setTexto] = useState('')
  if (!alumnos.length) return <p>Todavía no hay alumnos. <Link href="/admin/usuarios">Crear alumnos</Link></p>
  const ver = alumnos.filter((a) => simple(`${a.nombre} ${a.usuario}`).includes(simple(texto.trim())))
  const todos = ver.length > 0 && ver.every((a) => marcados.includes(a.id))
  return (
    <div className="pila junta">
      {alumnos.length > 6 && <label><span className="oculto">Buscar alumno</span><input type="search" placeholder="Buscar alumno" value={texto} onChange={(e) => setTexto(e.target.value)} /></label>}
      <div className="fila" style={{ justifyContent: 'space-between' }}>
        <span className="suave chico num" role="status">{marcados.length} de {alumnos.length} en el curso</span>
        {ver.length > 1 && <button type="button" className="enlace" onClick={() => cambiar(todos ? marcados.filter((x) => !ver.some((a) => a.id === x)) : [...new Set([...marcados, ...ver.map((a) => a.id)])])}>{todos ? 'Quitar todos' : 'Marcar todos'}</button>}
      </div>
      <div className="elegir">
        {ver.map((a) => (
          <label className="opcion" key={a.id}>
            <input type="checkbox" checked={marcados.includes(a.id)} onChange={() => cambiar(marcados.includes(a.id) ? marcados.filter((x) => x !== a.id) : [...marcados, a.id])} />
            <span>{a.nombre} <span className="suave chico">{a.usuario}</span></span>
          </label>
        ))}
        {!ver.length && <p className="suave">Ningún alumno coincide.</p>}
      </div>
    </div>
  )
}

const SIN_RED = 'No se pudo guardar. Revisa tu conexión y vuelve a intentarlo.'

export function NuevoCurso({ alumnos }: { alumnos: Alumno[] }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <button type="button" className="mas" onClick={() => setAbierto(true)}><span aria-hidden="true">+</span>Nuevo curso</button>
      {abierto && <FormCurso alumnos={alumnos} cerrar={() => setAbierto(false)} />}
    </>
  )
}
function FormCurso({ alumnos, cerrar }: { alumnos: Alumno[]; cerrar: () => void }) {
  const [nombre, setNombre] = useState('')
  const [marcados, setMarcados] = useState<number[]>([])
  const [error, setError] = useState('')
  const [guardando, empezar] = useTransition()
  return (
    <Modal titulo="Nuevo curso" cerrar={cerrar}>
      <form className="pila" onSubmit={(e) => {
        e.preventDefault(); setError('')
        empezar(async () => {
          try {
            const m = await crearCurso(nombre, marcados)
            if (m) setError(m)
            else cerrar()
          } catch { setError(SIN_RED) }
        })
      }}>
        <label className="campo">Nombre del curso<input autoFocus value={nombre} onChange={(e) => { setNombre(e.target.value); setError('') }} required maxLength={200} /></label>
        <fieldset><legend style={{ fontSize: '1rem', marginBottom: '0.3rem' }}>Alumnos (opcional)</legend><Elegir alumnos={alumnos} marcados={marcados} cambiar={setMarcados} /></fieldset>
        {error && <p className="aviso mal" role="alert">{error}</p>}
        <div className="fila"><button className="boton lleno" disabled={guardando}>{guardando ? 'Creando…' : 'Crear curso'}</button><button type="button" className="enlace" onClick={cerrar}>Cancelar</button></div>
      </form>
    </Modal>
  )
}

export function AlumnosCurso({ curso, nombre, alumnos, inscritos }: { curso: number; nombre: string; alumnos: Alumno[]; inscritos: number[] }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <>
      <button type="button" className="boton" onClick={() => setAbierto(true)}>Alumnos<span className="oculto"> de {nombre}</span></button>
      {abierto && <FormAlumnos {...{ curso, nombre, alumnos, inscritos }} cerrar={() => setAbierto(false)} />}
    </>
  )
}
function FormAlumnos({ curso, nombre, alumnos, inscritos, cerrar }: { curso: number; nombre: string; alumnos: Alumno[]; inscritos: number[]; cerrar: () => void }) {
  const [antes] = useState(inscritos)
  const [marcados, setMarcados] = useState(inscritos)
  const [error, setError] = useState('')
  const [guardando, empezar] = useTransition()
  const agregar = marcados.filter((x) => !antes.includes(x))
  const quitar = antes.filter((x) => !marcados.includes(x))
  const plural = (n: number) => `${n} ${n === 1 ? 'alumno' : 'alumnos'}`
  const cambios = [agregar.length && `agregarás ${plural(agregar.length)}`, quitar.length && `quitarás ${plural(quitar.length)}`].filter(Boolean).join(' y ')
  return (
    <Modal titulo={`Alumnos de ${nombre}`} cerrar={cerrar}>
      <form className="pila" onSubmit={(e) => {
        e.preventDefault(); setError('')
        empezar(async () => {
          try { await cambiarAlumnosCurso(curso, agregar, quitar); cerrar() } catch { setError(SIN_RED) }
        })
      }}>
        <p className="suave chico">Los marcados ven todos los simuladores publicados del curso.</p>
        <Elegir alumnos={alumnos} marcados={marcados} cambiar={setMarcados} />
        {cambios && <p className="aviso" role="status">Al guardar {cambios}.{quitar.length > 0 && ' Sus notas se conservan, y también los simuladores que les diste por separado.'}</p>}
        {error && <p className="aviso mal" role="alert">{error}</p>}
        <div className="fila"><button className="boton lleno" disabled={guardando || !cambios}>{guardando ? 'Guardando…' : 'Guardar'}</button><button type="button" className="enlace" onClick={cerrar}>Cancelar</button></div>
      </form>
    </Modal>
  )
}

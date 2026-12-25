export type Opcion = { html: string; fraccion: number; retro: string }
export type Datos =
  | { tipo: 'opcion'; unica: boolean; mezclar: boolean; opciones: Opcion[] }
  | { tipo: 'corta'; mayusculas: boolean; respuestas: { texto: string; fraccion: number }[] }
  | { tipo: 'numerica'; respuestas: { valor: number; tolerancia: number; fraccion: number }[] }
  | { tipo: 'emparejar'; pares: { html: string; respuesta: string }[] }

export type PreguntaBanco = { nombre: string; enunciado: string; retro: string; datos: Datos }

/** Copia de la pregunta que se guarda en cada intento, con el orden que le tocó al alumno. */
export type Copia = { enunciado: string; retro: string; datos: Datos; lista?: string[] }

/** Lo único que recibe el navegador mientras el alumno rinde. */
export type PreguntaVisible = {
  orden: number
  enunciado: string
  tipo: Datos['tipo']
  unica?: boolean
  opciones?: string[]
  pares?: string[]
  lista?: string[]
}
export type Respuesta = number | number[] | string | string[] | null

export type Solucion = {
  fraccion: number
  correctas?: number[]
  retros?: string[]
  texto?: string
  pares?: string[]
  retro: string
}

export type Revision = 'inmediata' | 'final' | 'nunca'

const TINTAS = [
  ['#0f5a42', '#7fc4a6'], ['#1d4e79', '#8dbce4'], ['#7a4a00', '#e9bd6a'], ['#6a2c5b', '#d99bc9'],
  ['#8a2f26', '#eda59c'], ['#38495a', '#a9bccd'], ['#1a5c63', '#86c9cf'], ['#4b4a1d', '#c9c77c'],
]

/** Portada de cada tarjeta: un trozo de hoja de respuestas, distinto según el número. Es adorno, no son respuestas reales. */
export function Portada({ semilla }: { semilla: number }) {
  const [fondo, trazo] = TINTAS[semilla % TINTAS.length]
  let n = (semilla + 1) * 2654435761
  const azar = (max: number) => {
    n = Math.imul(n ^ (n >>> 15), 2246822519) >>> 0
    n = (n + 0x9e3779b9) >>> 0
    return (n >>> 8) % max
  }
  const marcas = Array.from({ length: 11 }, () => azar(4))
  return (
    <svg className="portada" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="320" height="110" fill={fondo} />
      {marcas.map((m, c) => [0, 1, 2, 3].map((f) => (
        <circle key={`${c}-${f}`} cx={10 + c * 30} cy={10 + f * 30} r="10" fill={m === f ? trazo : 'none'} stroke={trazo} strokeWidth="1.5" strokeOpacity={m === f ? 1 : 0.45} />
      )))}
    </svg>
  )
}

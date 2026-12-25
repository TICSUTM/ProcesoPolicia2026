// Ecuador continental: UTC-5 todo el año.
const f = new Intl.DateTimeFormat('es-EC', { timeZone: 'America/Guayaquil', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
export const fecha = (d: Date | string | null) => (d ? f.format(new Date(d)) : '')
export const aCampo = (d: Date | null) => (d ? new Date(d.getTime() - 5 * 3600e3).toISOString().slice(0, 16) : '')
export const deCampo = (s: string) => (/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(s) ? new Date(`${s}:00-05:00`) : null)
export const num = (n: number | string) => Number(n).toLocaleString('es-EC', { maximumFractionDigits: 2 })
export function duracion(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000))
  const m = Math.floor(s / 60)
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : m ? `${m} min ${s % 60} s` : `${s} s`
}

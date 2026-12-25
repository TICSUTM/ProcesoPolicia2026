import { randomBytes, randomInt, scrypt, timingSafeEqual, createHash } from 'node:crypto'

const derivar = (clave: string, sal: Buffer) =>
  new Promise<Buffer>((ok, mal) => scrypt(clave.normalize('NFKC'), sal, 64, (e, k) => (e ? mal(e) : ok(k))))

export async function cifrarClave(clave: string) {
  const sal = randomBytes(16)
  return `${sal.toString('hex')}:${(await derivar(clave, sal)).toString('hex')}`
}

export async function claveCorrecta(clave: string, guardada: string) {
  const [sal, hash] = guardada.split(':')
  return timingSafeEqual(await derivar(clave, Buffer.from(sal, 'hex')), Buffer.from(hash, 'hex'))
}

/** Clave legible, sin caracteres que se confundan (0/o, 1/l/i). */
export function generarClave() {
  const letras = 'abcdefghjkmnpqrstuvwxyz23456789'
  const parte = () => Array.from({ length: 4 }, () => letras[randomInt(letras.length)]).join('')
  return `${parte()}-${parte()}`
}

export const nuevoToken = () => randomBytes(32).toString('base64url')
export const huella = (d: string | Uint8Array) => createHash('sha256').update(d).digest('hex')

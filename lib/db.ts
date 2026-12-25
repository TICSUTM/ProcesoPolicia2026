import postgres from 'postgres'
import { ESQUEMA } from './esquema'
import { cifrarClave } from './claves'

function urlBase() {
  const u = process.env.DATABASE_URL || process.env.POSTGRES_URL
  if (!u) return undefined
  // Neon agrega channel_binding a la URL y este controlador no lo admite como parámetro.
  return u.replace(/([?&])channel_binding=[^&]*&?/, '$1').replace(/[?&]$/, '')
}

export const hayBase = () => Boolean(urlBase())

const g = globalThis as unknown as { _sql?: postgres.Sql; _listo?: Promise<void> }

export const sql = (g._sql ??= postgres(urlBase() ?? 'postgres://sin-configurar', {
  max: 5,
  idle_timeout: 20,
  prepare: false,
  onnotice: () => {},
}))

/** Crea las tablas la primera vez y el administrador inicial si no existe ninguno. */
export function listo() {
  return (g._listo ??= preparar().catch((e) => {
    g._listo = undefined
    throw e
  }))
}

async function preparar() {
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(20262026)`
    await tx.unsafe(ESQUEMA)
    const [{ n }] = await tx`select count(*)::int as n from cursos`
    const [previo] = await tx`select 1 from ajustes where clave = 'iniciado'`
    if (!previo) {
      if (n === 0) await tx`insert into cursos (nombre) values ('Inglés')`
      await tx`insert into ajustes (clave, valor) values ('iniciado', '1')`
    }
    const usuario = process.env.ADMIN_USUARIO?.trim().toLowerCase()
    const clave = process.env.ADMIN_CLAVE
    const [admin] = await tx`select 1 from usuarios where rol = 'admin' limit 1`
    if (!admin && usuario && clave) {
      await tx`insert into usuarios (usuario, nombre, clave, rol)
        values (${usuario}, 'Administrador', ${await cifrarClave(clave)}, 'admin')
        on conflict (usuario) do nothing`
    }
  })
}

'use client'
export default function Fallo({ reset }: { reset: () => void }) {
  return <main className="angosto"><h1>No se pudo cargar la página</h1><p>Revisa tu conexión y vuelve a intentarlo. Las respuestas que ya se guardaron no se pierden.</p><div><button className="boton lleno" onClick={reset}>Reintentar</button></div></main>
}

import type { ReactNode } from 'react'
import { Barra } from '@/componentes/barra'
import { exigirAdmin } from '@/lib/auth'

export default async function Marco({ children }: { children: ReactNode }) {
  return <><Barra u={await exigirAdmin()} /><main>{children}</main></>
}

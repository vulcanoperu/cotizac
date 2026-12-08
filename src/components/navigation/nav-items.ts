import { FileText, House, Package, Users } from 'lucide-react'

export const NAV_ITEMS = [
  { to: '/', label: 'Inicio', Icon: House, end: true },
  { to: '/clientes', label: 'Clientes', Icon: Users, end: false },
  { to: '/productos', label: 'Productos', Icon: Package, end: false },
  { to: '/cotizaciones', label: 'Cotizaciones', Icon: FileText, end: false },
] as const

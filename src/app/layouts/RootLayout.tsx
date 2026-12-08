import { Outlet, ScrollRestoration } from 'react-router'
import { Toaster } from '@/components/feedback/Toaster'
import { isSupabaseConfigured } from '@/lib/supabase'
import { SetupNeededPage } from '../routes/RouteStates'

export function RootLayout() {
  if (!isSupabaseConfigured) return <SetupNeededPage />
  return (
    <>
      <Outlet />
      <Toaster />
      <ScrollRestoration />
    </>
  )
}

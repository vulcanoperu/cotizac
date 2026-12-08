import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  // Las pruebas de base de datos corren en Node (sin DOM ni localStorage).
  if (typeof window === 'undefined') return
  cleanup()
  localStorage.clear()
})

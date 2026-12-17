import { Navigate, createBrowserRouter, type LoaderFunctionArgs } from 'react-router'
import { RootLayout } from './layouts/RootLayout'
import { NotFoundPage, RouteError, RouteLoading } from './routes/RouteStates'

/** Cada pantalla se carga en su propio chunk (code splitting por ruta). */
const page = (loader: () => Promise<{ default: React.ComponentType }>) => async () => ({ Component: (await loader()).default })

/**
 * Pide los datos de la pantalla en cuanto empieza la navegación, a la par que la animación
 * y la descarga de su código. No retrasa nada: no espera la respuesta.
 */
const prefetchData = ({ request }: LoaderFunctionArgs) => {
  void import('./routePrefetch').then((m) => m.prefetchRoute(new URL(request.url))).catch(() => undefined)
  return null
}

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    HydrateFallback: RouteLoading,
    children: [
      { path: '/login', lazy: page(() => import('@/features/auth/LoginPage')) },
      { path: '/registro', lazy: page(() => import('@/features/auth/SignupPage')) },
      { path: '/verificar-correo', lazy: page(() => import('@/features/auth/VerifyEmailPage')) },
      { path: '/recuperar', lazy: page(() => import('@/features/auth/RecoverPage')) },
      { path: '/nueva-contrasena', lazy: page(() => import('@/features/auth/NewPasswordPage')) },
      { path: '/bienvenida', lazy: page(() => import('@/features/onboarding/OnboardingPage')) },
      // Páginas públicas (sin iniciar sesión): las revisa Google para el acceso con Google (D-31).
      { path: '/privacidad', lazy: page(() => import('@/features/legal/PrivacyPage')) },
      { path: '/terminos', lazy: page(() => import('@/features/legal/TermsPage')) },
      {
        path: '/',
        lazy: async () => ({ Component: (await import('./layouts/AppLayout')).AppLayout }),
        children: [
          { index: true, loader: prefetchData, lazy: page(() => import('@/features/dashboard/HomePage')) },

          { path: 'clientes', loader: prefetchData, lazy: page(() => import('@/features/clients/ClientsPage')) },
          { path: 'clientes/nuevo', lazy: page(() => import('@/features/clients/ClientFormPage')) },
          { path: 'clientes/:id', loader: prefetchData, lazy: page(() => import('@/features/clients/ClientProfilePage')) },
          { path: 'clientes/:id/editar', loader: prefetchData, lazy: page(() => import('@/features/clients/ClientFormPage')) },

          { path: 'productos', loader: prefetchData, lazy: page(() => import('@/features/products/ProductsPage')) },
          { path: 'productos/nuevo', lazy: page(() => import('@/features/products/ProductFormPage')) },
          { path: 'productos/categorias', lazy: page(() => import('@/features/products/ProductCategoriesPage')) },
          { path: 'productos/:id/editar', loader: prefetchData, lazy: page(() => import('@/features/products/ProductFormPage')) },

          { path: 'cotizaciones', loader: prefetchData, lazy: page(() => import('@/features/quotations/QuotationsPage')) },
          { path: 'cotizaciones/nueva', element: <Navigate to="/cotizaciones/nueva/cliente" replace /> },
          { path: 'cotizaciones/nueva/:step', lazy: page(() => import('@/features/quotations/wizard/WizardPage')) },
          // El modo rápido se retiró: todo se crea con el asistente paso a paso (enlaces antiguos).
          { path: 'cotizaciones/rapida', element: <Navigate to="/cotizaciones/nueva/cliente" replace /> },
          { path: 'cotizaciones/:id', loader: prefetchData, lazy: page(() => import('@/features/quotations/QuotationDetailPage')) },
          { path: 'cotizaciones/:id/lista', lazy: page(() => import('@/features/quotations/QuotationReadyPage')) },

          { path: 'configuracion', lazy: page(() => import('@/features/settings/SettingsPage')) },
          { path: 'configuracion/negocio', lazy: page(() => import('@/features/settings/BusinessSettingsPage')) },
          { path: 'configuracion/cotizaciones', lazy: page(() => import('@/features/settings/QuoteSettingsPage')) },
          { path: 'configuracion/cuenta', lazy: page(() => import('@/features/settings/AccountSettingsPage')) },
          { path: 'configuracion/apariencia', lazy: page(() => import('@/features/settings/AppearanceSettingsPage')) },
          { path: 'mi-plan', lazy: page(() => import('@/features/subscriptions/PlanPage')) },
          { path: 'ayuda', lazy: page(() => import('@/features/help/HelpPage')) },
          // Panel de administración (D-32): la página verifica el permiso; la base de datos lo exige.
          { path: 'admin', lazy: page(() => import('@/features/admin/AdminPage')) },
          { path: 'admin/cuentas/:id', lazy: page(() => import('@/features/admin/AdminAccountPage')) },

          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])

/** Claves de caché centralizadas para invalidaciones consistentes. */
export const qk = {
  profile: ['profile'] as const,
  company: ['company'] as const,
  quoteSettings: ['quote-settings'] as const,
  planUsage: ['plan-usage'] as const,
  homeCounts: ['home-counts'] as const,
  clients: ['clients'] as const,
  clientList: (params: object) => ['clients', 'list', params] as const,
  client: (id: string) => ['clients', 'detail', id] as const,
  clientStats: (id: string) => ['clients', 'stats', id] as const,
  /** Fuera de `clients` a propósito: invalidar clientes no debe repetir consultas a SUNAT/RENIEC. */
  documentLookup: (numero: string) => ['document-lookup', numero] as const,
  products: ['products'] as const,
  productList: (params: object) => ['products', 'list', params] as const,
  product: (id: string) => ['products', 'detail', id] as const,
  units: ['products', 'units'] as const,
  /** Dentro de `products`: al cambiar categorías se refrescan también las rutas de los productos. */
  productCategories: ['products', 'categories'] as const,
  quotations: ['quotations'] as const,
  quotationList: (params: object) => ['quotations', 'list', params] as const,
  quotation: (id: string) => ['quotations', 'detail', id] as const,
  laterQuotations: (numberSeq: number) => ['quotations', 'later', numberSeq] as const,
  /** Bajo 'quotations': se actualiza al emitir o eliminar */
  numbering: ['quotations', 'numbering'] as const,
  /** Bajo 'quotations': si un cliente o producto ya está en alguna cotización (decide si se puede eliminar) */
  clientInUse: (id: string) => ['quotations', 'client-in-use', id] as const,
  productInUse: (id: string) => ['quotations', 'product-in-use', id] as const,
  /** Bajo 'quotations': el inicio se actualiza al emitir, cambiar estado o eliminar */
  activity: (period: string) => ['quotations', 'activity', period] as const,
  plans: ['plans'] as const,
  /** Panel de administración (D-32) */
  admin: ['admin'] as const,
  adminStats: ['admin', 'stats'] as const,
  adminAccounts: (params: object) => ['admin', 'accounts', params] as const,
  adminAccount: (id: string) => ['admin', 'account', id] as const,
}

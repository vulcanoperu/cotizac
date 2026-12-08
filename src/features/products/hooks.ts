import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '@/lib/query-keys'
import * as api from '@/services/api'
import type { ProductKind } from '@/types/domain'

/** Filtros de "Mis productos" según la dirección, sin la categoría (la resuelve la pantalla con el árbol). */
export function productsPageParams(sp: URLSearchParams) {
  return {
    search: sp.get('q') ?? '',
    kind: (sp.get('tipo') as ProductKind | null) ?? 'all',
    page: Number(sp.get('p') ?? '1') || 1,
    pageSize: 8,
    archived: sp.get('ver') === 'archivados',
  } satisfies api.ListProductsParams
}

export function useProductList(params: api.ListProductsParams) {
  return useQuery({ queryKey: qk.productList(params), queryFn: () => api.listProducts(params), placeholderData: keepPreviousData })
}

export function useProduct(id: string | undefined) {
  return useQuery({ queryKey: qk.product(id ?? ''), queryFn: () => api.getProduct(id!), enabled: Boolean(id) })
}

export function useUnits() {
  return useQuery({ queryKey: qk.units, queryFn: api.listCustomUnits, staleTime: 60_000 })
}

export function useProductCategories() {
  return useQuery({ queryKey: qk.productCategories, queryFn: api.listProductCategories, staleTime: 60_000 })
}

/** Crear, renombrar y eliminar categorías. Refresca categorías y productos (cambian sus rutas). */
export function useCategoryMutations() {
  const qc = useQueryClient()
  const onSuccess = () => void qc.invalidateQueries({ queryKey: qk.products })
  return {
    create: useMutation({ mutationFn: api.createProductCategory, onSuccess }),
    rename: useMutation({ mutationFn: ({ id, name }: { id: string; name: string }) => api.renameProductCategory(id, name), onSuccess }),
    remove: useMutation({ mutationFn: api.deleteProductCategory, onSuccess }),
  }
}

function useInvalidateProducts() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: qk.products })
    void qc.invalidateQueries({ queryKey: qk.planUsage })
    void qc.invalidateQueries({ queryKey: qk.homeCounts })
  }
}

export function useCreateProduct() {
  const invalidate = useInvalidateProducts()
  return useMutation({ mutationFn: api.createProduct, onSuccess: invalidate })
}

export function useUpdateProduct(id: string) {
  const invalidate = useInvalidateProducts()
  return useMutation({ mutationFn: (input: api.ProductInput) => api.updateProduct(id, input), onSuccess: invalidate })
}

export function useArchiveProduct() {
  const invalidate = useInvalidateProducts()
  return useMutation({ mutationFn: ({ id, archived }: { id: string; archived: boolean }) => api.setProductArchived(id, archived), onSuccess: invalidate })
}

/** ¿Ya está en alguna cotización? Si no, se puede eliminar (si no, solo archivar). */
export function useProductInUse(id: string | undefined) {
  return useQuery({ queryKey: qk.productInUse(id ?? ''), queryFn: () => api.isProductInUse(id!), enabled: Boolean(id) })
}

export function useDeleteProduct() {
  const qc = useQueryClient()
  const invalidate = useInvalidateProducts()
  return useMutation({
    mutationFn: api.deleteProduct,
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: qk.product(id) })
      invalidate()
    },
  })
}

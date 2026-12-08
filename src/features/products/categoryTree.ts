import type { ProductCategoryNode } from '@/types/domain'

/** Ids a filtrar para una categoría: ella misma y sus subcategorías. */
export function categoryFilterIds(tree: ProductCategoryNode[], id: string): string[] {
  if (!id) return []
  const cat = tree.find((c) => c.id === id)
  if (cat) return [cat.id, ...cat.children.map((s) => s.id)]
  return [id]
}

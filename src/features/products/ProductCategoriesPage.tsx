import { AnimatePresence, m } from 'motion/react'
import { Check, CornerDownRight, Folder, FolderPlus, Pencil, Plus, Trash2, TriangleAlert, X } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { TextField } from '@/components/forms/Field'
import { BoxArt } from '@/components/illustrations/Illustrations'
import { listItem } from '@/components/motion/tokens'
import { PageHeader } from '@/components/navigation/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ListSkeleton } from '@/components/ui/Skeleton'
import { EmptyState, ErrorState } from '@/components/feedback/States'
import { toUserError } from '@/lib/errors'
import { toast } from '@/stores/toasts'
import type { ProductCategory, ProductCategoryNode } from '@/types/domain'
import { cn } from '@/utils/cn'
import { useCategoryMutations, useProductCategories } from './hooks'
import { categoryNameSchema } from './schema'

type Mutations = ReturnType<typeof useCategoryMutations>

/** Formulario de una sola línea para escribir un nombre (crear o renombrar). */
function NameForm({
  label,
  initial = '',
  submitLabel,
  pending,
  onSubmit,
  onCancel,
  autoFocus,
}: {
  label: string
  initial?: string
  submitLabel: string
  pending: boolean
  onSubmit: (name: string) => Promise<void>
  onCancel?: () => void
  autoFocus?: boolean
}) {
  const [value, setValue] = useState(initial)
  const [error, setError] = useState<string | undefined>()
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const parsed = categoryNameSchema.safeParse(value)
    if (!parsed.success) return setError(parsed.error.issues[0]?.message)
    try {
      await onSubmit(parsed.data)
      setValue('')
      setError(undefined)
    } catch (err) {
      const u = toUserError(err)
      setError(`${u.title}. ${u.message}`)
    }
  }
  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <TextField
        label={label}
        containerClassName="flex-1"
        value={value}
        maxLength={60}
        autoFocus={autoFocus}
        error={error}
        onChange={(e) => {
          setValue(e.target.value)
          if (error) setError(undefined)
        }}
      />
      <div className="flex gap-2 sm:mt-[1.875rem]">
        <Button type="submit" size="md" loading={pending} icon={<Check className="size-5" aria-hidden="true" />} className="flex-1 sm:flex-none">
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="ghost" size="md" onClick={onCancel}>
            Cancelar
          </Button>
        )}
      </div>
    </form>
  )
}

const iconButton = 'flex size-11 shrink-0 items-center justify-center rounded-xl text-ink-2 hover:bg-surface-2 hover:text-ink'

/** Una categoría o subcategoría: nombre + cambiar nombre / eliminar, con confirmación en la misma página. */
function CategoryRow({ item, parent, mutations, childrenCount = 0 }: { item: ProductCategory; parent?: ProductCategory; mutations: Mutations; childrenCount?: number }) {
  const [mode, setMode] = useState<'view' | 'rename' | 'delete'>('view')
  const fullName = parent ? `${parent.name} › ${item.name}` : item.name
  const kindLabel = parent ? 'subcategoría' : 'categoría'

  const remove = async () => {
    try {
      await mutations.remove.mutateAsync(item.id)
      toast.success(parent ? 'Subcategoría eliminada' : 'Categoría eliminada', 'Sus productos quedaron sin categoría.', { sound: null })
    } catch (e) {
      const err = toUserError(e)
      toast.error(err.title, err.message)
    }
  }

  if (mode === 'rename') {
    return (
      <NameForm
        label={`Nuevo nombre de la ${kindLabel} “${item.name}”`}
        initial={item.name}
        submitLabel="Guardar"
        autoFocus
        pending={mutations.rename.isPending}
        onCancel={() => setMode('view')}
        onSubmit={async (name) => {
          await mutations.rename.mutateAsync({ id: item.id, name })
          toast.success('Nombre cambiado', name)
          setMode('view')
        }}
      />
    )
  }

  return (
    <div>
      <div className="flex min-h-12 items-center gap-3">
        {parent ? <CornerDownRight className="size-5 shrink-0 text-ink-3" aria-hidden="true" /> : <Folder className="size-6 shrink-0 text-primary" aria-hidden="true" />}
        <span className={cn('min-w-0 flex-1 truncate', parent ? 'text-ink' : 'text-[1.0625rem] font-bold text-ink')}>{item.name}</span>
        <button type="button" className={iconButton} aria-label={`Cambiar nombre de ${fullName}`} title="Cambiar nombre" onClick={() => setMode('rename')}>
          <Pencil className="size-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={cn(iconButton, 'hover:bg-danger-soft hover:text-danger-ink')}
          aria-label={`Eliminar ${fullName}`}
          title="Eliminar"
          aria-expanded={mode === 'delete'}
          onClick={() => setMode(mode === 'delete' ? 'view' : 'delete')}
        >
          <Trash2 className="size-5" aria-hidden="true" />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {mode === 'delete' && (
          <m.div key="confirm" variants={listItem} initial="initial" animate="animate" exit="exit" role="group" aria-label={`Confirmar eliminación de ${fullName}`} className="mt-2 rounded-2xl border-2 border-danger/40 bg-surface p-4 text-ink">
            <p className="flex items-start gap-2">
              <TriangleAlert className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden="true" />
              <span>
                <strong className="font-bold">¿Eliminar “{fullName}”?</strong>{' '}
                {childrenCount > 0 && `También se eliminarán sus ${childrenCount === 1 ? 'subcategoría' : `${childrenCount} subcategorías`}. `}
                Los productos no se borran: quedarán sin categoría.
              </span>
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Button variant="danger" size="md" data-sound="trash" loading={mutations.remove.isPending} icon={<Trash2 className="size-5" aria-hidden="true" />} onClick={() => void remove()}>
                Sí, eliminar
              </Button>
              <Button variant="ghost" size="md" icon={<X className="size-5" aria-hidden="true" />} onClick={() => setMode('view')}>
                Cancelar
              </Button>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function CategoryCard({ cat, mutations }: { cat: ProductCategoryNode; mutations: Mutations }) {
  const [adding, setAdding] = useState(false)
  const listId = useId()
  return (
    <m.li variants={listItem} initial="initial" animate="animate" exit="exit" layout="position">
      <Card className="p-4 sm:p-5">
        <CategoryRow item={cat} mutations={mutations} childrenCount={cat.children.length} />
        {cat.children.length > 0 && (
          <ul id={listId} aria-label={`Subcategorías de ${cat.name}`} className="mt-2 flex flex-col gap-1 border-l-2 border-line pl-3 sm:ml-3 sm:pl-4">
            <AnimatePresence initial={false}>
              {cat.children.map((sub) => (
                <m.li key={sub.id} variants={listItem} initial="initial" animate="animate" exit="exit">
                  <CategoryRow item={sub} parent={cat} mutations={mutations} />
                </m.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
        <div className="mt-3 sm:ml-3">
          {adding ? (
            <NameForm
              label={`Nueva subcategoría de “${cat.name}”`}
              submitLabel="Agregar"
              autoFocus
              pending={mutations.create.isPending}
              onCancel={() => setAdding(false)}
              onSubmit={async (name) => {
                await mutations.create.mutateAsync({ name, parentId: cat.id })
                toast.success('Subcategoría agregada', `${cat.name} › ${name}`)
              }}
            />
          ) : (
            <Button variant="ghost" size="sm" icon={<Plus className="size-5" aria-hidden="true" />} onClick={() => setAdding(true)}>
              Agregar subcategoría
            </Button>
          )}
        </div>
      </Card>
    </m.li>
  )
}

export default function ProductCategoriesPage() {
  const { data: tree, isLoading, isError, error, refetch } = useProductCategories()
  const mutations = useCategoryMutations()

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        back={{ to: '/productos', label: 'Mis productos' }}
        title="Categorías"
        description="Organiza tus productos y servicios. Cada categoría puede tener subcategorías."
      />

      <Card className="mb-6 p-5 sm:p-6">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-ink">
          <FolderPlus className="size-5 text-primary" aria-hidden="true" />
          Nueva categoría
        </h2>
        <NameForm
          label="Nombre de la categoría"
          submitLabel="Agregar"
          pending={mutations.create.isPending}
          onSubmit={async (name) => {
            await mutations.create.mutateAsync({ name, parentId: null })
            toast.success('Categoría agregada', name)
          }}
        />
      </Card>

      {isLoading ? (
        <ListSkeleton label="Cargando categorías" />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : !tree?.length ? (
        <EmptyState art={<BoxArt />} title="Aún no tienes categorías" description="Por ejemplo: “Impresos” con las subcategorías “Tarjetas” y “Volantes”. Luego asígnalas desde la ficha de cada producto." />
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Tus categorías">
          <AnimatePresence initial={false}>
            {tree.map((cat) => (
              <CategoryCard key={cat.id} cat={cat} mutations={mutations} />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  )
}

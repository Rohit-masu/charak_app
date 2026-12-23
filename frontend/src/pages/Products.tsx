import { Pencil, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Badge, EmptyState, PageHeader, QueryView, StatusBadge } from '@/components/states'
import { Button } from '@/components/ui/button'
import { Dialog, DialogActions } from '@/components/ui/dialog'
import { CheckRow, Filter, FormError, Input, TextField } from '@/components/ui/field'
import { fieldErrors, formError } from '@/lib/api'
import { can, type Me } from '@/lib/auth'
import { money, showDate, useProducts, type ListedProduct } from '@/lib/products'
import { useSave } from '@/lib/save'

export function ProductsPage({ user }: { user: Me }) {
  const query = useProducts()
  const [editing, setEditing] = useState<ListedProduct | 'new' | null>(null)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [show, setShow] = useState('')
  const manage = can(user, 'products.manage')
  const seesStock = can(user, 'stock.view') || can(user, 'stock.manage')
  const office = manage || seesStock

  return (
    <>
      <PageHeader
        title="Products"
        text="Each pack size is a separate product."
        action={
          manage && (
            <Button onClick={() => setEditing('new')}>
              <Plus /> Add product
            </Button>
          )
        }
      />
      <QueryView query={query}>
        {(products) => {
          const categories = [...new Set(products.map((p) => p.category).filter((c) => c !== null))].sort()
          const text = search.trim().toLowerCase()
          const shown = products.filter(
            (p) =>
              (!text || [p.name, p.packSize, p.sku ?? ''].some((v) => v.toLowerCase().includes(text))) &&
              (!category || p.category === category) &&
              (!show ||
                (show === 'low' && p.isLow && p.isActive) ||
                (show === 'active' && p.isActive) ||
                (show === 'inactive' && !p.isActive)),
          )
          return (
            <>
              <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
                <Input type="search" aria-label="Search products" placeholder="Search name, pack or code" value={search} onChange={(e) => setSearch(e.target.value)} />
                <Filter label="Category" all="All categories" value={category} onChange={setCategory} options={categories.map((c) => [c, c])} />
                <Filter
                  label="Show"
                  all="Show all"
                  value={show}
                  onChange={setShow}
                  options={[['low', 'Low stock'], ...(office ? [['active', 'Active'], ['inactive', 'Inactive']] : [])]}
                />
              </div>
              {products.length === 0 ? (
                <EmptyState title="No products yet" text={manage ? 'Add the first product to begin.' : undefined} />
              ) : shown.length === 0 ? (
                <EmptyState title="No products found" text="Try a different search or filter." />
              ) : (
                <ul className="divide-y divide-sandstone rounded-xl border border-sandstone bg-paper">
                  {shown.map((p) => (
                    <li key={p.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold break-words">
                          {seesStock ? (
                            <Link to={`/products/${p.id}`} className="underline decoration-sandstone underline-offset-4 hover:decoration-bronze-dark">
                              {p.name}
                            </Link>
                          ) : (
                            p.name
                          )}{' '}
                          <span className="font-normal text-muted">{p.packSize}</span>
                        </p>
                        <p className="text-sm break-words text-muted">
                          {[p.category, p.sku].filter(Boolean).join(' · ')}
                        </p>
                        {p.description && <p className="mt-1 text-sm break-words text-muted">{p.description}</p>}
                      </div>
                      <div className="flex flex-wrap gap-1.5 lg:justify-end">
                        {!p.isActive && <StatusBadge active={false} />}
                        {p.isActive && p.isLow && <Badge tone="danger">{p.availableQty === 0 ? 'Out of stock' : 'Low stock'}</Badge>}
                        {!!p.expiredQty && <Badge tone="danger">{p.expiredQty} expired</Badge>}
                        {p.expiringSoon && p.nearestExpiry && <Badge>Expires {showDate(p.nearestExpiry)}</Badge>}
                      </div>
                      <dl className="grid grid-cols-3 gap-4 text-sm lg:w-72">
                        <Figure label="Price" value={money(p.price)} />
                        <Figure label="MRP" value={p.mrp ? money(p.mrp) : '–'} />
                        <Figure label="Available" value={String(p.availableQty)} />
                      </dl>
                      {manage && (
                        <Button variant="ghost" className="self-start px-3 lg:self-auto" onClick={() => setEditing(p)}>
                          <Pencil /> Edit<span className="sr-only"> {p.name} {p.packSize}</span>
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )
        }}
      </QueryView>
      {editing && (
        <ProductForm
          product={editing === 'new' ? undefined : editing}
          categories={[...new Set(query.data?.map((p) => p.category).filter((c) => c != null))]}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

const Figure = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-xs text-muted">{label}</dt>
    <dd className="font-semibold tabular-nums">{value}</dd>
  </div>
)

function ProductForm({ product, categories, onClose }: { product?: ListedProduct; categories: string[]; onClose: () => void }) {
  const [isActive, setIsActive] = useState(product?.isActive ?? true)
  const save = useSave(product ? `/products/${product.id}` : '/products', product ? 'PUT' : 'POST', onClose)
  const errors = fieldErrors(save.error)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    save.mutate({ ...Object.fromEntries(new FormData(event.currentTarget)), isActive })
  }

  return (
    <Dialog title={product ? `Edit ${product.name}` : 'Add product'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" autoComplete="off">
        <FormError message={formError(save.error)} />
        <TextField label="Product name" name="name" defaultValue={product?.name} required error={errors.name} />
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Pack size" name="packSize" placeholder="e.g. 100 g" defaultValue={product?.packSize} error={errors.packSize} />
          <TextField label="Code (optional)" name="sku" defaultValue={product?.sku ?? ''} error={errors.sku} />
        </div>
        <TextField label="Category (optional)" name="category" list="categories" defaultValue={product?.category ?? ''} error={errors.category} />
        <datalist id="categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <div className="grid grid-cols-2 gap-4">
          <TextField label="Price to doctor (₹)" name="price" inputMode="decimal" defaultValue={product?.price} required error={errors.price} />
          <TextField label="MRP (₹, optional)" name="mrp" inputMode="decimal" defaultValue={product?.mrp ?? ''} error={errors.mrp} />
          <TextField label="GST rate (%)" name="gstRate" inputMode="decimal" defaultValue={product?.gstRate} required error={errors.gstRate} />
          <TextField label="HSN (optional)" name="hsn" inputMode="numeric" defaultValue={product?.hsn ?? ''} error={errors.hsn} />
        </div>
        <TextField
          label="Low stock at"
          name="lowStockThreshold"
          inputMode="numeric"
          defaultValue={product?.lowStockThreshold ?? 10}
          required
          hint="Marked as low when the available quantity is this or less."
          error={errors.lowStockThreshold}
        />
        <TextField label="Description (optional)" name="description" defaultValue={product?.description ?? ''} error={errors.description} />
        <CheckRow label="Active" detail="Inactive products are hidden from MRs." checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
        <DialogActions onCancel={onClose} pending={save.isPending} submitLabel={product ? 'Save changes' : 'Add product'} />
      </form>
    </Dialog>
  )
}

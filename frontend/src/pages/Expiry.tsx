import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, PageHeader, QueryView } from '@/components/states'
import { showDate, useExpiry } from '@/lib/products'
import { cn } from '@/lib/utils'
import { ExpiryBadge } from './ProductStock'

const GROUPS = [
  { label: 'Expired', test: (days: number) => days < 0 },
  { label: 'Within 30 days', test: (days: number) => days >= 0 && days <= 30 },
  { label: '31 to 60 days', test: (days: number) => days > 30 },
]

export function ExpiryPage() {
  const query = useExpiry()
  const [group, setGroup] = useState(0)
  return (
    <>
      <PageHeader title="Expiry" text="Batches with stock that have expired or expire within 60 days." />
      <QueryView query={query}>
        {(batches) => {
          const shown = batches.filter((b) => GROUPS[group]!.test(b.daysLeft))
          return (
            <>
              <div className="mb-4 flex flex-wrap gap-2">
                {GROUPS.map(({ label, test }, index) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={group === index}
                    onClick={() => setGroup(index)}
                    className={cn(
                      'min-h-11 rounded-lg border border-sandstone px-4 text-sm font-semibold',
                      group === index ? 'border-charcoal bg-charcoal text-ivory' : 'bg-paper hover:bg-sand',
                    )}
                  >
                    {label} ({batches.filter((b) => test(b.daysLeft)).length})
                  </button>
                ))}
              </div>
              {shown.length === 0 ? (
                <EmptyState title="Nothing here" text="No batches in this group." />
              ) : (
                <ul className="divide-y divide-sandstone rounded-xl border border-sandstone bg-paper">
                  {shown.map((b) => (
                    <li key={b.id}>
                      <Link to={`/products/${b.product.id}`} className="flex items-center gap-4 p-4 hover:bg-sand">
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold break-words">
                            {b.product.name} <span className="font-normal text-muted">{b.product.packSize}</span>
                          </span>
                          <span className="block text-sm text-muted">
                            {b.batchNo} · {showDate(b.expiryDate)}
                          </span>
                        </span>
                        <ExpiryBadge days={b.daysLeft} />
                        <span className="font-semibold tabular-nums">
                          {b.qtyAvailable}
                          <span className="sr-only"> in stock</span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-muted" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )
        }}
      </QueryView>
    </>
  )
}

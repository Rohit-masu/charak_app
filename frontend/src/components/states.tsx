import type { UseQueryResult } from '@tanstack/react-query'
import { CircleAlert, Inbox, Loader } from 'lucide-react'
import type { ReactNode } from 'react'
import { formError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'

export function PageLoader() {
  return (
    <div role="status" className="grid min-h-dvh place-items-center">
      <Loader className="size-6 animate-spin text-bronze-dark" />
      <span className="sr-only">Loading</span>
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-sandstone bg-paper p-8 text-center">
      <CircleAlert className="mx-auto size-7 text-danger" />
      <p className="mt-3 text-sm">{formError(error)}</p>
      <Button variant="outline" className="mt-4" onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}

export function EmptyState({ title, text }: { title: string; text?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-sandstone p-10 text-center">
      <Inbox className="mx-auto size-7 text-bronze" />
      <p className="mt-3 font-semibold">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{text}</p>}
    </div>
  )
}

/** Shows loading, error and content states for a query in one place. */
export function QueryView<T>({ query, children }: { query: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (query.isPending) {
    return (
      <div role="status" className="space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-sand" />
        ))}
        <span className="sr-only">Loading</span>
      </div>
    )
  }
  if (query.data === undefined) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  return children(query.data)
}

export function PageHeader({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-3xl font-medium tracking-tight">{title}</h1>
        {text && <p className="mt-1 text-sm text-muted">{text}</p>}
      </div>
      {action}
    </header>
  )
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'success' | 'danger' }) {
  return (
    <span
      className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', {
        'bg-sand text-bronze-dark': tone === 'neutral',
        'bg-success/10 text-success': tone === 'success',
        'bg-danger/10 text-danger': tone === 'danger',
      })}
    >
      {children}
    </span>
  )
}

export const StatusBadge = ({ active }: { active: boolean }) => (
  <Badge tone={active ? 'success' : 'danger'}>{active ? 'Active' : 'Inactive'}</Badge>
)

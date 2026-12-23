import { Button } from './ui/button'

export function Pager(props: { page: number; total: number; pageSize: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(props.total / props.pageSize))
  if (pages === 1) return null
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 text-sm">
      <Button variant="outline" disabled={props.page <= 1} onClick={() => props.onPage(props.page - 1)}>
        Previous
      </Button>
      <span className="text-muted">
        Page {props.page} of {pages}
      </span>
      <Button variant="outline" disabled={props.page >= pages} onClick={() => props.onPage(props.page + 1)}>
        Next
      </Button>
    </nav>
  )
}

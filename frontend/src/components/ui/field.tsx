import { useId, type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        // 16px text stops phones from zooming in when a field is tapped.
        'h-11 w-full rounded-lg border border-sandstone bg-white px-3 text-base placeholder:text-muted/70 aria-invalid:border-danger',
        className,
      )}
      {...props}
    />
  )
}

export function TextField({
  label,
  hint,
  error,
  ...props
}: ComponentProps<'input'> & { label: string; hint?: string; error?: string }) {
  const id = useId()
  const note = error ?? hint
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      <Input id={id} aria-invalid={!!error} aria-describedby={note ? `${id}-note` : undefined} {...props} />
      {note && (
        <p id={`${id}-note`} className={cn('text-sm', error ? 'text-danger' : 'text-muted')}>
          {note}
        </p>
      )}
    </div>
  )
}

export function SelectField({ label, options, ...props }: ComponentProps<'select'> & { label: string; options: string[][] }) {
  const id = useId()
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      <select id={id} className="h-11 w-full rounded-lg border border-sandstone bg-white px-3 text-base" {...props}>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </div>
  )
}

export function Filter(props: { label: string; all: string; value: string; onChange: (v: string) => void; options: string[][] }) {
  return (
    <select
      aria-label={props.label}
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
      className="h-11 rounded-lg border border-sandstone bg-white px-3 text-base"
    >
      <option value="">{props.all}</option>
      {props.options.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  )
}

export function CheckRow({ label, detail, ...props }: ComponentProps<'input'> & { label: string; detail?: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 hover:bg-sand has-disabled:cursor-default has-disabled:opacity-60">
      <input type="checkbox" className="size-5 shrink-0 accent-bronze-dark" {...props} />
      <span className="min-w-0 text-sm">
        <span className="block font-medium">{label}</span>
        {detail && <span className="block text-muted">{detail}</span>}
      </span>
    </label>
  )
}

export function FormError({ message }: { message: string }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-lg border border-danger/30 bg-danger/5 px-3 py-2 text-sm text-danger">
      {message}
    </p>
  )
}

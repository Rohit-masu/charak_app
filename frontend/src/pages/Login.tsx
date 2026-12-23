import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Eye, EyeOff } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Brand } from '@/components/AppShell'
import { Button } from '@/components/ui/button'
import { FormError, TextField } from '@/components/ui/field'
import { api, fieldErrors, formError } from '@/lib/api'

const websiteUrl = import.meta.env.VITE_WEBSITE_URL as string | undefined

export function LoginPage() {
  const queryClient = useQueryClient()
  const [showPassword, setShowPassword] = useState(false)
  const login = useMutation({
    mutationFn: (values: Record<string, unknown>) => api('/auth/login', 'POST', values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  })
  const errors = fieldErrors(login.error)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    login.mutate(Object.fromEntries(new FormData(event.currentTarget)))
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="flex flex-col justify-between bg-charcoal p-6 text-ivory lg:p-12">
        <Brand />
        <p className="mt-10 max-w-md font-display text-3xl leading-tight font-light lg:mt-0 lg:text-5xl">
          The wisdom of Ayurveda, <em className="text-bronze-light">carried forward.</em>
        </p>
        <p className="mt-4 text-sm text-ivory/65 lg:mt-0">Team workspace</p>
      </section>

      <section className="flex items-start justify-center p-6 pt-10 lg:items-center lg:p-12">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <div>
            <h1 className="text-3xl font-medium tracking-tight">Log in</h1>
            <p className="mt-1 text-sm text-muted">Use the account given to you by Admin.</p>
          </div>
          <FormError message={formError(login.error)} />
          <TextField
            label="Username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            error={errors.username}
          />
          <div className="relative">
            <TextField
              label="Password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              className="pr-12"
              required
              error={errors.password}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute top-6.5 right-0 grid size-11 place-items-center text-muted"
            >
              {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>
          <Button type="submit" className="w-full" disabled={login.isPending}>
            {login.isPending ? 'Logging in…' : 'Log in'}
          </Button>
          <p className="text-sm text-muted">Forgot your password? Ask Admin to reset it.</p>
          {websiteUrl && (
            <a href={websiteUrl} className="inline-block text-sm font-semibold text-bronze-dark underline underline-offset-4">
              Visit our website
            </a>
          )}
        </form>
      </section>
    </main>
  )
}

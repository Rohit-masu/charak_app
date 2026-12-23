import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { PageHeader } from '@/components/states'
import { Button } from '@/components/ui/button'
import { FormError, TextField } from '@/components/ui/field'
import { api, fieldErrors, formError } from '@/lib/api'
import { useLogout } from '@/lib/auth'

export function ChangePasswordPage({ forced = false }: { forced?: boolean }) {
  const queryClient = useQueryClient()
  const logout = useLogout()
  const [mismatch, setMismatch] = useState('')
  const change = useMutation({
    mutationFn: (values: { currentPassword: string; newPassword: string }) =>
      api('/auth/change-password', 'POST', values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  })
  const errors = fieldErrors(change.error)

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const newPassword = String(data.get('newPassword'))
    const matches = newPassword === data.get('repeat')
    setMismatch(matches ? '' : 'The two passwords do not match.')
    if (matches) {
      change.mutate(
        { currentPassword: String(data.get('currentPassword')), newPassword },
        { onSuccess: () => form.reset() },
      )
    }
  }

  const content = (
    <>
      <PageHeader
        title={forced ? 'Set your own password' : 'Change password'}
        text={
          forced
            ? 'Your current password was set by someone else. Choose a new one to continue.'
            : 'You will be logged out on your other devices.'
        }
      />
      <form onSubmit={submit} className="max-w-sm space-y-5">
        <FormError message={formError(change.error)} />
        {change.isSuccess && !forced && (
          <p role="status" className="rounded-lg bg-success/10 px-3 py-2 text-sm text-success">
            Password changed.
          </p>
        )}
        <TextField
          label="Current password"
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          required
          error={errors.currentPassword}
        />
        <TextField
          label="New password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          minLength={10}
          maxLength={128}
          required
          hint="At least 10 characters."
          error={errors.newPassword}
        />
        <TextField label="New password again" name="repeat" type="password" autoComplete="new-password" required error={mismatch || undefined} />
        <div className="flex gap-2">
          <Button type="submit" disabled={change.isPending}>
            {change.isPending ? 'Saving…' : 'Save password'}
          </Button>
          {forced && (
            <Button variant="ghost" onClick={() => logout.mutate()}>
              Log out
            </Button>
          )}
        </div>
      </form>
    </>
  )
  return forced ? <main className="mx-auto max-w-md p-6 pt-16">{content}</main> : content
}

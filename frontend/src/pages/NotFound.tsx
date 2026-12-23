import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/states'

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not available" text="It does not exist, or your account does not have access to it." />
      <Link to="/" className="font-semibold text-bronze-dark underline underline-offset-4">
        Go to home
      </Link>
    </>
  )
}

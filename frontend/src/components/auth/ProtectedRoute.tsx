import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { ErrorState } from '../ui/ErrorState'

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading, unreachable, retry } = useAuth()
  const location = useLocation()

  if (loading) {
    return <p className="p-6 text-sm text-zinc-500 dark:text-zinc-400">Loading…</p>
  }
  if (unreachable) {
    return (
      <div className="mx-auto max-w-3xl p-4 sm:p-6">
        <h1 className="sr-only">Could not check your sign-in</h1>
        <ErrorState message="The server could not be reached. You are still signed in." onRetry={retry} />
      </div>
    )
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  return <>{children}</>
}

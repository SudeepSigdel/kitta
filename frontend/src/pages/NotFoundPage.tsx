import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-sm px-4 py-16 text-center">
      <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white">Page not found</h1>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        The address may be mistyped. Search for a symbol above, or go back to the market.
      </p>
      <Link to="/" className="mt-4 inline-block font-bold text-blue-700 underline dark:text-blue-400">
        Go to the home page
      </Link>
    </div>
  )
}

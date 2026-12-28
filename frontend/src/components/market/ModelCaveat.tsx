import { Link } from 'react-router-dom'

/** Shown beside anything the model says, so no score is read as a promise. */
export function ModelCaveat() {
  return (
    <p className="mb-2 max-w-prose text-sm text-zinc-600 dark:text-zinc-400">
      Model scores are not advice. In tests on 2024 to 2026 they did not reliably beat chance, and no
      version made money after realistic costs.{' '}
      <Link to="/trust" className="font-bold text-blue-700 underline dark:text-blue-400">
        See the test results
      </Link>
    </p>
  )
}

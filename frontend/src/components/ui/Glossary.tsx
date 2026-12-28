import { GLOSSARY } from '../../lib/glossary'

export function Glossary({ terms }: { terms: string[] }) {
  return (
    <details className="text-sm text-zinc-700 dark:text-zinc-300">
      <summary className="cursor-pointer font-bold">What do these words mean?</summary>
      <dl className="mt-2 max-w-prose space-y-2">
        {terms.map((term) => (
          <div key={term}>
            <dt className="font-bold">{term}</dt>
            <dd>{GLOSSARY[term]}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

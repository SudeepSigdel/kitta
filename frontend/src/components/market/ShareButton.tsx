import { Share2 } from 'lucide-react'
import { useState } from 'react'
import { isApp } from '../../lib/native'

/** Hands the page to the phone's share sheet, or copies the link where there is none. */
export function ShareButton({ title, path }: { title: string; path: string }) {
  const [copied, setCopied] = useState(false)

  const share = async () => {
    const url = `https://kitta.sudeepsigdel.com.np${path}`
    try {
      if (isApp) {
        const { Share } = await import('@capacitor/share')
        await Share.share({ title, url })
      } else if (navigator.share) await navigator.share({ title, url })
      else {
        await navigator.clipboard.writeText(url)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }
    } catch {
      // Closing the share sheet rejects, which is not a failure.
    }
  }

  return (
    <>
      <button type="button" onClick={share} aria-label={`Share ${title}`} className="inline-flex items-center rounded p-1 text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100">
        <Share2 className="h-4 w-4" />
      </button>
      <span role="status" className="text-xs text-zinc-600 dark:text-zinc-400">{copied ? 'Link copied' : ''}</span>
    </>
  )
}

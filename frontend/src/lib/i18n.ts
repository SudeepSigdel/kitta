/**
 * Nepali for the screens people see most. Keys are the English words, so anything not listed
 * simply stays in English.
 */
import { useSyncExternalStore } from 'react'

export type Lang = 'en' | 'ne'

export const NEPALI: Record<string, string> = {
  Home: 'गृहपृष्ठ',
  'Search shares': 'सेयर खोज्नुहोस्',
  Market: 'बजार',
  Charts: 'चार्ट',
  'My shares': 'मेरो सेयर',
  Mine: 'मेरो',
  Screener: 'सेयर छान्ने',
  More: 'थप',
  'Calendar and IPOs': 'क्यालेन्डर र आईपीओ',
  Dividends: 'लाभांश',
  Brokers: 'ब्रोकर',
  'Mutual funds': 'म्युचुअल फन्ड',
  Watchlist: 'निगरानी सूची',
  Compare: 'तुलना',
  Calculators: 'हिसाब',
  'Paper trading': 'अभ्यास कारोबार',
  'Exit tracker': 'बिक्री ट्र्याकर',
  'Trading bots': 'ट्रेडिङ बट',
  'Model experiment': 'मोडेल प्रयोग',
  'How good is the model?': 'मोडेल कति भरपर्दो?',
  'Learn the basics': 'आधारभूत कुरा सिक्नुहोस्',
  Privacy: 'गोपनीयता',
  Yours: 'तपाईंको',
  Watching: 'निगरानीमा',
  Rising: 'बढेका',
  Falling: 'घटेका',
  'Coming up': 'आउँदै',
  'Full calendar': 'पूरा क्यालेन्डर',
  'See all': 'सबै हेर्नुहोस्',
  'Add shares': 'सेयर थप्नुहोस्',
  'Screen all': 'सबै छान्नुहोस्',
  Turnover: 'कारोबार रकम',
  'shares up': 'सेयर बढे',
  down: 'घटे',
  'trading now': 'कारोबार चालु',
  closed: 'बन्द',
  today: 'आज',
  'Worth today': 'आजको मूल्य',
  Invested: 'लगानी',
  Today: 'आज',
  'Profit if sold now': 'अहिले बेच्दा नाफा',
  'Add holdings': 'सेयर थप्नुहोस्',
  'Add a family member': 'परिवारको सदस्य थप्नुहोस्',
  Sell: 'बेच्नुहोस्',
  Sold: 'बेचिएका',
}

const KEY = 'lang'
const listeners = new Set<() => void>()

function initial(): Lang {
  try {
    return localStorage.getItem(KEY) === 'ne' ? 'ne' : 'en'
  } catch {
    return 'en'
  }
}

let current: Lang = typeof window === 'undefined' ? 'en' : initial()

export function setLang(lang: Lang) {
  current = lang
  try {
    localStorage.setItem(KEY, lang)
  } catch {
    // The choice then lasts only for this visit.
  }
  listeners.forEach((listener) => listener())
}

export const translate = (text: string, lang: Lang) => (lang === 'ne' ? (NEPALI[text] ?? text) : text)

export function useLang() {
  const lang = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current
  )
  return { lang, t: (text: string) => translate(text, lang) }
}

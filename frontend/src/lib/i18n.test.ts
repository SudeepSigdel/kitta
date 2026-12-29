import { describe, expect, it } from 'vitest'
import { MORE, PRIMARY } from '../components/layout/navItems'
import { NEPALI, translate } from './i18n'

describe('Nepali', () => {
  it('covers every navigation label', () => {
    const missing = [...PRIMARY, ...MORE].flatMap((i) => [i.label, i.short]).filter((l): l is string => !!l && !NEPALI[l])
    expect(missing).toEqual([])
  })
  it('leaves unknown words and English alone', () => {
    expect([translate('NABIL', 'ne'), translate('Home', 'en'), translate('Home', 'ne')]).toEqual(['NABIL', 'Home', 'गृहपृष्ठ'])
  })
})

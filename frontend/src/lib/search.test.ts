import { describe, expect, it } from 'vitest'
import { searchShares } from './search'

const names = { NABIL: 'Nabil Bank Limited', NLIC: 'Nepal Life Insurance', HBL: 'Himalayan Bank Limited' }
const symbols = Object.keys(names)

describe('search', () => {
  it('finds a company by name', () => expect(searchShares('himal', symbols, names)).toEqual(['HBL']))
  it('puts code matches ahead of name matches', () => expect(searchShares('nab', symbols, names)[0]).toBe('NABIL'))
  it('does not search names for one or two letters', () => expect(searchShares('ba', symbols, names)).toEqual([]))
  it('finds nothing for nothing', () => expect(searchShares('  ', symbols, names)).toEqual([]))
})

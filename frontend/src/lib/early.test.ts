import { afterEach, describe, expect, it, vi } from 'vitest'
import { early } from './early'

afterEach(() => vi.unstubAllGlobals())

describe('the request index.html starts', () => {
  it('is used once, then requests go out as usual', async () => {
    vi.stubGlobal('window', { __early: { '/a': Promise.resolve('early') } })
    const request = vi.fn().mockResolvedValue('normal')
    await expect(early('/a', request)).resolves.toBe('early')
    await expect(early('/a', request)).resolves.toBe('normal')
    expect(request).toHaveBeenCalledTimes(1)
  })
  it('falls back when it failed', async () => {
    vi.stubGlobal('window', { __early: { '/a': Promise.resolve(null) } })
    await expect(early('/a', async () => 'normal')).resolves.toBe('normal')
  })
})

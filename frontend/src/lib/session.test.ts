import { describe, expect, it } from 'vitest'
import { sendEach, sessionEnded } from './session'

const failed = (status: number | undefined, token = 'a') => ({
  response: status ? { status } : undefined,
  config: { headers: { Authorization: `Bearer ${token}` } },
})

describe('when the sign-in is over', () => {
  it('ends on a 401 for the current token', () => expect(sessionEnded(failed(401), 'a')).toBe(true))
  it.each([
    ['the server cannot be reached', failed(undefined), 'a'],
    ['the server fails', failed(503), 'a'],
    ['the request used an older token', failed(401, 'old'), 'a'],
    ['nobody is signed in', failed(401), null],
  ])('does not end when %s', (_name, error, token) => expect(sessionEnded(error, token)).toBe(false))
})

describe('moving browser data into an account', () => {
  it('keeps back what did not arrive', async () => {
    const send = (s: string) => (s === 'BAD' ? Promise.reject(new Error('no')) : Promise.resolve())
    expect(await sendEach(['A', 'BAD', 'C'], send)).toEqual(['BAD'])
  })
})

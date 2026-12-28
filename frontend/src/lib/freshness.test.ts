import { describe, expect, it, vi } from 'vitest'
import { freshness } from './freshness'
import { api } from './api'
import { fetchStatus, type DataStatus } from './marketApi'

const status = (over: Partial<DataStatus>): DataStatus => ({
  healthy: true, problems: [], price_session: '2026-12-28', expected_session: '2026-12-28', ...over,
})

describe('how current the prices are', () => {
  it('says nothing when fresh, or before the first answer', () => {
    expect(freshness(status({}), false)).toBeNull()
    expect(freshness(null, false)).toBeNull()
  })
  // On a weekend the server expects Friday's session, so Friday's prices are current.
  it('says nothing over a weekend', () => {
    expect(freshness(status({ price_session: '2026-12-25', expected_session: '2026-12-25' }), false)).toBeNull()
  })
  it('does not call a holiday a fault', () => {
    const notice = freshness(status({ price_session: '2026-12-24', expected_session: '2026-12-25' }), false)
    expect(notice?.tone).toBe('quiet')
    expect(notice?.text).toContain('holiday')
  })
  it('warns when the server says prices have stopped updating', () => {
    const notice = freshness(status({ healthy: false, problems: ['market prices are not updating'], price_session: '2026-12-01' }), false)
    expect(notice?.tone).toBe('warning')
    expect(notice?.text).toContain('out of date')
  })
  it('ignores a signal-only problem', () => {
    expect(freshness(status({ healthy: false, problems: ['signal data is behind'] }), false)).toBeNull()
  })
  it('never implies prices are current when it could not check', () => {
    expect(freshness(null, true)?.text).toContain('Could not check')
    expect(freshness(status({}), true)?.text).toContain('Could not check')
  })
  it('warns when there are no prices at all', () => {
    expect(freshness(status({ price_session: null }), false)?.tone).toBe('warning')
  })
})

describe('asking the server', () => {
  it('reads a 503 as an answer and rejects other failures', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue({ data: status({ healthy: false }) })
    await expect(fetchStatus()).resolves.toMatchObject({ healthy: false })
    const accept = get.mock.calls[0][1]!.validateStatus!
    expect([accept(200), accept(503), accept(500), accept(404)]).toEqual([true, true, false, false])
    get.mockRejectedValue(new Error('Network Error'))
    await expect(fetchStatus()).rejects.toThrow('Network Error')
    get.mockRestore()
  })
})

import { describe, it, expect } from 'vitest'
import { syncWindowStart } from './sync-repository.processor'

describe('syncWindowStart', () => {
  it('takes all history on the first sync', () => {
    expect(syncWindowStart(null).toISOString()).toBe('2008-01-01T00:00:00.000Z')
  })

  it('starts at UTC midnight of the day before the last sync, so that day is fetched whole', () => {
    expect(syncWindowStart(new Date('2026-12-16T14:05:16Z')).toISOString()).toBe('2026-12-15T00:00:00.000Z')
    expect(syncWindowStart(new Date('2026-12-16T00:00:00Z')).toISOString()).toBe('2026-12-15T00:00:00.000Z')
    expect(syncWindowStart(new Date('2026-12-16T23:59:59Z')).toISOString()).toBe('2026-12-15T00:00:00.000Z')
  })
})

import { describe, expect, it } from 'vitest'
import { randomKey } from './keys'

describe('randomKey', () => {
  it('returns 12 lowercase hex characters by default', () => {
    for (let index = 0; index < 50; index++) {
      expect(randomKey()).toMatch(/^[0-9a-f]{12}$/)
    }
  })

  it('honors the length, odd and even', () => {
    expect(randomKey(1)).toMatch(/^[0-9a-f]{1}$/)
    expect(randomKey(7)).toMatch(/^[0-9a-f]{7}$/)
    expect(randomKey(32)).toMatch(/^[0-9a-f]{32}$/)
  })

  it('does not repeat across 1000 keys', () => {
    const keys = new Set(Array.from({ length: 1000 }, () => randomKey()))
    expect(keys.size).toBe(1000)
  })
})

import { describe, expect, it } from 'vitest'
import { claimKey, createKey, maxKeyAttempts, randomKey } from '../keys'

// Every file of `core/` as text, tests and the shared test helper excluded.
const sources = import.meta.glob<string>(['../**/*.ts', '!../**/*.test.ts'], {
  eager: true,
  import: 'default',
  query: '?raw'
})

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

describe('createKey', () => {
  it('is the default generator without options', () => {
    expect(createKey()).toMatch(/^[0-9a-f]{12}$/)
    expect(createKey({})).toMatch(/^[0-9a-f]{12}$/)
  })

  it('takes the answer of the generator it is given', () => {
    let count = 0
    const keyGenerator = () => `harry-${++count}`
    expect([createKey({ keyGenerator }), createKey({ keyGenerator })]).toEqual([
      'harry-1',
      'harry-2'
    ])
  })

  it('asks again for an empty answer, a non-string answer, and a taken key', () => {
    const answers: unknown[] = ['', 42, null, 'ron', 'ron', 'hermione']
    // The test feeds unusable answers on purpose.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const keyGenerator = () => answers.shift() as string
    expect(createKey({ keyGenerator }, new Set(['ron']))).toBe('hermione')
    expect(answers).toEqual([])
  })

  it('throws, naming the generator, after the 100th unusable answer', () => {
    let calls = 0
    const keyGenerator = () => {
      calls++
      return 'dobby'
    }
    expect(() => createKey({ keyGenerator }, new Set(['dobby']))).toThrow(/keyGenerator/)
    expect(calls).toBe(maxKeyAttempts)
    expect(maxKeyAttempts).toBe(100)
  })

  it('succeeds on the last attempt: the 100th answer is the first usable one', () => {
    let calls = 0
    const keyGenerator = () => (++calls < maxKeyAttempts ? 'dobby' : 'kreacher')
    expect(createKey({ keyGenerator }, new Set(['dobby']))).toBe('kreacher')
  })
})

describe('claimKey', () => {
  it('keeps a usable key and takes it', () => {
    const taken = new Set<string>()
    expect(claimKey(taken, 'stored', { keyGenerator: () => 'new' })).toBe('stored')
    expect(taken.has('stored')).toBe(true)
  })

  it('makes a new key for a missing, empty, non-string, or taken one', () => {
    let count = 0
    const options = { keyGenerator: () => `n${++count}` }
    const taken = new Set(['dup'])
    expect(claimKey(taken, undefined, options)).toBe('n1')
    expect(claimKey(taken, '', options)).toBe('n2')
    expect(claimKey(taken, 7, options)).toBe('n3')
    expect(claimKey(taken, 'dup', options)).toBe('n4')
    expect([...taken]).toEqual(['dup', 'n1', 'n2', 'n3', 'n4'])
  })

  it('never hands out a reserved key to a node that has none', () => {
    const answers = ['kept', 'kept', 'fresh']
    const key = claimKey(
      new Set(),
      null,
      { keyGenerator: () => answers.shift()! },
      new Set(['kept'])
    )
    expect(key).toBe('fresh')
  })
})

describe('the default generator', () => {
  it('is reached from keys.ts alone: no other core file calls randomKey', () => {
    const files = Object.keys(sources)
    expect(files.length).toBeGreaterThan(10)
    const callers = Object.entries(sources)
      .filter(([, text]) => /\brandomKey\s*\(/.test(text))
      .map(([path]) => path)
    expect(callers).toEqual(['../keys.ts'])
  })
})

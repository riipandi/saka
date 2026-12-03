/**
 * Same convention as `@portabletext/editor`'s default key generator: hex from `crypto`.
 * Since v0.3.0.
 */
export function randomKey(length = 12): string {
  const bytes = crypto.getRandomValues(new Uint8Array(Math.ceil(length / 2)))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, length)
}

/**
 * The option every core function that can create a node takes. The name is the one
 * `@portabletext/markdown`, `@portabletext/html`, and `@portabletext/repair` use for the same job.
 * Since v0.3.0.
 */
export interface PortextKeyOptions {
  /** Makes a PT `_key`; the default is 12 hex characters from `crypto`. */
  keyGenerator?: () => string
}

/** How many times a generator is asked before its keys are given up on. */
export const maxKeyAttempts = 100

/** Anything that can say whether a key is in use: a `Set`, or the union of two. */
export interface PortextKeyPool {
  has: (key: string) => boolean
}

/**
 * A new `_key`: a non-empty string that is not in `taken`. An unusable or taken answer is asked for
 * again, and after `maxKeyAttempts` the call throws, because writing a duplicate would break the
 * value. This is the only place in `core/` that reaches the default generator. Since v0.3.0.
 */
export function createKey(
  { keyGenerator }: PortextKeyOptions = {},
  taken?: PortextKeyPool
): string {
  const generate = keyGenerator ?? (() => randomKey())
  for (let attempt = 0; attempt < maxKeyAttempts; attempt++) {
    const key: unknown = generate()
    if (typeof key === 'string' && key !== '' && !taken?.has(key)) return key
  }
  throw new Error(
    `portext: keyGenerator gave no usable key in ${maxKeyAttempts} tries (an empty or non-string answer, or a key that is already taken)`
  )
}

/**
 * `key` when it is usable and no sibling in `taken` has it, else a new one; the result is added to
 * `taken`. A new key also avoids `reserved`, the keys the document already holds elsewhere: a key
 * that is stored is never given away to a node that has none, whatever order they come in.
 */
export function claimKey(
  taken: Set<string>,
  key: unknown,
  options?: PortextKeyOptions,
  reserved?: ReadonlySet<string>
): string {
  const claimed =
    typeof key === 'string' && key !== '' && !taken.has(key)
      ? key
      : createKey(options, {
          has: (candidate) => taken.has(candidate) || !!reserved?.has(candidate)
        })
  taken.add(claimed)
  return claimed
}

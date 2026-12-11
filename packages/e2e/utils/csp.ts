import type { Page } from '@playwright/test'

/** What a `securitypolicyviolation` event says: the rule that was broken and what it blocked. */
interface Violation {
  directive: string
  blocked: string
  source: string
}

const CSP_CONSOLE = /content[- ]security[- ]policy|refused to (?:load|execute|apply|connect|frame)/i

/**
 * Starts recording every Content-Security-Policy violation of `page`, from the first byte of each
 * document on: the browser's `securitypolicyviolation` events (an init script that stores them on
 * `window`, so an inline script the policy blocks is still seen) and the console errors the
 * engines print for the same thing. Call it before `page.goto`; `read()` returns one line per
 * violation, empty when the page broke no rule.
 */
export async function recordCspViolations(page: Page): Promise<{ read: () => Promise<string[]> }> {
  const consoleErrors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error' && CSP_CONSOLE.test(message.text())) {
      consoleErrors.push(`console: ${message.text()}`)
    }
  })
  await page.addInitScript(() => {
    const found: Violation[] = []
    Reflect.set(window, '__cspViolations', found)
    document.addEventListener(
      'securitypolicyviolation',
      (event) => {
        found.push({
          directive: event.effectiveDirective,
          blocked: event.blockedURI,
          source: event.sourceFile
        })
      },
      true
    )
  })
  return {
    read: async () => {
      const events = await page.evaluate<Violation[]>(() => Reflect.get(window, '__cspViolations'))
      return [
        ...events.map(
          (one) => `${one.directive} blocked ${one.blocked || 'inline'} (${one.source})`
        ),
        ...consoleErrors
      ]
    }
  }
}

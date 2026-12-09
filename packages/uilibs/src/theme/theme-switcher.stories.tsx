import { expect, userEvent, waitFor } from 'storybook/test'
import preview from '../../.storybook/preview'
import { pressUntil } from '../contracts/keyboard'
import { mediaRules } from '../contracts/motion'
import { ThemeSwitcher } from './theme-switcher'

const meta = preview.meta({
  title: 'Extra Components/ThemeSwitcher',
  component: ThemeSwitcher,
  parameters: { layout: 'centered' }
})

const icons = ['light', 'dark', 'system'] as const

function iconOf(root: HTMLElement, name: (typeof icons)[number]) {
  const icon = root.querySelector(`[data-icon="${name}"]`)
  if (!(icon instanceof HTMLElement)) throw new Error(`No ${name} icon`)
  return icon
}

/** The name of the button and each theme's name are `labels` entries, so the button speaks the page's language. */
export const Labels = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<ThemeSwitcher
  labels={{
    switch: 'Cast a spell',
    light: 'Lumos',
    dark: 'Nox',
    system: 'Follow the castle'
  }}
/>`
      }
    }
  },
  render: () => (
    <ThemeSwitcher
      labels={{
        switch: 'Cast a spell',
        light: 'Lumos',
        dark: 'Nox',
        system: 'Follow the castle'
      }}
    />
  ),
  play: async ({ canvas }) => {
    // The first state is `system`; the name never changes, the status does.
    const button = await canvas.findByRole('button', { name: 'Cast a spell' })
    await expect(canvas.getByRole('status')).toHaveTextContent('Follow the castle')
    await userEvent.click(button)
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('Lumos'))
    await userEvent.click(button)
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('Nox'))
    await expect(button).toHaveAccessibleDescription('Nox')
  }
})

/** A press switches to the next theme; the name stays and a live region says which theme is on. */
export const Default = meta.story({
  parameters: { docs: { source: { code: `<ThemeSwitcher />` } } },
  render: () => <ThemeSwitcher />,
  play: async ({ canvas, canvasElement }) => {
    // The cycle is light, dark, system. The first press leaves `system`.
    const steps = [
      ['System theme', 'system'],
      ['Light theme', 'light'],
      ['Dark theme', 'dark'],
      ['System theme', 'system']
    ] as const
    for (const [index, [status, icon]] of steps.entries()) {
      // One name through every state: a name that changed would drop the press from the reading.
      const button = await canvas.findByRole('button', { name: 'Switch theme' })
      await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent(status))
      await expect(button).toHaveAccessibleDescription(status)
      await expect(iconOf(button, icon)).toHaveAttribute('data-current')
      // Only the current icon shows once the transition has run.
      await waitFor(() => {
        const shown = icons.filter(
          (other) => getComputedStyle(iconOf(canvasElement, other)).opacity === '1'
        )
        if (shown.join() !== icon) throw new Error(`Shown icons: ${shown.join() || 'none'}`)
      })
      if (index < steps.length - 1) await userEvent.click(button)
    }
  }
})

/** The icons cross-fade and turn, and a user who asks for reduced motion gets the swap at once. */
export const Motion = meta.story({
  parameters: { docs: { source: { code: `<ThemeSwitcher />` } } },
  render: () => <ThemeSwitcher />,
  play: async ({ canvasElement }) => {
    const icon = iconOf(canvasElement, 'system')
    const style = getComputedStyle(icon)
    await expect(style.transitionProperty).toContain('opacity')
    await expect(style.transitionProperty).toContain('transform')
    // The hidden icon is turned and shrunk; the shown one is upright (the identity matrix).
    await expect(style.transform).toBe('matrix(1, 0, 0, 1, 0, 0)')
    await expect(getComputedStyle(iconOf(canvasElement, 'light')).transform).not.toBe(
      'matrix(1, 0, 0, 1, 0, 0)'
    )

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    await expect(style.transitionDuration).toBe(reduce ? '0s' : '0.2s')

    // Emulating the media feature is not possible from a play, so assert the shipped rule: under
    // `prefers-reduced-motion: reduce` the icon's transition lasts no time.
    const rules = mediaRules(icon, 'prefers-reduced-motion')
    await expect(rules.length).toBeGreaterThan(0)
    await expect(rules.some((rule) => rule.style.transitionDuration === '0s')).toBe(true)
  }
})

/** Tab reaches the button, and Enter and Space each switch to the next theme. */
export const Keyboard = meta.story({
  render: () => <ThemeSwitcher />,
  play: async ({ canvas }) => {
    // The first state is `system`; the cycle is light, dark, system.
    const button = await canvas.findByRole('button', { name: 'Switch theme' })
    const status = () => canvas.getByRole('status')

    await pressUntil('{Tab}', () => expect(button).toHaveFocus(), {
      when: () => document.activeElement !== button
    })

    // Enter leaves `system` for light, and the live region says so.
    await pressUntil('{Enter}', () => expect(status()).toHaveTextContent('Light theme'), {
      when: () => status().textContent !== 'Light theme'
    })
    await expect(button).toHaveFocus()

    // Space does the same: light to dark.
    await pressUntil(' ', () => expect(status()).toHaveTextContent('Dark theme'), {
      when: () => status().textContent !== 'Dark theme'
    })
    await expect(button).toHaveFocus()
  }
})

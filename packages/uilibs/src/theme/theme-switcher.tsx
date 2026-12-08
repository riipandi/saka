import { Monitor, Moon, Sun } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import { Button } from '../base/button'
import type { Glyph } from '../styles/types'
import { visuallyHidden } from '../styles/utils.stylex'
import { useTheme } from './theme'
import { themeSwitcherStyles as s } from './theme-switcher.stylex'

const cycle: Record<string, string> = { light: 'dark', dark: 'system', system: 'light' }

/** What the switcher says: one name for its button, and the theme in use. */
export interface ThemeSwitcherLabels {
  /** Name of the button, the same in every state. Defaults to `Switch theme`. Since v0.12.0. */
  switch: string
  /** The theme in use while it is light; read as the button's description and said after a press. Defaults to `Light theme`. */
  light: string
  /** The theme in use while it is dark. Defaults to `Dark theme`. */
  dark: string
  /** The theme in use while it follows the system. Defaults to `System theme`. */
  system: string
}

const defaultLabels: ThemeSwitcherLabels = {
  switch: 'Switch theme',
  light: 'Light theme',
  dark: 'Dark theme',
  system: 'System theme'
}

const icons = { light: Sun, dark: Moon, system: Monitor } as const
const iconNames = ['light', 'dark', 'system'] as const

/**
 * The three theme icons, stacked: the current one turns in and fades up while the last one turns
 * out and fades away. It reads the theme itself, so `Button` gets one stable glyph and the icons
 * keep their elements across a switch, which is what lets the transition run.
 */
const ThemeGlyph: Glyph = ({ size = 16, ...props }) => {
  const { theme } = useTheme()
  const current = theme === 'light' || theme === 'dark' ? theme : 'system'
  return (
    <span aria-hidden='true' {...stylex.props(s.glyph(size))}>
      {iconNames.map((name) => {
        const Icon = icons[name]
        return (
          <span
            key={name}
            data-icon={name}
            data-current={name === current ? '' : undefined}
            {...stylex.props(s.icon, name === current ? s.shown : s.hidden)}
          >
            <Icon size={size} {...props} />
          </span>
        )
      })}
    </span>
  )
}

export function ThemeSwitcher({ labels }: { labels?: Partial<ThemeSwitcherLabels> }) {
  const { theme, setTheme } = useTheme()
  const current = theme ?? 'system'
  const names = { ...defaultLabels, ...labels }
  const inUse = names[current === 'light' || current === 'dark' ? current : 'system']

  // One name, so focus and the name survive a press; the live region says what the press did.
  return (
    <>
      <Button
        variant='ghost'
        icon={ThemeGlyph}
        onClick={() => setTheme(cycle[current] ?? 'light')}
        aria-label={names.switch}
        aria-description={inUse}
      />
      <span role='status' {...stylex.props(visuallyHidden.root)}>
        {inUse}
      </span>
    </>
  )
}

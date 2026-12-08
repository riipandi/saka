import type { ThemeBootOptions } from 'uilibs/theme/theme-boot'

/**
 * The options the root `ThemeProvider` and the shell's boot script (`app/theme-boot.ts`) share, so
 * the first frame and the mounted app read the same storage and write the same attribute.
 */
export const themeConfig = {
  attribute: 'data-theme',
  defaultTheme: 'system'
} as const satisfies ThemeBootOptions

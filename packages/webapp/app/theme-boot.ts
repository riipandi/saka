import { bootTheme } from 'uilibs/theme/theme-boot'
import { themeConfig } from './libraries/theme'

// Built on its own into `theme-boot.js` (`scripts/theme-boot.ts`), not loaded by the entry: the
// server inlines it in the document head so the theme is on `<html>` before any stylesheet paints.
bootTheme(themeConfig)

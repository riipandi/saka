import { build, type Plugin, type PluginOption } from 'vite'

/**
 * Emits `theme-boot.js` beside the SPA: `entry` bundled as a classic script with its StyleX imports
 * compiled, so the dark theme's class names are the ones the app's stylesheet defines. The server
 * inlines the file in the document head (`apps/server/src/transport/spa.rs`). It is a separate
 * build because the script must stand alone, with no import of a shared chunk.
 */
export function themeBoot(options: { entry: string; plugins: () => PluginOption[] }): Plugin {
  return {
    name: 'theme-boot',
    apply: 'build',
    async generateBundle() {
      const result = await build({
        configFile: false,
        logLevel: 'silent',
        plugins: options.plugins(),
        resolve: { tsconfigPaths: true },
        build: {
          write: false,
          copyPublicDir: false,
          modulePreload: false,
          rolldownOptions: {
            input: options.entry,
            output: { format: 'iife', entryFileNames: 'theme-boot.js', codeSplitting: false }
          }
        }
      })
      const outputs = (Array.isArray(result) ? result : [result]).flatMap((one) =>
        'output' in one ? one.output : []
      )
      const chunk = outputs.find((file) => file.type === 'chunk' && file.isEntry)
      if (chunk?.type !== 'chunk') throw new Error('the theme boot build produced no script')
      this.emitFile({ type: 'asset', fileName: 'theme-boot.js', source: chunk.code })
    }
  }
}

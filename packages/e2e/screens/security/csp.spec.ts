import { expect, test } from '../../fixtures/test.ts'
import { recordCspViolations } from '../../utils/csp.ts'
import { allRoutes } from '../../utils/routes.ts'

// The server enforces a Content-Security-Policy on the app document (`apps/server/src/transport/
// security.rs`). Every page, in both color schemes and in every engine, must load and run without
// one violation: a blocked font, style, script, or connection would only show in a browser console.
test.describe('content security policy', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(colorScheme, () => {
      test.use({ colorScheme })

      for (const path of allRoutes) {
        test(`${path} breaks no rule`, async ({ page }) => {
          const violations = await recordCspViolations(page)
          const response = await page.goto(path)
          await page.waitForLoadState('networkidle')

          expect(response?.headers()['content-security-policy']).toContain("default-src 'self'")
          expect(await violations.read()).toEqual([])
        })
      }
    })
  }

  // The sweep above only proves something if a violation would show up in it.
  test('an inline script the policy does not allow is reported and does not run', async ({
    page
  }) => {
    const violations = await recordCspViolations(page)
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    await page.evaluate(() => {
      const script = document.createElement('script')
      script.textContent = 'window.injected = true'
      document.head.append(script)
    })

    expect(await page.evaluate(() => Reflect.get(window, 'injected'))).toBeUndefined()
    const reported = await violations.read()
    expect(reported.length).toBeGreaterThan(0)
    expect(reported.join('\n')).toMatch(/script-src/)
  })

  // What Portext renders into a page: an image from any HTTPS host, a FileUpload preview as a
  // `blob:` URL, and a frame for each embed provider. No route renders them yet, so the page
  // gets the same elements the editor and the viewer create.
  test('the hosts Portext embeds and the images it shows are allowed', async ({ page }) => {
    await page.route(/^https:\/\//, (route) =>
      route.fulfill({ contentType: 'text/html', body: '<p>Gringotts</p>' })
    )
    const violations = await recordCspViolations(page)
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    await page.evaluate(async () => {
      const urls = [
        'https://www.youtube.com/embed/aqz-KE-bpKQ',
        'https://player.vimeo.com/video/76979871',
        'https://platform.twitter.com/embed/Tweet.html?id=1',
        'https://codepen.io/dan/embed/brown',
        'https://www.figma.com/embed?embed_host=portext'
      ]
      for (const src of urls) {
        const frame = document.createElement('iframe')
        frame.src = src
        frame.sandbox.add('allow-scripts', 'allow-same-origin')
        document.body.append(frame)
      }
      const image = new Image()
      image.src = 'https://images.example/owl.png'
      document.body.append(image)
      const blob = new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>'], {
        type: 'image/svg+xml'
      })
      const preview = new Image()
      preview.src = URL.createObjectURL(blob)
      document.body.append(preview)
      await new Promise((resolve) => setTimeout(resolve, 500))
    })

    expect(await violations.read()).toEqual([])
  })

  test('a frame from any other host is refused', async ({ page }) => {
    const violations = await recordCspViolations(page)
    await page.goto('/')
    await page.waitForLoadState('networkidle')

    await page.evaluate(async () => {
      const frame = document.createElement('iframe')
      frame.src = 'https://hogwarts.example/embed'
      document.body.append(frame)
      await new Promise((resolve) => setTimeout(resolve, 500))
    })

    expect((await violations.read()).join('\n')).toMatch(/frame-src/)
  })
})

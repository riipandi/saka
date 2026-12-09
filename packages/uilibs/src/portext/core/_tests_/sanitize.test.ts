import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildSnippetSrcdoc,
  readSnippetHeight,
  sanitizeInlineHtml,
  snippetContentSecurityPolicy,
  snippetMaxHeight
} from '../sanitize'

// Written from the threat, not read from the implementation: the tags a result may hold.
const allowedTags = new Set(
  (
    'a abbr address article aside b blockquote br caption cite code dd del details div dl dt em ' +
    'figcaption figure footer h1 h2 h3 h4 h5 h6 header hr i img ins kbd li mark ol p pre q s samp ' +
    'section small span strong sub summary sup table tbody td tfoot th thead time tr u ul var wbr ' +
    'iframe'
  ).split(' ')
)

/**
 * What every result must satisfy: parsed the way a page parses an `innerHTML`, the output holds
 * only the tags above, no attribute that runs or loads (`on*`, `style`, `srcset`, `class`, `id`),
 * no URL that could run code, and the only iframes are the rebuilt YouTube and Vimeo players.
 */
function expectSafe(output: string) {
  const host = document.createElement('div')
  host.innerHTML = output
  for (const element of host.querySelectorAll('*')) {
    const tag = element.localName
    expect(allowedTags.has(tag), `<${tag}> in ${output}`).toBe(true)
    expect(element.namespaceURI).toBe('http://www.w3.org/1999/xhtml')
    for (const { name, value } of element.attributes) {
      expect(name.startsWith('on'), `${name} in ${output}`).toBe(false)
      expect([
        'style',
        'srcset',
        'class',
        'id',
        'formaction',
        'srcdoc',
        'xlink:href'
      ]).not.toContain(name)
      if (name === 'href' || name === 'src') {
        expect(value.trim().toLowerCase(), `${name} in ${output}`).not.toMatch(
          /^(?:javascript|data|vbscript|blob|file):/
        )
      }
    }
    if (tag === 'iframe') {
      expect(element.getAttribute('src')).toMatch(
        /^https:\/\/(?:www\.youtube\.com\/embed\/[\w-]+|player\.vimeo\.com\/video\/\d+(?:\?h=[0-9a-f]+)?)$/
      )
      expect(element.getAttribute('sandbox')).toBe('allow-scripts allow-same-origin allow-popups')
    }
  }
}

const clean = (html: string) => {
  const output = sanitizeInlineHtml(html)
  expectSafe(output)
  // Written out and read again, the result is the same: nothing in it can mutate.
  expect(sanitizeInlineHtml(output)).toBe(output)
  return output
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('sanitizeInlineHtml: what is removed', () => {
  it('drops the event handler of an image and keeps the image', () => {
    expect(clean('<img src=x onerror=alert(1)>')).toBe(
      '<img src="x" loading="lazy" referrerpolicy="no-referrer">'
    )
    expect(clean('<IMG SRC=x ONERROR=alert(1)>')).toBe(
      '<img src="x" loading="lazy" referrerpolicy="no-referrer">'
    )
    // The parser reads an unquoted value up to the next space: this is one relative URL.
    expect(clean('<img/src=x/onerror=alert(1)>')).toBe(
      '<img src="x/onerror=alert(1)" loading="lazy" referrerpolicy="no-referrer">'
    )
  })

  it('drops a javascript: link in any case, keeping the text', () => {
    expect(clean('<a href="JaVaScRiPt:alert(1)">Rose Line</a>')).toBe('<a>Rose Line</a>')
    expect(clean('<a href="  javascript:alert(1)">x</a>')).toBe('<a>x</a>')
    expect(clean('<a href="\njavascript:alert(1)">x</a>')).toBe('<a>x</a>')
    expect(clean('<a href="\u0001javascript:alert(1)">x</a>')).toBe('<a>x</a>')
    expect(clean('<a href="jav\tascript:alert(1)">x</a>')).toBe('<a>x</a>')
    expect(clean('<a href="vbscript:msgbox(1)">x</a>')).toBe('<a>x</a>')
    expect(clean('<a href="data:text/html,<script>alert(1)</script>">x</a>')).toBe('<a>x</a>')
  })

  it('drops a javascript: link written with entities, decoded before it is read', () => {
    expect(clean('<a href="&#106;avascript&colon;alert(1)">x</a>')).toBe('<a>x</a>')
    expect(clean('<a href="&#x6A;&#x61;vascript:alert(1)">x</a>')).toBe('<a>x</a>')
    expect(clean('<a href="javascript&#58;alert(1)">x</a>')).toBe('<a>x</a>')
    expect(clean('<a href="&#0000106avascript:alert(1)">x</a>')).toBe('<a>x</a>')
  })

  it('drops a script, an SVG with one, and every SVG or MathML element', () => {
    expect(clean('<p>a</p><script>alert(1)</script><p>b</p>')).toBe('<p>a</p><p>b</p>')
    expect(clean('<svg><script>alert(1)</script></svg>')).toBe('')
    expect(clean('<svg onload=alert(1)><circle r=5></circle></svg>')).toBe('')
    expect(clean('<svg><a xlink:href="javascript:alert(1)"><text>x</text></a></svg>')).toBe('')
    expect(clean('<math><mi xlink:href="javascript:alert(1)">x</mi></math>')).toBe('')
    expect(clean('<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>')).toBe('')
  })

  it('drops mutation-XSS payloads: noscript, nested style, form and template', () => {
    // A leading noscript belongs to the head, so its `<p>` reaches the body: the payload is then
    // only the text of an attribute, and no `<img>` and no noscript is left to be re-parsed.
    const noscript = clean(
      '<noscript><p title="</noscript><img src=x onerror=alert(1)>"></noscript>'
    )
    const host = document.createElement('div')
    host.innerHTML = noscript
    expect(host.querySelector('img, noscript')).toBeNull()
    expect(clean('<p>a</p><noscript><img src=x onerror=alert(1)></noscript><p>b</p>')).toBe(
      '<p>a</p><p>b</p>'
    )
    expect(
      clean('<form><math><mtext></form><form><mglyph><style></math><img src=x onerror=alert(1)>')
    ).not.toMatch(/onerror|<style/)
    expect(clean('<svg></p><style><a id="</style><img src=1 onerror=alert(1)>">')).not.toMatch(
      /onerror/
    )
    expect(clean('<style><style/><img src=x onerror=alert(1)>')).not.toMatch(/onerror/)
    expect(clean('<template><img src=x onerror=alert(1)></template>')).toBe('')
    expect(clean('<table><svg><style></svg><img src=x onerror=alert(1)>')).not.toMatch(/onerror/)
    expect(clean('<p><noscript></p><img src=x onerror=alert(1)></noscript>')).not.toMatch(/onerror/)
  })

  it('drops an iframe that is not a YouTube or Vimeo player, whatever it points at', () => {
    for (const html of [
      '<iframe src="https://evil.example/"></iframe>',
      '<iframe src="javascript:alert(1)"></iframe>',
      '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
      '<iframe src="data:text/html,<script>alert(1)</script>"></iframe>',
      '<iframe></iframe>',
      '<iframe src="https://www.youtube.com.evil.example/embed/hiDaVinci1"></iframe>',
      '<iframe src="https://evil.example/embed/hiDaVinci1?u=https://www.youtube.com/embed/a"></iframe>',
      '<iframe src="https://user:pw@www.youtube.com/embed/hiDaVinci1"></iframe>',
      '<iframe src="https://x.com/hogwarts/status/123456"></iframe>',
      '<iframe src="https://codepen.io/hermione/pen/AbCdEf"></iframe>'
    ]) {
      expect(clean(html), html).toBe('')
    }
  })

  it('unwraps a form and its controls, keeping the text, and drops what loads', () => {
    expect(
      clean(
        '<form action="https://evil.example"><input name=x><button>Send</button><b>kept</b></form>'
      )
    ).toBe('Send<b>kept</b>')
    expect(
      clean(
        '<p>a<base href="https://evil.example/"><meta http-equiv="refresh" content="0;url=https://evil.example">b</p>'
      )
    ).toBe('<p>ab</p>')
    expect(clean('<link rel="stylesheet" href="//evil.example/x.css"><p>ok</p>')).toBe('<p>ok</p>')
    expect(
      clean('<object data="x.swf"></object><embed src="x.swf"><applet code="X"></applet>')
    ).toBe('')
    expect(clean('<textarea>t</textarea><select><option>o</option></select><title>t</title>')).toBe(
      ''
    )
  })

  it('drops style, class, id, srcset, and every handler, keeping the element', () => {
    expect(
      clean(
        '<p style="background:url(javascript:alert(1))" class="x" id="y" onclick="alert(1)" title="Hogwarts">text</p>'
      )
    ).toBe('<p title="Hogwarts">text</p>')
    expect(clean('<style>p { color: red }</style><p>kept</p>')).toBe('<p>kept</p>')
    expect(
      clean(
        '<img src="https://example.com/p.png" srcset="https://evil.example/a.png 2x" alt="Pyramid" width="640" height="x" class="big">'
      )
    ).toBe(
      '<img src="https://example.com/p.png" alt="Pyramid" width="640" loading="lazy" referrerpolicy="no-referrer">'
    )
  })

  it('drops the source of an image that is not http, https, or relative', () => {
    expect(clean('<img src="data:image/svg+xml,<svg onload=alert(1)>">')).toBe(
      '<img loading="lazy" referrerpolicy="no-referrer">'
    )
    expect(clean('<img src="javascript:alert(1)">')).toBe(
      '<img loading="lazy" referrerpolicy="no-referrer">'
    )
    expect(clean('<img src="blob:https://example.com/1">')).toBe(
      '<img loading="lazy" referrerpolicy="no-referrer">'
    )
  })

  it('drops comments and keeps text as text', () => {
    expect(clean('<!-- <script>alert(1)</script> --><p>1 &lt; 2 &amp; "3"</p>')).toBe(
      '<p>1 &lt; 2 &amp; "3"</p>'
    )
    expect(clean('<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>')).toBe(
      '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'
    )
    expect(clean('Hello <3')).toBe('Hello &lt;3')
  })

  it('survives a very deep nesting and an empty string', () => {
    expect(() => clean(`${'<div>'.repeat(5000)}<script>alert(1)</script>`)).not.toThrow()
    expect(sanitizeInlineHtml('')).toBe('')
  })

  it('falls back to the text of the page when its own output would parse to something else', () => {
    // A parser that reads the cleaned markup differently the second time, as a mutation does:
    // that markup is not to be trusted, so the result is the escaped text of the first parse.
    // oxlint-disable-next-line typescript/unbound-method -- called with `.call(this, …)` below
    const parse = DOMParser.prototype.parseFromString
    let calls = 0
    vi.spyOn(DOMParser.prototype, 'parseFromString').mockImplementation(function (
      this: DOMParser,
      html,
      type
    ) {
      calls++
      return parse.call(this, calls === 2 ? '<p><b>changed</b></p>' : html, type)
    })
    expect(sanitizeInlineHtml('<p>Hogwarts <i>x</i> &amp; 1 < 2</p>')).toBe(
      'Hogwarts x &amp; 1 &lt; 2'
    )
    expect(calls).toBe(3)
    vi.restoreAllMocks()
  })

  it('is the empty string without a DOMParser (server rendering)', () => {
    vi.stubGlobal('DOMParser', undefined)
    expect(sanitizeInlineHtml('<p>Hogwarts</p>')).toBe('')
  })
})

describe('sanitizeInlineHtml: what is kept', () => {
  it('keeps text-level and block markup, with its safe attributes', () => {
    expect(
      clean(
        '<h2>The Louvre</h2><p>Robert <strong>Langdon</strong> met <a href="https://example.com/a" target="_blank" title="Dan Brown">Sophie</a>.</p><ul><li>Opus Dei</li></ul>'
      )
    ).toBe(
      '<h2>The Louvre</h2><p>Robert <strong>Langdon</strong> met <a href="https://example.com/a" title="Dan Brown" target="_blank" rel="noopener noreferrer">Sophie</a>.</p><ul><li>Opus Dei</li></ul>'
    )
  })

  it('keeps tables, with their spans and scopes', () => {
    expect(
      clean(
        '<table><thead><tr><th scope="col">House</th></tr></thead><tbody><tr><td colspan="2" onclick="x()">Gryffindor</td></tr></tbody></table>'
      )
    ).toBe(
      '<table><thead><tr><th scope="col">House</th></tr></thead><tbody><tr><td colspan="2">Gryffindor</td></tr></tbody></table>'
    )
  })

  it('keeps a link target only as _blank, with rel, and a relative or mailto link', () => {
    expect(clean('<a href="https://example.com" target="_self">x</a>')).toBe(
      '<a href="https://example.com">x</a>'
    )
    expect(clean('<a href="https://example.com" target="_BLANK">x</a>')).toBe(
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer">x</a>'
    )
    expect(clean('<a href="/chapters/1">x</a><a href="mailto:rl@example.com">y</a>')).toBe(
      '<a href="/chapters/1">x</a><a href="mailto:rl@example.com">y</a>'
    )
  })

  it('keeps details with open, and a language and direction', () => {
    expect(clean('<details open><summary>Hint</summary>Look up.</details>')).toBe(
      '<details open=""><summary>Hint</summary>Look up.</details>'
    )
    expect(clean('<p lang="fr" dir="rtl" xml:lang="fr" dir="evil">Le Louvre</p>')).toBe(
      '<p lang="fr" dir="rtl">Le Louvre</p>'
    )
  })

  it('rebuilds a YouTube or Vimeo player with the embed sandbox and referrer policy', () => {
    const youtube =
      '<iframe src="https://www.youtube.com/embed/hiDaVinci1" sandbox="allow-top-navigation" srcdoc="<b>" onload="x()" width="9999" title="The Louvre"></iframe>'
    expect(clean(youtube)).toBe(
      '<iframe src="https://www.youtube.com/embed/hiDaVinci1" sandbox="allow-scripts allow-same-origin allow-popups" referrerpolicy="strict-origin-when-cross-origin" loading="lazy" title="The Louvre" allowfullscreen=""></iframe>'
    )
    // A page URL becomes the player URL, so the page of a video is as good as its player.
    expect(clean('<iframe src="https://vimeo.com/76979871"></iframe>')).toBe(
      '<iframe src="https://player.vimeo.com/video/76979871" sandbox="allow-scripts allow-same-origin allow-popups" referrerpolicy="strict-origin-when-cross-origin" loading="lazy" title="Embedded video" allowfullscreen=""></iframe>'
    )
    expect(clean('<iframe src="https://youtu.be/hiDaVinci1"><script>x</script></iframe>')).toMatch(
      /^<iframe src="https:\/\/www\.youtube\.com\/embed\/hiDaVinci1" [^>]*><\/iframe>$/
    )
  })

  it('keeps the text of an unknown tag and drops the tag', () => {
    expect(clean('<center><font color=red>Hogwarts</font></center>')).toBe('Hogwarts')
    expect(clean('<custom-element onclick=x()>Dobby</custom-element>')).toBe('Dobby')
  })
})

describe('buildSnippetSrcdoc', () => {
  const code = {
    html: '<h2 id="hall">The Great Hall</h2>',
    css: 'h2 { color: darkred }',
    js: "document.getElementById('hall').append('!')"
  }

  it('is a standards-mode document with the content security policy first', () => {
    const doc = buildSnippetSrcdoc(code)
    expect(doc.startsWith('<!doctype html><html><head><meta charset="utf-8">')).toBe(true)
    const policy = `<meta http-equiv="Content-Security-Policy" content="${snippetContentSecurityPolicy}">`
    expect(doc).toContain(policy)
    expect(snippetContentSecurityPolicy).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src https: data:; font-src https: data:; base-uri 'none'; form-action 'none'"
    )
    // Before anything of the author's, and before the script that reports the height.
    const at = (text: string) => doc.indexOf(text)
    expect(at(policy)).toBeLessThan(at('<script>'))
    expect(at('<script>')).toBeLessThan(at(code.css))
    expect(at(code.css)).toBeLessThan(at(code.html))
    expect(at(code.html)).toBeLessThan(at(code.js))
  })

  it('pins the frame to a light color scheme before the author css, which can still change it', () => {
    const doc = buildSnippetSrcdoc(code)
    const scheme = '<meta name="color-scheme" content="light">'
    expect(doc).toContain(scheme)
    expect(doc.indexOf(scheme)).toBeLessThan(doc.indexOf(code.css))
  })

  it('holds the html as written, the css in a style, and the js in the last script', () => {
    const doc = buildSnippetSrcdoc(code)
    expect(doc).toContain(`<style>${code.css}</style>`)
    expect(doc).toContain(code.html)
    expect(doc.endsWith(`<script>${code.js}</script></body></html>`)).toBe(true)
  })

  it('does not let the css or the js end its element early', () => {
    const doc = buildSnippetSrcdoc({
      html: '',
      css: 'a::after { content: "</style><img src=x onerror=1>" } /* </STYLE> */',
      js: "console.log('</script><img src=x onerror=1>', '</SCRIPT>')"
    })
    expect(doc).toContain('content: "<\\/style><img src=x onerror=1>"')
    expect(doc).toContain("'<\\/script><img src=x onerror=1>', '<\\/SCRIPT>'")
    // The reporter and the author's script close once each, the style once.
    expect(doc.match(/<\/script>/gi)).toHaveLength(2)
    expect(doc.match(/<\/style>/gi)).toHaveLength(1)
  })

  it('works with nothing to show', () => {
    const doc = buildSnippetSrcdoc({ html: '', css: '', js: '' })
    expect(doc).toContain('<style></style>')
    expect(doc.endsWith('<script></script></body></html>')).toBe(true)
  })
})

const message = (height: unknown) => ({ type: 'portext-snippet-height', height })

describe('readSnippetHeight', () => {
  it('reads a whole number of pixels from 0 to the maximum', () => {
    expect(readSnippetHeight(message(120))).toBe(120)
    expect(readSnippetHeight(message(120.2))).toBe(121)
    expect(readSnippetHeight(message(0))).toBe(0)
    expect(readSnippetHeight(message(-40))).toBe(0)
    expect(readSnippetHeight(message(1999.5))).toBe(snippetMaxHeight)
    expect(readSnippetHeight(message(5_000_000))).toBe(2000)
    expect(snippetMaxHeight).toBe(2000)
  })

  it('refuses whatever the frame could send that is not that number', () => {
    for (const data of [
      message('120'),
      message(Number.NaN),
      message(Number.POSITIVE_INFINITY),
      message(null),
      message(undefined),
      message([120]),
      { type: 'other', height: 120 },
      { height: 120 },
      [120],
      '120',
      120,
      null,
      undefined
    ]) {
      expect(readSnippetHeight(data), JSON.stringify(data)).toBeNull()
    }
  })
})

const isProbe = (data: unknown) =>
  typeof data === 'object' && data !== null && 'type' in data && data.type === 'probe'
const probeResult = (data: unknown): Record<string, string> =>
  typeof data === 'object' && data !== null && 'result' in data
    ? // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the probe sends strings
      (data.result as Record<string, string>)
    : {}

describe('the sandbox around a snippet', () => {
  const frames: HTMLIFrameElement[] = []
  afterEach(() => {
    for (const frame of frames.splice(0)) frame.remove()
  })

  /** Mounts the frame the host mounts: `sandbox='allow-scripts'` and nothing else. */
  function mount(code: { html: string; css: string; js: string }) {
    const frame = document.createElement('iframe')
    frame.setAttribute('sandbox', 'allow-scripts')
    frame.srcdoc = buildSnippetSrcdoc(code)
    const received: Array<{ source: MessageEventSource | null; data: unknown }> = []
    const listen = (event: MessageEvent) =>
      received.push({ source: event.source, data: event.data })
    window.addEventListener('message', listen)
    document.body.append(frame)
    frames.push(frame)
    return { frame, received, stop: () => window.removeEventListener('message', listen) }
  }

  it('reports the height of its content, from its own window', async () => {
    const { frame, received, stop } = mount({
      html: '<div style="height: 300px"></div>',
      css: '',
      js: ''
    })
    await vi.waitFor(() =>
      expect(received.some(({ data }) => readSnippetHeight(data) !== null)).toBe(true)
    )
    stop()
    const heights = received
      .filter(({ source }) => source === frame.contentWindow)
      .map(({ data }) => readSnippetHeight(data))
    expect(heights.length).toBeGreaterThan(0)
    // 300px of content and the 8px margins of the body: never the height of the frame.
    expect(heights.at(-1)).toBeGreaterThanOrEqual(300)
    expect(heights.at(-1)).toBeLessThanOrEqual(320)
  })

  it('has an opaque origin: no cookies, storage, or access to the page', async () => {
    // A cookie of the page itself: an opaque origin must not see it, whatever the engine reports.
    document.cookie = 'portext_probe=1; path=/'
    const probe = `
      var result = {}
      try { result.storage = String(localStorage.length) } catch (error) { result.storage = error.name }
      try { result.cookie = document.cookie.indexOf('portext_probe') === -1 ? 'hidden' : 'leaked' } catch (error) { result.cookie = 'hidden' }
      try { result.parent = String(parent.document.title) } catch (error) { result.parent = error.name }
      try { result.top = String(top.location.href) } catch (error) { result.top = error.name }
      result.origin = String(location.origin)
      parent.postMessage({ type: 'probe', result: result }, '*')`
    const { frame, received, stop } = mount({ html: '', css: '', js: probe })
    try {
      await vi.waitFor(() => expect(received.some(({ data }) => isProbe(data))).toBe(true))
    } finally {
      stop()
      document.cookie = 'portext_probe=; path=/; max-age=0'
    }
    const reply = received.find(({ data }) => isProbe(data))!
    expect(reply.source).toBe(frame.contentWindow)
    // Chromium and Firefox throw on `document.cookie` in an opaque origin and WebKit reads an
    // empty jar; either way the page's cookie must stay hidden, so the probe reports `hidden`.
    expect(probeResult(reply.data)).toEqual({
      storage: 'SecurityError',
      cookie: 'hidden',
      parent: 'SecurityError',
      top: 'SecurityError',
      origin: 'null'
    })
  })

  it('cannot reach the network or open a window, whatever its code does', async () => {
    const probe = `
      var result = {}
      var done = function () { parent.postMessage({ type: 'probe', result: result }, '*') }
      // Chromium and WebKit return null for a blocked popup; Firefox throws InvalidAccessError.
      try { result.popup = String(window.open('https://example.com/') === null) } catch (error) { result.popup = 'true' }
      fetch('https://example.com/').then(
        function () { result.fetch = 'loaded' },
        function () { result.fetch = 'blocked' }
      ).then(function () {
        var image = new Image()
        image.onload = function () { result.http = 'loaded'; done() }
        image.onerror = function () { result.http = 'blocked'; done() }
        image.src = 'http://example.com/pixel.png'
      })`
    const { received, stop } = mount({ html: '', css: '', js: probe })
    await vi.waitFor(() => expect(received.some(({ data }) => isProbe(data))).toBe(true))
    stop()
    const result = probeResult(received.find(({ data }) => isProbe(data))!.data)
    expect(result).toMatchObject({ popup: 'true', fetch: 'blocked', http: 'blocked' })
  })
})

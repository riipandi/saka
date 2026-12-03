import { afterEach, describe, expect, it } from 'vitest'
import { focusZoomOffenders } from '../focus-zoom'

const cleanups: Array<() => void> = []

function mount(html: string, css = '') {
  const host = document.createElement('div')
  host.innerHTML = html
  document.body.append(host)
  const sheet = document.createElement('style')
  sheet.textContent = css
  document.head.append(sheet)
  cleanups.push(() => {
    host.remove()
    sheet.remove()
  })
  return host
}

afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
})

describe('focusZoomOffenders', () => {
  it('flags a text field under 16 px', () => {
    const host = mount('<input id="owl" aria-label="Hedwig" style="font-size: 14px">')
    expect(focusZoomOffenders(host)).toHaveLength(1)
    expect(focusZoomOffenders(host)[0]).toContain('14px')
  })

  it('passes a text field at 16 px', () => {
    const host = mount('<input aria-label="Hedwig" style="font-size: 16px">')
    expect(focusZoomOffenders(host)).toEqual([])
  })

  it('reads the size a coarse pointer rule sets, not the desktop size', () => {
    const host = mount(
      '<input class="wand" aria-label="Hedwig">',
      '.wand{font-size:14px}@media (pointer: coarse){.wand{font-size:1rem}}'
    )
    expect(focusZoomOffenders(host)).toEqual([])
  })

  it('follows a field that inherits its size from a parent with a coarse pointer rule', () => {
    const host = mount(
      '<div class="spell"><input aria-label="Hedwig" style="font-size: inherit"></div>',
      '.spell{font-size:14px}@media (pointer: coarse){.spell{font-size:1rem}}'
    )
    expect(focusZoomOffenders(host)).toEqual([])
    const plain = mount(
      '<div style="font-size: 14px"><input aria-label="Hedwig" style="font-size: inherit"></div>'
    )
    expect(focusZoomOffenders(plain)).toHaveLength(1)
  })

  it('flags a coarse pointer rule that stays under 16 px', () => {
    const host = mount(
      '<textarea class="wand" aria-label="Hedwig"></textarea>',
      '.wand{font-size:16px}@media (pointer: coarse){.wand{font-size:0.875rem}}'
    )
    expect(focusZoomOffenders(host)).toHaveLength(1)
  })

  it('flags an editable region and a textarea, and skips what takes no text', () => {
    const host = mount(`
      <div contenteditable="true" style="font-size: 14px">Dumbledore</div>
      <textarea aria-label="Hedwig" style="font-size: 14px"></textarea>
      <input type="checkbox" aria-label="Owl" style="font-size: 14px">
      <div contenteditable="false" style="font-size: 14px">Fawkes</div>`)
    expect(focusZoomOffenders(host)).toHaveLength(2)
  })

  it('skips a hidden input', () => {
    const host = mount(`
      <input type="hidden" value="Hogwarts" style="font-size: 14px">
      <input aria-hidden="true" tabindex="-1" style="font-size: 14px">
      <input aria-label="Hedwig" style="font-size: 14px; width: 1px; height: 1px; padding: 0; border: 0">
      <div inert><input aria-label="Crookshanks" style="font-size: 14px"></div>`)
    expect(focusZoomOffenders(host)).toEqual([])
  })
})

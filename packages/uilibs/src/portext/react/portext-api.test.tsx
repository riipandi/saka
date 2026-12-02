import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PortextImageDialog } from './dialogs/image-dialog'
import { defaultPortextEditorLabels, defaultPortextViewerLabels, mergeLabels } from './labels'

const roots: Array<{ root: Root; host: HTMLElement }> = []

function mount(element: React.ReactElement) {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  React.act(() => root.render(element))
}

afterEach(() => {
  for (const { root, host } of roots.splice(0)) {
    React.act(() => root.unmount())
    host.remove()
  }
})

describe('label merge', () => {
  it('keeps the default of a label set to undefined', () => {
    const labels = mergeLabels(defaultPortextViewerLabels, { copied: undefined, copyCode: 'Copy' })
    expect(labels.copied).toBe(defaultPortextViewerLabels.copied)
    expect(labels.copyCode).toBe('Copy')
  })

  it('does not change the defaults', () => {
    mergeLabels(defaultPortextEditorLabels, { bold: 'Gras' })
    expect(defaultPortextEditorLabels.bold).toBe('Bold')
  })
})

describe('default labels', () => {
  it('names the paste key of this platform and no other', () => {
    const apple = /Mac|iP(hone|[oa]d)/.test(navigator.platform)
    const { pasteDenied } = defaultPortextEditorLabels
    expect(pasteDenied).toContain(apple ? '⌘V' : 'Ctrl+V')
    expect(pasteDenied).not.toContain(apple ? 'Ctrl+V' : '⌘V')
  })
})

describe('image dialog', () => {
  it('draws the alt placeholder from the labels', async () => {
    mount(
      <PortextImageDialog
        open
        onOpenChange={() => undefined}
        labels={{
          ...defaultPortextEditorLabels,
          imageAltPlaceholder: 'Sophie Neveu at the Louvre'
        }}
        canUpload={false}
        file={null}
        onChoose={() => undefined}
        restoreFocus={() => null}
      />
    )
    await vi.waitFor(() =>
      expect(
        document.querySelector('input[placeholder="Sophie Neveu at the Louvre"]')
      ).not.toBeNull()
    )
  })
})

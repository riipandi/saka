import * as React from 'react'

/**
 * While `active`, keeps `--portext-viewport-height` and `--portext-viewport-top` on the element in
 * `ref` at the height and top offset of the visual viewport, the part of the page the screen shows.
 * With the on-screen keyboard up (iOS, and Chrome on Android) it is shorter than the layout
 * viewport that a `position: fixed` box fills, and it can sit lower inside it; a box that reads
 * the two properties stays above the keyboard. Nothing is set without `visualViewport`, so the
 * box keeps its own size. `rebind` is a value whose change means `ref` holds another element.
 * Since v0.10.0.
 */
export function useVisualViewport(
  ref: React.RefObject<HTMLElement | null>,
  active: boolean,
  rebind?: unknown
) {
  React.useEffect(() => {
    const element = ref.current
    const viewport = window.visualViewport
    if (!active || !element || !viewport) return undefined
    const update = () => {
      element.style.setProperty('--portext-viewport-height', `${viewport.height}px`)
      element.style.setProperty('--portext-viewport-top', `${viewport.offsetTop}px`)
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      element.style.removeProperty('--portext-viewport-height')
      element.style.removeProperty('--portext-viewport-top')
    }
  }, [ref, active, rebind])
}

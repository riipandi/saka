---
status: considering
created: 2026-12-03T20:36:36+07:00
updated: 2026-12-04T00:31:00+07:00
summary: "Portext touch behaviours that Chromium emulation cannot prove and a real iPhone or iPad can: moving a block without a keyboard (resolved by plan 00021), the iOS long press callout (resolved in code), the focus zoom of iOS Safari, and full page under the iOS keyboard (code landed, device confirmation pending). 4 items: 2 resolved, 2 considering."
count: 4
---

# Portext touch device checks

Left by plan-00020 (audit-00005 findings M-11, M-07, M-10). Everything measurable in Chromium with touch emulation is fixed; what stays needs a device. Plan-00021 added the code for the block move and for full page under the keyboard; its phase 7 is the owner's device run, still outstanding, and the two items below stay `considering` until it answers.

## No touch way to move a block on iOS

- status: resolved (2026-12-04, plan-00021 phase 1, `4b8d8491`)
  area: frontend/uilibs
  summary: The drag handle is for the pointer and is not drawn without hover (`react/portext-menus.stylex.ts`, `handle`), and the keyboard path is Alt+Shift+Arrow (`react/menus/drag-handle.tsx`). On touch the remaining path was the context menu (Move up, Move down, Duplicate in `react/menus/context-menu.tsx`), which opened on `contextmenu` and listed key hints that mean nothing without a keyboard.
  resolution: a More actions button (`MoreHorizontal`, `labels.moreActions`) opens the same menu at the caret through `openContextAtCaret`, the one function `Shift+F10` and `ContextMenu` also call; it is the last group of the full and minimal toolbars and sits in the compact action bar, drawn by CSS only under `(hover: none)`. The key hints are `display: none` there. Failing first: `Touch More Actions` (new story, full and compact presets) failed with `Unable to find an element with the role "button" and name "More actions"`; it passes now, as does a click that chooses Move down. Verified in WebKit with the iPhone 15 profile, light and dark: the button is 36 x 36 and the menu opens at the caret with no key hints. A real iPhone was not used for this item: the button is a plain press, which emulation covers.
  trigger: None, closed.

## The iOS long press callout fought the context menu

- status: resolved (2026-12-04, plan-00021 phase 1, `4b8d8491`; the device run is a confirmation, not a gate)
  area: frontend/uilibs
  summary: On an iPhone 16 (iOS 27) a long press in the Portext writing area showed the native Copy and Paste callout together with the context menu, and no menu item could be chosen. Emulation (iPhone 15 WebKit, Pixel 7 Chromium) opened the menu on a 700 ms hold and ran its items, so the cause is what emulation does not model: the iOS selection callout on editable text, and the Android `contextmenu` arriving after Base UI's 500 ms timer.
  resolution: the writing-area trigger's `onTouchStart` calls `preventBaseUIHandler()` (the locked `mergeProps` runs the element's handler first and skips Base UI's), so the timer never runs there; iOS keeps its native selection and callout, and Android's `contextmenu` opens the menu once. `context-menu-touch.test.tsx` holds a `touchstart` 700 ms and expects no menu (it failed with `expected <div role="menu"> to be null` first). The base `ContextMenu` was probed on touch in both profiles and needed no change. That the callout and the menu no longer overlap on iOS is the platform's behaviour once Base UI's handler is out of the way; it is a line of the owner's device run, not a code gap.
  trigger: None for the code. A device run where a menu still opens over the callout reopens it.

## iOS Safari zoom on focus

- status: considering (trigger: the owner's device run, plan-00021 phase 7 line 4: tap into the editor, the link field, the image dialog, and the language search on an iPhone, and the page does not zoom)
  area: frontend/uilibs
  summary: Under `(pointer: coarse)` the editable text, code content, the language search, and base `Input` small and medium compute 16 px (`proseSizes`, `codeStyles.content`, `searchHeaderSizes`, `inputSizes`; `TouchScreen` and `Input` `Sizes` read the rules, and a touch-emulated page computes 16 px). iOS Safari zooms a focused field under 16 px; that the zoom no longer happens is the platform's behaviour and was not run.
  plan: none yet
  trigger: a device run where the page still zooms. Check the field that did it: a size other than `small`, `medium`, or `large`, a CodeMirror host outside `content`, or a third-party input in a host.

## Full page under the iOS keyboard

- status: considering (trigger: the owner's device run, plan-00021 phase 7 line 5: full page on an iPhone with the keyboard up, the toolbar stays on screen and the end of the text scrolls above the keyboard)
  area: frontend/uilibs
  summary: Full page was `position: fixed` with `inset: 0`, so on iOS, where the keyboard shrinks the visual viewport and not the layout viewport, the footer and the end of the text could sit under the keyboard and iOS could pan the toolbar out of view. Code landed in plan-00021 phase 6 (`1a3aab88`): `useVisualViewport` (`react/use-visual-viewport.ts`) sets `--portext-viewport-height` and `--portext-viewport-top` on the frame from `visualViewport` `resize` and `scroll` while full page or zen is on, and `fullPageFrame` reads them with `100%` and `0` as fallbacks. Its unit test (stubbed `visualViewport`, three tests) failed first with `expected [ '', '' ] to deeply equal [ '400px', '120px' ]`; live in WebKit (iPhone 15 profile) and desktop Chromium the frame is top 0 and window-tall and the two properties match, so desktop is unchanged. What a real keyboard does to it is not proved.
  plan: plan-00021
  trigger: the device run above. A failure there gets its fix and test on a follow-up branch; the item resolves on a pass.

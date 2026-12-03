---
status: resolved
created: 2026-12-03T20:36:36+07:00
updated: 2026-12-04T02:31:00+07:00
summary: "Portext touch behaviours that Chromium emulation cannot prove and a real iPhone can: moving a block without a keyboard, the iOS long press callout, the focus zoom of iOS Safari, and full page under the iOS keyboard. All four resolved; the owner's iPhone 16 run (2026-12-04) confirmed the callout, the zoom, and full page as a top-level document. 4 items: 4 resolved."
count: 4
---

# Portext touch device checks

Left by plan-00020 (audit-00005 findings M-11, M-07, M-10). Everything measurable in Chromium with touch emulation is fixed; what stays needs a device. Plan-00021 added the code for the block move and for full page under the keyboard; plan-00022 added the focus zoom gate and the caret scroll, and its phase 4 was the owner's device run (iPhone 16, iOS 27, Safari, 2026-12-04), which answered every line. All four items are resolved.

## No touch way to move a block on iOS

- status: resolved (2026-12-04, plan-00021 phase 1, `4b8d8491`)
  area: frontend/uilibs
  summary: The drag handle is for the pointer and is not drawn without hover (`react/portext-menus.stylex.ts`, `handle`), and the keyboard path is Alt+Shift+Arrow (`react/menus/drag-handle.tsx`). On touch the remaining path was the context menu (Move up, Move down, Duplicate in `react/menus/context-menu.tsx`), which opened on `contextmenu` and listed key hints that mean nothing without a keyboard.
  resolution: a More actions button (`MoreHorizontal`, `labels.moreActions`) opens the same menu at the caret through `openContextAtCaret`, the one function `Shift+F10` and `ContextMenu` also call; it is the last group of the full and minimal toolbars and sits in the compact action bar, drawn by CSS only under `(hover: none)`. The key hints are `display: none` there. Failing first: `Touch More Actions` (new story, full and compact presets) failed with `Unable to find an element with the role "button" and name "More actions"`; it passes now, as does a click that chooses Move down. Verified in WebKit with the iPhone 15 profile, light and dark: the button is 36 x 36 and the menu opens at the caret with no key hints. A real iPhone was not used for this item: the button is a plain press, which emulation covers.
  trigger: None, closed.

## The iOS long press callout fought the context menu

- status: resolved (2026-12-04, plan-00021 phase 1, `4b8d8491`; confirmed on the owner's iPhone 16, iOS 27, Safari, 2026-12-04, plan-00022 phase 4 line 1)
  area: frontend/uilibs
  summary: On an iPhone 16 (iOS 27) a long press in the Portext writing area showed the native Copy and Paste callout together with the context menu, and no menu item could be chosen. Emulation (iPhone 15 WebKit, Pixel 7 Chromium) opened the menu on a 700 ms hold and ran its items, so the cause is what emulation does not model: the iOS selection callout on editable text, and the Android `contextmenu` arriving after Base UI's 500 ms timer.
  resolution: the writing-area trigger's `onTouchStart` calls `preventBaseUIHandler()` (the locked `mergeProps` runs the element's handler first and skips Base UI's), so the timer never runs there; iOS keeps its native selection and callout, and Android's `contextmenu` opens the menu once. `context-menu-touch.test.tsx` holds a `touchstart` 700 ms and expects no menu (it failed with `expected <div role="menu"> to be null` first). The base `ContextMenu` was probed on touch in both profiles and needed no change. That the callout and the menu no longer overlap on iOS is the platform's behaviour once Base UI's handler is out of the way; it was a line of the owner's device run, not a code gap. Device confirmation (2026-12-04): a long press on a word in Rich Text Editor > Editor shows only the native callout (Cut, Copy, Paste, AutoFill) and no Portext menu; More actions opened the menu, hid the key hints, disabled Move down at the last block, and Move up moved the block and closed the menu.
  trigger: None. A device where a menu opens over the callout reopens it.

## iOS Safari zoom on focus

- status: resolved (2026-12-04, plan-00022 phase 1, `84caf9e4`; device line 3 passed on the owner's iPhone 16)
  area: frontend/uilibs
  summary: Under `(pointer: coarse)` the editable text, code content, the language search, and base `Input` small and medium compute 16 px (`proseSizes`, `codeStyles.content`, `searchHeaderSizes`, `inputSizes`; `TouchScreen` and `Input` `Sizes` read the rules, and a touch-emulated page computes 16 px). iOS Safari zooms a focused field under 16 px; that the zoom no longer happens is the platform's behaviour and was not run.
  resolution: only seven files had a coarse rule, so plan-00022 added a story gate over every `uilibs` field (`focusZoomOffenders` in `src/contracts/focus-zoom.ts`, `assertNoFocusZoom` in `.storybook/preview.tsx`, opt-out `parameters: { focusZoom: 'allowed' }`). Failing first: `just test-ui` flagged 134 stories (67 in each theme). OTPField slots, NumberField, Autocomplete, Combobox and its chips, Textarea, Command's search (and with it the Portext language search), and InputPhone now hold 16 px under `(pointer: coarse)`; `inputSizes` moved to `src/styles/control.stylex.ts`. Device (2026-12-04): no zoom on focus in the editor, the link field, the image dialog, the language search, Input, Textarea, Combobox, NumberField, or the data grid cell editor.
  plan: plan-00022
  trigger: None. A field that zooms again fails its story; a host's own third-party input is the host's.

## Full page under the iOS keyboard

- status: resolved (2026-12-04, `1a3aab88` and plan-00022 phase 2 `8a4f2df8`; device line 4 passed as a top-level document)
  area: frontend/uilibs
  summary: Full page was `position: fixed` with `inset: 0`, so on iOS, where the keyboard shrinks the visual viewport and not the layout viewport, the footer and the end of the text could sit under the keyboard and iOS could pan the toolbar out of view. Code landed in plan-00021 phase 6 (`1a3aab88`): `useVisualViewport` (`react/use-visual-viewport.ts`) sets `--portext-viewport-height` and `--portext-viewport-top` on the frame from `visualViewport` `resize` and `scroll` while full page or zen is on, and `fullPageFrame` reads them with `100%` and `0` as fallbacks. Its unit test (stubbed `visualViewport`, three tests) failed first with `expected [ '', '' ] to deeply equal [ '400px', '120px' ]`; live in WebKit (iPhone 15 profile) and desktop Chromium the frame is top 0 and window-tall and the two properties match, so desktop is unchanged. What a real keyboard does to it is not proved.
  resolution: plan-00022 phase 2 added `onResize(height, previous)` to `useVisualViewport`; `PortextEditorBody` dispatches `tr.scrollIntoView()` when the height shrank and the editor has focus, so the caret line is not left on the frame's bottom edge (two tests failed first: the hook callback `expected "vi.fn()" to be called 1 times, but got 0 times`, and the editor `expected +0 to be 1`). Device (2026-12-04): opened as a top-level document (`/iframe.html?id=rich-text-editor-editor--full-page-open&viewMode=story`) the tabs and toolbar stay at the top, and the caret line and the stats footer stay above the keyboard. Inside the Storybook manager, where the story is an iframe, the whole manager page panned and the toolbar left the screen while the caret stayed visible: the hook reads the iframe's own `visualViewport`, which the keyboard does not shrink, and iOS pans the top page. That is the host page's to handle, recorded as a Portext caveat (`portext.mdx`), not a gap in the hook.
  plan: plan-00021, plan-00022
  trigger: None. A top-level page where the toolbar still leaves the screen reopens it.

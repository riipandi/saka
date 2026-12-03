---
status: considering
created: 2026-12-03T20:36:36+07:00
updated: 2026-12-03T20:36:36+07:00
summary: "Three Portext touch behaviours that Chromium emulation cannot prove and a real iPhone or iPad can: moving a block without a keyboard, the focus zoom of iOS Safari, and full page under the iOS keyboard. 3 items: 3 considering."
count: 3
---

# Portext touch device checks

Left by plan-00020 (audit-00005 findings M-11, M-07, M-10). Everything measurable in Chromium with touch emulation is fixed; these need a device. Until one is at hand they stay parked, not open.

## No touch way to move a block on iOS

- status: considering (trigger: a run of the `ContextMenuOpen` story and a long press in the editor on a real iPhone or iPad in Safari, or a host that asks for block moves on touch)
  area: frontend/uilibs
  summary: The drag handle is for the pointer and is not drawn without hover (`react/portext-menus.stylex.ts`, `handle`), and the keyboard path is Alt+Shift+Arrow (`react/menus/drag-handle.tsx`). On touch the remaining path is the context menu (Move up, Move down, Duplicate in `react/menus/context-menu.tsx`, named by `labels.moveUp`), which opens on `contextmenu`. iOS Safari shows its own callout on a long press in editable text and is not expected to fire `contextmenu` there; Android Chrome does. When the menu opens on touch it lists key hints (`menuShortcut`) that mean nothing without a keyboard.
  plan: none yet
  trigger: a device run that shows the menu does not open on a long press. Then add Move up and Move down to the slash menu or the floating toolbar under `(pointer: coarse)`, and hide `menuShortcut` under `(hover: none)`. If the menu opens, only the key hints change.

## iOS Safari zoom on focus

- status: considering (trigger: a run on a real iPhone: tap into the editor, the link field, the image dialog, and the language search)
  area: frontend/uilibs
  summary: Under `(pointer: coarse)` the editable text, code content, the language search, and base `Input` small and medium compute 16 px (`proseSizes`, `codeStyles.content`, `searchHeaderSizes`, `inputSizes`; `TouchScreen` and `Input` `Sizes` read the rules, and a touch-emulated page computes 16 px). iOS Safari zooms a focused field under 16 px; that the zoom no longer happens is the platform's behaviour and was not run.
  plan: none yet
  trigger: a device run where the page still zooms. Check the field that did it: a size other than `small`, `medium`, or `large`, a CodeMirror host outside `content`, or a third-party input in a host.

## Full page under the iOS keyboard

- status: considering (trigger: a run on a real iPhone in full page with the keyboard up, or a report of the toolbar leaving the screen while typing)
  area: frontend/uilibs
  summary: Full page is `position: fixed` with `inset: 0` (`react/portext-editor.stylex.ts`, `fullPageFrame`). On iOS the keyboard shrinks the visual viewport, not the layout viewport, so the frame keeps its height, the footer and the end of the text may sit under the keyboard, and iOS may pan the page so the toolbar scrolls out of view. Nothing in Portext uses `vh`, so `dvh` would change nothing, and dynamic units ignore the keyboard.
  plan: none yet
  trigger: a device run that shows it. Then size the frame to `visualViewport.height` (a variable set on `visualViewport` `resize`), or document `interactive-widget=resizes-content` for the host's viewport meta (Chromium on Android only).

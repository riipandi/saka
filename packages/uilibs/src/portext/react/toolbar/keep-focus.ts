import type * as React from 'react'

/** What a pointer press on a toolbar control must not do: take the focus, and with it the selection, out of the editor. */
export const keepEditorFocus = (event: React.MouseEvent) => event.preventDefault()

import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../../../base/tooltip'
import { Kbd, KbdGroup } from '../../../extra/kbd'
import { useMediaQuery } from '../../../hooks/use-media-query'
import { portextEditorStyles as s } from '../portext-editor.stylex'
import { keyCaps, type Shortcut } from './shortcuts'

const TipsContext = React.createContext(true)

export interface PortextTipsProps {
  /** `false` keeps every control's name and draws no popup. */
  enabled: boolean
  /** Milliseconds before the first tooltip opens; its neighbors then open at once. */
  delay: number
  children: React.ReactNode
}

/**
 * Groups the tooltips of an editor: the first opens after `delay` and closes at once, and while
 * one has just closed the next opens without waiting (Base UI's tooltip provider). A pointer that
 * crosses the toolbar quickly opens none. On touch input (no hover, or a coarse pointer) tooltips
 * are never drawn: a finger has no hover, and a popup under it would only cover the control.
 */
export function PortextTips({ enabled, delay, children }: PortextTipsProps) {
  const canHover = useMediaQuery('(hover: hover) and (pointer: fine)')
  return (
    <TipsContext value={enabled && canHover}>
      <TooltipProvider delay={delay} closeDelay={0}>
        {children}
      </TooltipProvider>
    </TipsContext>
  )
}

function ItemTooltip({ label, shortcut }: { label: string; shortcut?: Shortcut }) {
  return (
    <TooltipContent>
      <span {...stylex.props(s.tip)}>
        {label}
        {shortcut ? (
          <KbdGroup aria-hidden style={s.tipKeys}>
            {keyCaps(shortcut).map((key) => (
              <Kbd key={key} style={s.tipKey}>
                {key}
              </Kbd>
            ))}
          </KbdGroup>
        ) : null}
      </span>
    </TooltipContent>
  )
}

export interface TipProps {
  label: string
  shortcut?: Shortcut
  /** The control the tooltip names: the element that takes `children` and the trigger's props. */
  render: React.ReactElement
  children?: React.ReactNode
}

/**
 * Names a control with a tooltip, when the editor draws tooltips. Without them the control is
 * rendered as it is: it carries its own `aria-label`, so the name does not depend on the popup.
 */
export function Tip({ label, shortcut, render, children }: TipProps) {
  const enabled = React.use(TipsContext)
  if (!enabled) return React.cloneElement(render, undefined, children)
  return (
    <Tooltip>
      <TooltipTrigger render={render}>{children}</TooltipTrigger>
      <ItemTooltip label={label} shortcut={shortcut} />
    </Tooltip>
  )
}

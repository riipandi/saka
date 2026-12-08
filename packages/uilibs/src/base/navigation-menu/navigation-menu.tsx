/**
 * A collection of links and menus for website navigation.
 *
 * @see: https://base-ui.com/react/components/navigation-menu
 *
 * BaseUI Anatomy:
 * <NavigationMenu.Root>
 *   <NavigationMenu.List>
 *     <NavigationMenu.Item>
 *       <NavigationMenu.Trigger>
 *         <NavigationMenu.Icon />
 *       </NavigationMenu.Trigger>
 *       <NavigationMenu.Content>
 *         <NavigationMenu.Link />
 *       </NavigationMenu.Content>
 *     </NavigationMenu.Item>
 *   </NavigationMenu.List>
 *   <NavigationMenu.Portal>
 *     <NavigationMenu.Backdrop />
 *     <NavigationMenu.Positioner>
 *       <NavigationMenu.Popup>
 *         <NavigationMenu.Arrow />
 *         <NavigationMenu.Viewport />
 *       </NavigationMenu.Popup>
 *     </NavigationMenu.Positioner>
 *   </NavigationMenu.Portal>
 * </NavigationMenu.Root>
 */

import { NavigationMenu as BaseNavigationMenu } from '@base-ui/react/navigation-menu'
import { ChevronDown } from '@keyline-icons/react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { markSize } from '../../styles/glyph'
import { popupFx } from '../../styles/popup.stylex'
import { unit } from '../../styles/tokens.stylex'
import type { PartProps } from '../../styles/types'
import { focusRing, gapHitArea } from '../../styles/utils.stylex'
import { ring } from '../../styles/utils.stylex'
import { usePortalContainer } from '../../theme/theme-scope.context'
import { navigationMenuStyles as s } from './navigation-menu.stylex'

export interface NavigationMenuLabels {
  /** Name of the menu's `nav` landmark. Defaults to `Main`. */
  menu: string
  /** Name of the popup's `nav` landmark, which is a second landmark while it is open. Defaults to `Main details`. */
  popup: string
}

const defaultLabels: NavigationMenuLabels = { menu: 'Main', popup: 'Main details' }

const NavigationMenuLabelsContext = React.createContext(defaultLabels)

// A link in a panel has no gap to close; only a link directly in the list does.
const PanelContext = React.createContext(false)

/** Two `nav` landmarks exist while a popup is open, so each needs its own name. */
export function NavigationMenu({
  style,
  children,
  align = 'start',
  labels,
  ...props
}: PartProps<React.ComponentProps<typeof BaseNavigationMenu.Root>> &
  Pick<React.ComponentProps<typeof BaseNavigationMenu.Positioner>, 'align'> & {
    /** Accessible names of the landmarks; English by default. */
    labels?: Partial<NavigationMenuLabels>
  }) {
  const merged = React.useMemo(() => ({ ...defaultLabels, ...labels }), [labels])
  return (
    <NavigationMenuLabelsContext.Provider value={merged}>
      <BaseNavigationMenu.Root aria-label={merged.menu} {...props} {...stylex.props(s.root, style)}>
        {children}
        <NavigationMenuPositioner align={align} />
      </BaseNavigationMenu.Root>
    </NavigationMenuLabelsContext.Provider>
  )
}

export function NavigationMenuList({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseNavigationMenu.List>>) {
  return <BaseNavigationMenu.List {...props} {...stylex.props(s.list, style)} />
}

export function NavigationMenuItem({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseNavigationMenu.Item>>) {
  return <BaseNavigationMenu.Item {...props} {...stylex.props(s.item, style)} />
}

export function NavigationMenuTrigger({
  style,
  children,
  ...props
}: PartProps<React.ComponentProps<typeof BaseNavigationMenu.Trigger>>) {
  return (
    <BaseNavigationMenu.Trigger
      {...props}
      {...stylex.props(focusRing.root, gapHitArea.row(unit.x1), s.trigger, style)}
    >
      {children}
      <ChevronDown
        size={markSize.medium}
        strokeWidth={2}
        aria-hidden
        {...stylex.props(s.triggerChevron)}
      />
    </BaseNavigationMenu.Trigger>
  )
}

export function NavigationMenuContent({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseNavigationMenu.Content>>) {
  return (
    <PanelContext.Provider value>
      <BaseNavigationMenu.Content {...props} {...stylex.props(s.content, style)} />
    </PanelContext.Provider>
  )
}

export function NavigationMenuLink({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseNavigationMenu.Link>>) {
  const inPanel = React.useContext(PanelContext)
  return (
    <BaseNavigationMenu.Link
      {...props}
      {...stylex.props(focusRing.root, !inPanel && gapHitArea.row(unit.x1), s.link, style)}
    />
  )
}

export function NavigationMenuPositioner({
  style,
  side = 'bottom',
  sideOffset = 8,
  align = 'start',
  alignOffset = 0,
  ...props
}: PartProps<React.ComponentProps<typeof BaseNavigationMenu.Positioner>>) {
  const labels = React.useContext(NavigationMenuLabelsContext)
  return (
    <BaseNavigationMenu.Portal container={usePortalContainer()}>
      <BaseNavigationMenu.Positioner
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
        {...props}
        {...stylex.props(s.positioner, style)}
      >
        <BaseNavigationMenu.Popup
          aria-label={labels.popup}
          {...stylex.props(popupFx.presence, s.popup, ring.raised)}
        >
          <BaseNavigationMenu.Viewport {...stylex.props(s.viewport)} />
        </BaseNavigationMenu.Popup>
      </BaseNavigationMenu.Positioner>
    </BaseNavigationMenu.Portal>
  )
}

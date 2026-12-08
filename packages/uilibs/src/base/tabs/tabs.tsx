/**
 * Organizes content into separate panels.
 *
 * @see: https://base-ui.com/react/components/tabs
 *
 * BaseUI Anatomy:
 * <Tabs.Root>
 *   <Tabs.List>
 *     <Tabs.Tab />
 *     <Tabs.Indicator />
 *   </Tabs.List>
 *   <Tabs.Panel />
 * </Tabs.Root>
 */

import { Tabs as BaseTabs } from '@base-ui/react/tabs'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { controlPress } from '../../styles/control.stylex'
import { unit } from '../../styles/tokens.stylex'
import type { DenseControlSize, PartProps } from '../../styles/types'
import { focusRing, gapHitArea } from '../../styles/utils.stylex'
import { tabsSizes, tabsStyles as s, tabsUnderlineSizes } from './tabs.stylex'

/**
 * `pills` a tinted list with a raised active pill; `pills-raised` the same list lifted off the page
 * on the raised surface; `bordered` an underline on a border rail; `borderless` the underline alone.
 */
export type TabsVariant = 'pills' | 'pills-raised' | 'bordered' | 'borderless'

export type TabsSize = DenseControlSize

/** `equal`: the list spans its parent and every trigger takes an equal share; unset sizes each trigger to its label. */
export type TabsItemWidth = 'equal'

const TabsListContext = React.createContext<{
  variant: TabsVariant
  size: TabsSize
  itemWidth?: TabsItemWidth
}>({
  variant: 'pills',
  size: 'medium'
})

export function Tabs({
  style,
  orientation = 'horizontal',
  ...props
}: PartProps<React.ComponentProps<typeof BaseTabs.Root>>) {
  return (
    <BaseTabs.Root
      orientation={orientation}
      {...props}
      {...stylex.props(s.root, orientation === 'vertical' && s.rootVertical, style)}
    />
  )
}

export function TabsList({
  style,
  variant = 'pills',
  size = 'medium',
  itemWidth,
  children,
  ...props
}: PartProps<React.ComponentProps<typeof BaseTabs.List>> & {
  variant?: TabsVariant
  /** List height, as the control scale: `medium` is 36px. */
  size?: TabsSize
  itemWidth?: TabsItemWidth
}) {
  const context = React.useMemo(() => ({ variant, size, itemWidth }), [variant, size, itemWidth])
  const underline = variant === 'bordered' || variant === 'borderless'
  return (
    <TabsListContext.Provider value={context}>
      <BaseTabs.List
        {...props}
        {...stylex.props(
          s.list,
          variant === 'bordered' && s.listBordered,
          variant === 'borderless' && s.listBorderless,
          variant === 'pills-raised' && s.listRaised,
          itemWidth === 'equal' && s.listEqual,
          style
        )}
      >
        {children}
        <BaseTabs.Indicator
          {...stylex.props(
            s.indicator,
            underline ? s.indicatorUnderline : s.indicatorPill,
            variant === 'bordered' && s.indicatorBordered,
            variant === 'pills-raised' && s.indicatorRaised
          )}
        />
      </BaseTabs.List>
    </TabsListContext.Provider>
  )
}

export function TabsTrigger({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseTabs.Tab>>) {
  const { variant, size, itemWidth } = React.useContext(TabsListContext)
  const underline = variant === 'bordered' || variant === 'borderless'
  return (
    <BaseTabs.Tab
      {...props}
      {...stylex.props(
        controlPress.root,
        s.trigger,
        underline && s.triggerUnderline,
        variant === 'borderless' && s.triggerBorderless,
        itemWidth === 'equal' && s.triggerEqual,
        underline ? tabsUnderlineSizes[size] : tabsSizes[size],
        !underline && size === 'xsmall' && s.triggerHitArea,
        !underline && gapHitArea.byOrientation(unit.x1),
        style
      )}
    />
  )
}

export function TabsContent({
  style,
  ...props
}: PartProps<React.ComponentProps<typeof BaseTabs.Panel>>) {
  return <BaseTabs.Panel {...props} {...stylex.props(focusRing.root, s.content, style)} />
}

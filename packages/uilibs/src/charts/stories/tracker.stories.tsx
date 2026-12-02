import * as stylex from '@stylexjs/stylex'
import { expect, screen, userEvent, waitFor } from 'storybook/test'
import preview from '../../../.storybook/preview'
import { Tooltip, TooltipContent, TooltipTrigger } from '../../base/tooltip'
import { duration, easing, fontSize, radius, unit } from '../../styles/tokens.stylex'
import { canvasDecorator, shelfStatuses, statusColors, statusLabels } from './chart.samples'
import type { AvailabilityStatus } from './chart.samples'

const meta = preview.type<{ args: PlaygroundArgs }>().meta({
  id: 'visualizations-tracker',
  title: 'Visualizations',
  component: undefined,
  decorators: [canvasDecorator]
})

// Tremor-style tracker: one small segment per day, colored by shelf status.
// Each segment is a Base UI Tooltip trigger, so the popup follows the design
// system instead of relying on native `title` attributes.

const styles = stylex.create({
  wrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: unit.x2,
    paddingInline: unit.x5,
    width: '100%'
  },
  // Tremor reference: h-8 flex row — a 32px strip, equal-width segments.
  track: {
    alignItems: 'center',
    display: 'flex',
    height: unit.x8,
    width: '100%'
  },
  // Each segment is a full-height clipped cell; the 1px gap between neighbors
  // comes from 0.5px side padding (dropped on the outer ends), and the strip
  // reads as a pill because the first/last cells carry the outer rounding.
  segment: {
    cursor: 'default',
    display: 'block',
    flexBasis: 0,
    flexGrow: 1,
    flexShrink: 1,
    height: '100%',
    minWidth: 0,
    overflow: 'hidden',
    paddingLeft: 0.5,
    paddingRight: 0.5,
    ':first-child': {
      borderBottomLeftRadius: radius.small,
      borderTopLeftRadius: radius.small,
      paddingLeft: 0
    },
    ':last-child': {
      borderBottomRightRadius: radius.small,
      borderTopRightRadius: radius.small,
      paddingRight: 0
    },
    // Subtle feedback only — the segment colors carry the information.
    opacity: { default: 1, ':hover': 0.75 },
    transitionDuration: duration.fast,
    transitionProperty: 'opacity',
    transitionTimingFunction: easing.decelerate
  },
  bar: (value: string) => ({
    backgroundColor: value ?? 'currentColor',
    borderRadius: 1,
    height: '100%',
    width: '100%'
  }),
  weekLabels: {
    display: 'flex',
    fontSize: fontSize.caption1,
    justifyContent: 'space-between'
  }
})

const weeks = ['Week 1', 'Week 2', 'Week 3', 'Week 4']

function Tracker({ weekLabels = true }: { weekLabels?: boolean }) {
  return (
    <div
      role='img'
      aria-label={`Shelf status for The Da Vinci Code across ${shelfStatuses.length} days`}
      {...stylex.props(styles.wrapper)}
    >
      <div {...stylex.props(styles.track)}>
        {shelfStatuses.map((status: AvailabilityStatus, day) => (
          <Tooltip key={day}>
            <TooltipTrigger
              delay={10}
              data-status={status}
              render={<div />}
              {...stylex.props(styles.segment)}
            >
              <div {...stylex.props(styles.bar(statusColors[status]))} />
            </TooltipTrigger>
            <TooltipContent>{`Day ${day + 1}: ${statusLabels[status]}`}</TooltipContent>
          </Tooltip>
        ))}
      </div>
      {weekLabels && (
        <div {...stylex.props(styles.weekLabels)}>
          {weeks.map((week) => (
            <span key={week}>{week}</span>
          ))}
        </div>
      )}
    </div>
  )
}

interface PlaygroundArgs {
  weekLabels: boolean
}

export const Playground = meta.story({
  name: 'Tracker',
  parameters: { controls: { disable: false, include: ['weekLabels'] } },
  argTypes: {
    weekLabels: { control: 'boolean' }
  },
  args: { weekLabels: true },
  render: ({ weekLabels }) => <Tracker weekLabels={weekLabels} />,
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('img', { name: /Shelf status for The Da Vinci Code/ })
    ).toBeVisible()
    await expect(document.querySelectorAll('[data-status]').length).toBe(shelfStatuses.length)
    await expect(document.querySelectorAll('[data-status="overdue"]').length).toBeGreaterThan(0)

    // Hovering a segment opens the Base UI tooltip for that day.
    const firstSegment = document.querySelector('[data-status="low"]')
    if (firstSegment) {
      await userEvent.hover(firstSegment)
      await waitFor(() => expect(screen.getByText('Day 1: Last copies')).toBeVisible())
    }
  }
})

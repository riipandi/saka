import * as stylex from '@stylexjs/stylex'
import type { ComponentProps } from 'react'
import { expect, screen, userEvent, waitFor, within } from 'storybook/test'
import preview from '../../../.storybook/preview'
import { cellOf } from '../../contracts/control-sizes'
import { pressUntil } from '../../contracts/keyboard'
import { PlacementStage, expectPlacedOn } from '../../contracts/story-axes'
import { colors } from '../../styles/colors.stylex'
import { fontSize, fontWeight } from '../../styles/tokens.stylex'
import { Avatar, AvatarFallback, AvatarImage } from '../avatar'
import { Button } from '../button'
import { PreviewCard, PreviewCardContent, PreviewCardTrigger } from './preview-card'

const meta = preview.meta({
  title: 'Base Components/PreviewCard',
  component: PreviewCard,
  parameters: { layout: 'centered' }
})

const sides = ['top', 'right', 'bottom', 'left'] as const

const styles = stylex.create({
  row: {
    display: 'flex',
    gap: 12
  },
  middle: {
    display: 'flex',
    justifyContent: 'center'
  },
  info: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4
  },
  name: {
    fontWeight: fontWeight.semibold
  },
  muted: {
    color: colors.foregroundNeutralFaded,
    fontSize: fontSize.caption1
  }
})

/** The horizontal middle of an element. */
function middle(element: HTMLElement) {
  const { left, width } = element.getBoundingClientRect()
  return left + width / 2
}

type PlaygroundArgs = ComponentProps<typeof PreviewCard> &
  Pick<ComponentProps<typeof PreviewCardContent>, 'side' | 'sideOffset' | 'align' | 'alignOffset'>

export const Playground = meta.type<{ args: PlaygroundArgs }>().story({
  parameters: {
    controls: { disable: false, include: ['side', 'sideOffset', 'align', 'alignOffset'] },
    docs: {
      source: {
        code: `<PreviewCard>
  <PreviewCardTrigger render={<Button variant='ghost' />}>@dumbledore</PreviewCardTrigger>
  <PreviewCardContent side='bottom' align='center'>
    <Avatar>
      <AvatarImage src='…' alt='@dumbledore' />
      <AvatarFallback>AD</AvatarFallback>
    </Avatar>
    <span>@dumbledore</span>
    <span>Transfiguration professor at Hogwarts — keeper of the Philosopher's Stone.</span>
  </PreviewCardContent>
</PreviewCard>`
      }
    }
  },
  argTypes: {
    side: { control: 'radio', options: ['top', 'right', 'bottom', 'left'] },
    sideOffset: { control: 'number' },
    align: { control: 'radio', options: ['start', 'center', 'end'] },
    alignOffset: { control: 'number' }
  },
  args: { side: 'bottom', sideOffset: 4, align: 'center', alignOffset: 0 },
  render: ({ side, sideOffset, align, alignOffset, ...args }) => (
    <PreviewCard {...args}>
      <PreviewCardTrigger render={<Button variant='ghost' />}>@dumbledore</PreviewCardTrigger>
      <PreviewCardContent
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
      >
        <div {...stylex.props(styles.row)}>
          <Avatar>
            <AvatarImage src='https://github.com/vercel.png' alt='@dumbledore' />
            <AvatarFallback>AD</AvatarFallback>
          </Avatar>
          <div {...stylex.props(styles.info)}>
            <span {...stylex.props(styles.name)}>@dumbledore</span>
            <span>
              Transfiguration professor at Hogwarts — keeper of the Philosopher&apos;s Stone.
            </span>
            <span {...stylex.props(styles.muted)}>Joined September 1892</span>
          </div>
        </div>
      </PreviewCardContent>
    </PreviewCard>
  ),
  play: async ({ canvas }) => {
    // Hovering the trigger reveals the preview card.
    await userEvent.hover(canvas.getByRole('button', { name: '@dumbledore' }))
    await screen.findByText('Joined September 1892')

    // Hovering away dismisses it.
    await userEvent.unhover(canvas.getByRole('button', { name: '@dumbledore' }))
    await waitFor(() => expect(screen.queryByText('Joined September 1892')).toBeNull())
  }
})

/** With no offset given, the card is centered on its trigger: nothing shifts it along the edge. */
export const Centered = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PreviewCard>
  <PreviewCardTrigger render={<Button variant='outline' />}>@hermione</PreviewCardTrigger>
  <PreviewCardContent>Prefect, and the brightest witch of her age.</PreviewCardContent>
</PreviewCard>`
      }
    }
  },
  render: () => (
    <div {...stylex.props(styles.middle)}>
      <PreviewCard>
        <PreviewCardTrigger render={<Button variant='outline' />}>@hermione</PreviewCardTrigger>
        <PreviewCardContent data-testid='card'>
          Prefect, and the brightest witch of her age.
        </PreviewCardContent>
      </PreviewCard>
    </div>
  ),
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole('button', { name: '@hermione' })
    await userEvent.hover(trigger)
    const card = await screen.findByTestId('card')
    // The card scales in from its edge, so its middle settles once the transition ends.
    await waitFor(async () => {
      await expect(Math.abs(middle(card) - middle(trigger))).toBeLessThanOrEqual(1)
    })
    await userEvent.unhover(trigger)
    await waitFor(() => expect(screen.queryByTestId('card')).toBeNull())
  }
})

/** Each trigger stands where its popup has room, so every card opens on the side it names, on a phone too. */
export const Sides = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PreviewCard>
  <PreviewCardTrigger render={<Button variant='outline' />}>top</PreviewCardTrigger>
  <PreviewCardContent side='top'>Preview floats to the top</PreviewCardContent>
</PreviewCard>`
      }
    }
  },
  render: () => (
    <PlacementStage axis='side' rows={sides}>
      {(side) => (
        <PreviewCard>
          <PreviewCardTrigger render={<Button variant='outline' />}>{side}</PreviewCardTrigger>
          <PreviewCardContent side={side}>Preview floats to the {side}</PreviewCardContent>
        </PreviewCard>
      )}
    </PlacementStage>
  ),
  play: async ({ canvasElement }) => {
    for (const side of sides) {
      const trigger = within(cellOf(canvasElement, 'side', side)).getByRole('button', {
        name: side
      })
      await userEvent.hover(trigger)
      const card = await screen.findByText(`Preview floats to the ${side}`)
      await expectPlacedOn(card, trigger, side)
      await userEvent.unhover(trigger)
      await waitFor(() => expect(screen.queryByText(`Preview floats to the ${side}`)).toBeNull())
    }
  }
})

function Profile({ defaultOpen }: { defaultOpen?: boolean }) {
  return (
    <PreviewCard defaultOpen={defaultOpen}>
      <PreviewCardTrigger render={<Button variant='ghost' />}>@dumbledore</PreviewCardTrigger>
      <PreviewCardContent data-testid='card'>
        <div {...stylex.props(styles.info)}>
          <span {...stylex.props(styles.name)}>@dumbledore</span>
          <span>Transfiguration professor at Hogwarts.</span>
        </div>
      </PreviewCardContent>
    </PreviewCard>
  )
}

// The a11y gate runs after `play`, when a card a play opened has closed again: this story keeps the
// card open so the gate checks it.
export const Open = meta.story({
  render: () => <Profile defaultOpen />,
  play: async () => {
    const card = await screen.findByText('Transfiguration professor at Hogwarts.')
    await waitFor(() => expect(card).toBeVisible())

    // An anchored popup rounds like the Popover and the menus (`radius.medium`).
    await expect(getComputedStyle(await screen.findByTestId('card')).borderRadius).toBe('8px')
  }
})

const cardInKeyboard = () => screen.queryByText('Transfiguration professor at Hogwarts.')

/** Focusing the trigger opens the card, and Escape closes it. */
export const Keyboard = meta.story({
  render: () => <Profile />,
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole('button', { name: '@dumbledore' })

    await userEvent.tab()
    await expect(trigger).toHaveFocus()
    await waitFor(() => expect(cardInKeyboard()).toBeVisible())

    await pressUntil('{Escape}', () => expect(cardInKeyboard()).toBeNull())
    await expect(trigger).toHaveFocus()
  }
})

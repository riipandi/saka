import * as stylex from '@stylexjs/stylex'
import { expect, screen, userEvent, waitFor } from 'storybook/test'
import preview from '../../../.storybook/preview'
import { Button } from '../../base/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../../base/tooltip'
import { Kbd, KbdGroup } from './kbd.component'

const meta = preview.meta({
  title: 'Extra Components/Kbd',
  component: Kbd,
  parameters: { layout: 'centered' }
})

const styles = stylex.create({
  content: {
    alignItems: 'center',
    display: 'flex',
    gap: 6
  }
})

export const Playground = meta.story({
  parameters: { controls: { disable: false, include: ['children'] } },
  argTypes: {
    children: { control: 'text' }
  },
  args: { children: 'P' },
  render: ({ children }) => (
    <KbdGroup>
      <Kbd>⌘</Kbd>
      <Kbd>⇧</Kbd>
      <Kbd>{children}</Kbd>
    </KbdGroup>
  )
})

export const Group = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<KbdGroup>
  <Kbd>⌘</Kbd>
  <Kbd>K</Kbd>
</KbdGroup>`
      }
    }
  },
  render: () => (
    <KbdGroup>
      <Kbd>⌘</Kbd>
      <Kbd>K</Kbd>
    </KbdGroup>
  )
})

export const InTooltip = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<TooltipProvider>
  <Tooltip>
    <TooltipTrigger render={<Button variant='outline' />}>Alohomora</TooltipTrigger>
    <TooltipContent style={…}>
      Alohomora <Kbd>⌘S</Kbd>
    </TooltipContent>
  </Tooltip>
</TooltipProvider>`
      }
    }
  },
  name: 'In a tooltip',
  render: () => (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger render={<Button variant='outline' />}>Alohomora</TooltipTrigger>
        <TooltipContent style={styles.content}>
          Alohomora <Kbd>⌘S</Kbd>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  ),
  play: async ({ canvas }) => {
    await userEvent.hover(canvas.getByRole('button', { name: 'Alohomora' }))
    await waitFor(() => expect(screen.getByText('⌘S')).toBeVisible())
  }
})

export const InButton = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<Button variant='outline'>
  Lumos
  <KbdGroup>
    <Kbd>⌘</Kbd>
    <Kbd>S</Kbd>
  </KbdGroup>
</Button>`
      }
    }
  },
  name: 'In a button',
  render: () => (
    <Button variant='outline'>
      Lumos
      <KbdGroup>
        <Kbd>⌘</Kbd>
        <Kbd>S</Kbd>
      </KbdGroup>
    </Button>
  )
})

/** `render` swaps the `kbd` for a link, so a shortcut hint can point at its help page. */
export const AsElement = meta.story({
  parameters: { docs: { source: { code: `<Kbd render={<a href='#shortcuts' />}>⌘K</Kbd>` } } },
  name: 'As another element',
  render: () => (
    <>
      <Kbd render={<a href='#shortcuts' />}>⌘K</Kbd> <Kbd>⌘J</Kbd>
    </>
  ),
  play: async ({ canvas }) => {
    const link = canvas.getByRole('link', { name: '⌘K' })
    await expect(link).toHaveAttribute('href', '#shortcuts')
    // The link wears the key's look: the same fill and corners as a plain `Kbd`.
    const key = getComputedStyle(canvas.getByText('⌘J'))
    await expect(getComputedStyle(link).backgroundColor).toBe(key.backgroundColor)
    await expect(getComputedStyle(link).borderTopLeftRadius).toBe(key.borderTopLeftRadius)
  }
})

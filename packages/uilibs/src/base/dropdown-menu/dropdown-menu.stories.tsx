import { Bin, Copy, Mail } from '@keyline-icons/react'
import type { ComponentProps } from 'react'
import { expect, screen, userEvent, waitFor, within } from 'storybook/test'
import preview from '../../../.storybook/preview'
import { cellOf, expectDisabledLook, expectHighlightedItem } from '../../contracts/control-sizes'
import { pressUntil } from '../../contracts/keyboard'
import { expectForcedColors } from '../../contracts/motion'
import { gone, untilGone } from '../../contracts/overlay'
import { Axis } from '../../contracts/story-axes'
import { Button } from '../button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger
} from './dropdown-menu'

const meta = preview.meta({
  title: 'Base Components/DropdownMenu',
  component: DropdownMenu,
  parameters: { layout: 'centered' }
})

type PlaygroundArgs = ComponentProps<typeof DropdownMenu> &
  Pick<
    ComponentProps<typeof DropdownMenuContent>,
    'side' | 'sideOffset' | 'align' | 'alignOffset'
  > &
  Pick<ComponentProps<typeof DropdownMenuItem>, 'color' | 'inset'>

export const Playground = meta.type<{ args: PlaygroundArgs }>().story({
  parameters: {
    controls: {
      disable: false,
      include: ['side', 'sideOffset', 'align', 'alignOffset', 'disabled', 'color', 'inset']
    }
  },
  argTypes: {
    side: { control: 'radio', options: ['top', 'right', 'bottom', 'left'] },
    sideOffset: { control: 'number' },
    align: { control: 'radio', options: ['start', 'center', 'end'] },
    alignOffset: { control: 'number' },
    disabled: { control: 'boolean' },
    // Set on the group's items and its label, so the indent lines up.
    color: { control: 'radio', options: ['neutral', 'primary', 'critical'] },
    inset: { control: 'boolean' }
  },
  args: {
    side: 'bottom',
    sideOffset: 4,
    align: 'start',
    alignOffset: 0,
    disabled: false,
    color: 'neutral',
    inset: false
  },
  render: ({ side, sideOffset, align, alignOffset, color, inset, ...args }) => (
    <DropdownMenu {...args}>
      <DropdownMenuTrigger render={<Button variant='outline' />}>Open the menu</DropdownMenuTrigger>
      <DropdownMenuContent
        side={side}
        sideOffset={sideOffset}
        align={align}
        alignOffset={alignOffset}
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel inset={inset}>Gringotts</DropdownMenuLabel>
          <DropdownMenuItem color={color} inset={inset}>
            Vault holder
          </DropdownMenuItem>
          <DropdownMenuItem color={color} inset={inset}>
            Galleon balance
          </DropdownMenuItem>
          <DropdownMenuItem color={color} inset={inset}>
            Vault settings
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem>Disapparate</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Open the menu' }))
    await screen.findByRole('menu')
    await expect(screen.getByRole('menuitem', { name: 'Vault holder' })).toBeInTheDocument()

    // Escape dismisses the menu.
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  }
})

/** The disabled item stays in the list but takes no action; a disabled trigger never opens the menu. */
export const States = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<DropdownMenu>
  <DropdownMenuTrigger render={<Button variant='outline' />}>Spells item</DropdownMenuTrigger>
  <DropdownMenuContent>
    <DropdownMenuGroup>
      <DropdownMenuItem>Gemino</DropdownMenuItem>
      <DropdownMenuItem disabled>Archive (Ministry pending)</DropdownMenuItem>
      <DropdownMenuItem>Evanesco</DropdownMenuItem>
    </DropdownMenuGroup>
  </DropdownMenuContent>
</DropdownMenu>

// A disabled trigger never opens: <DropdownMenuTrigger disabled>…</DropdownMenuTrigger>`
      }
    }
  },
  render: () => (
    <Axis axis='disabled' rows={['item', 'trigger'] as const}>
      {(part) => (
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant='outline' />} disabled={part === 'trigger'}>
            Spells {part}
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuGroup>
              <DropdownMenuItem>Gemino</DropdownMenuItem>
              <DropdownMenuItem disabled={part === 'item'}>
                Archive (Ministry pending)
              </DropdownMenuItem>
              <DropdownMenuItem>Evanesco</DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    const item = within(cellOf(canvasElement, 'disabled', 'item')).getByRole('button', {
      name: 'Spells item'
    })
    await userEvent.click(item)
    await screen.findByRole('menu')
    const archive = screen.getByRole('menuitem', { name: 'Archive (Ministry pending)' })
    await expect(archive).toHaveAttribute('data-disabled')
    // Menu rows dim but keep the default cursor, unlike a form control.
    await expectDisabledLook(archive, { text: true, cursor: false })
    // Choosing it does nothing: the menu stays open.
    await userEvent.click(archive)
    await expect(screen.getByRole('menu')).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())

    const trigger = within(cellOf(canvasElement, 'disabled', 'trigger')).getByRole('button', {
      name: 'Spells trigger'
    })
    await expect(trigger).toBeDisabled()
    await expectDisabledLook(trigger, { text: true })
  }
})

const colorInColors = (name: string) =>
  getComputedStyle(screen.getByRole('menuitem', { name })).color

/** The item `color`: `primary` marks the recommended item, `critical` the one that destroys something. */
export const Colors = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<DropdownMenu>
  <DropdownMenuTrigger render={<Button variant='outline' />}>Prophet article options</DropdownMenuTrigger>
  <DropdownMenuContent>
    <DropdownMenuItem>Revise</DropdownMenuItem>
    <DropdownMenuItem color='primary'>Gemino</DropdownMenuItem>
    <DropdownMenuSeparator />
    <DropdownMenuItem color='critical'>Evanesco</DropdownMenuItem>
  </DropdownMenuContent>
</DropdownMenu>`
      }
    }
  },
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant='outline' />}>
        Prophet article options
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>Revise</DropdownMenuItem>
        <DropdownMenuItem color='primary'>Gemino</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem color='critical'>Evanesco</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Prophet article options' }))
    await screen.findByRole('menu')
    // Three roles, three text colors.
    await expect(
      new Set([colorInColors('Revise'), colorInColors('Gemino'), colorInColors('Evanesco')]).size
    ).toBe(3)
  }
})

/** A glyph before the label; it is decoration, so each item is still named by its label. */
export const Icons = meta.story({
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant='outline' />}>Owl post</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem icon={Mail}>Send an owl</DropdownMenuItem>
        <DropdownMenuItem icon={Copy}>Gemino</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem icon={Bin} color='critical'>
          Evanesco
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Owl post' }))
    await screen.findByRole('menu')
    for (const name of ['Send an owl', 'Gemino', 'Evanesco']) {
      // The name is the label alone, and the hidden glyph comes first.
      const item = screen.getByRole('menuitem', { name })
      await expect(item).toHaveAccessibleName(name)
      await expect(item.firstElementChild?.tagName.toLowerCase()).toBe('svg')
      await expect(item.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    }
    // The glyph takes the item's text color, so a critical item's glyph is critical too.
    const evanesco = screen.getByRole('menuitem', { name: 'Evanesco' })
    await expect(getComputedStyle(evanesco.firstElementChild ?? evanesco).color).toBe(
      getComputedStyle(evanesco).color
    )
  }
})

export const Checkboxes = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<DropdownMenu>
  <DropdownMenuTrigger render={<Button variant='outline' />}>Map options</DropdownMenuTrigger>
  <DropdownMenuContent>
    <DropdownMenuGroup>
      <DropdownMenuLabel>Enchantments</DropdownMenuLabel>
      <DropdownMenuCheckboxItem defaultChecked>Show whispers</DropdownMenuCheckboxItem>
      <DropdownMenuCheckboxItem>Show traces</DropdownMenuCheckboxItem>
    </DropdownMenuGroup>
    <DropdownMenuSeparator />
    <DropdownMenuRadioGroup defaultValue='bottom'>
      <DropdownMenuLabel>Map position</DropdownMenuLabel>
      <DropdownMenuRadioItem value='top'>Ceiling</DropdownMenuRadioItem>
      <DropdownMenuRadioItem value='bottom'>Floor</DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
  </DropdownMenuContent>
</DropdownMenu>`
      }
    }
  },
  name: 'Checkbox and radio items',
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant='outline' />}>Map options</DropdownMenuTrigger>
      <DropdownMenuContent>
        {/* Menu labels are Base UI GroupLabels — they must live inside a
            Group or RadioGroup. */}
        <DropdownMenuGroup>
          <DropdownMenuLabel>Enchantments</DropdownMenuLabel>
          <DropdownMenuCheckboxItem defaultChecked>Show whispers</DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem>Show traces</DropdownMenuCheckboxItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup defaultValue='bottom'>
          <DropdownMenuLabel>Map position</DropdownMenuLabel>
          <DropdownMenuRadioItem value='top'>Ceiling</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value='bottom'>Floor</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Map options' }))
    await screen.findByRole('menu')

    // Checkbox items toggle open state.
    const traces = screen.getByRole('menuitemcheckbox', { name: 'Show traces' })
    await expect(traces).toHaveAttribute('aria-checked', 'false')
    await userEvent.click(traces)
    await expect(traces).toHaveAttribute('aria-checked', 'true')

    // Radio items switch exclusively.
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Ceiling' }))
    await expect(screen.getByRole('menuitemradio', { name: 'Ceiling' })).toHaveAttribute(
      'aria-checked',
      'true'
    )
    await expect(screen.getByRole('menuitemradio', { name: 'Floor' })).toHaveAttribute(
      'aria-checked',
      'false'
    )
  }
})

export const RadioGroup = meta.story({
  name: 'Radio group',
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant='outline' />}>
        Incantation size
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {/* Menu labels are Base UI GroupLabels — they must live inside a
            Group or RadioGroup. */}
        <DropdownMenuRadioGroup defaultValue='medium'>
          <DropdownMenuLabel>Scroll size</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuRadioItem value='small'>Imp</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value='medium'>Wizard</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value='large'>Giant</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
})

export const Shortcuts = meta.story({
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant='outline' />}>
        Edit the Prophet
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>
          Sever
          <DropdownMenuShortcut>⌘X</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem>
          Gemino
          <DropdownMenuShortcut>⌘C</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem>
          Reparo
          <DropdownMenuShortcut>⌘V</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem>
          Select every scroll
          <DropdownMenuShortcut>⌘A</DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
})

export const Submenu = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<DropdownMenu>
  <DropdownMenuTrigger render={<Button variant='outline' />}>Quill actions</DropdownMenuTrigger>
  <DropdownMenuContent>
    <DropdownMenuItem>
      New article
      <DropdownMenuShortcut>⌘N</DropdownMenuShortcut>
    </DropdownMenuItem>
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>Send by Owl</DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        <DropdownMenuItem>Email the Prophet</DropdownMenuItem>
        <DropdownMenuItem>Gemino the link</DropdownMenuItem>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
    <DropdownMenuSeparator />
    <DropdownMenuItem color='critical'>
      Evanesco
      <DropdownMenuShortcut>⌘⌫</DropdownMenuShortcut>
    </DropdownMenuItem>
  </DropdownMenuContent>
</DropdownMenu>`
      }
    }
  },
  name: 'Submenu, shortcuts, critical',
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant='outline' />}>Quill actions</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>
          New article
          <DropdownMenuShortcut>⌘N</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Send by Owl</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuItem>Email the Prophet</DropdownMenuItem>
            <DropdownMenuItem>Gemino the link</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem color='critical'>
          Evanesco
          <DropdownMenuShortcut>⌘⌫</DropdownMenuShortcut>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
})

function Vault({ defaultOpen }: { defaultOpen?: boolean }) {
  return (
    <DropdownMenu defaultOpen={defaultOpen}>
      <DropdownMenuTrigger render={<Button variant='outline' />}>Open the menu</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>Vault holder</DropdownMenuItem>
        <DropdownMenuItem>Galleon balance</DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Send by Owl</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuItem>Email the Prophet</DropdownMenuItem>
            <DropdownMenuItem>Gemino the link</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuItem color='critical'>Mischief managed</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// The a11y gate runs after `play`, when a menu a play opened has closed again: this story keeps
// the menu open so the gate checks it.
export const Open = meta.story({
  render: () => <Vault defaultOpen />,
  play: async () => {
    const menu = await screen.findByRole('menu')
    await waitFor(() => expect(menu).toBeVisible())
    await expect(within(menu).getByRole('menuitem', { name: 'Vault holder' })).toBeVisible()
    // Forced colors drop the ring's shadow, so the popup draws its edge as an outline.
    await expectForcedColors(menu, ['outline'])
  }
})

const highlighted = () =>
  screen.queryAllByRole('menuitem').find((item) => item.hasAttribute('data-highlighted'))
const popup = () => screen.queryByRole('menu')

const highlightedName = () => highlighted()?.textContent ?? null

/** Enter, Space, or ArrowDown opens the menu; the arrows, Home, End, and typeahead move a visible highlight; Escape closes it and returns focus. */
export const Keyboard = meta.story({
  render: () => <Vault />,
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole('button', { name: 'Open the menu' })

    await userEvent.tab()
    await expect(trigger).toHaveFocus()
    // Each key opens the menu only while it is closed: once it is open, focus is inside it.
    await pressUntil('{Enter}', () => expect(screen.getByRole('menu')).toBeVisible(), {
      when: () => !screen.queryByRole('menu')
    })
    await pressUntil('{Escape}', gone(popup))
    await waitFor(() => expect(trigger).toHaveFocus())
    await pressUntil(' ', () => expect(screen.getByRole('menu')).toBeVisible(), {
      when: () => !screen.queryByRole('menu')
    })
    await pressUntil('{Escape}', gone(popup))
    await waitFor(() => expect(trigger).toHaveFocus())
    await pressUntil('{ArrowDown}', () => expect(screen.getByRole('menu')).toBeVisible(), {
      when: () => !screen.queryByRole('menu')
    })

    // Home pins the start of the highlight, so each arrow's step is the same in every engine.
    await pressUntil('{Home}', () => expect(highlightedName()).toBe('Vault holder'))
    const first = screen.getByRole('menuitem', { name: 'Vault holder' })
    await expectHighlightedItem(first, screen.getByRole('menuitem', { name: 'Galleon balance' }))
    await pressUntil('{ArrowDown}', () => expect(highlightedName()).toBe('Galleon balance'), {
      when: () => highlightedName() === 'Vault holder'
    })
    await pressUntil('{ArrowUp}', () => expect(highlightedName()).toBe('Vault holder'), {
      when: () => highlightedName() === 'Galleon balance'
    })

    // End reaches the last item, and a critical item draws the highlight in its own color.
    await pressUntil('{End}', () => expect(highlightedName()).toBe('Mischief managed'))
    const critical = screen.getByRole('menuitem', { name: 'Mischief managed' })
    await expectHighlightedItem(critical, first)
    const primary = getComputedStyle(first, '::before').backgroundColor
    await waitFor(() =>
      expect(getComputedStyle(critical, '::before').backgroundColor).not.toBe(primary)
    )

    // Typing a letter highlights the next item that starts with it.
    await pressUntil('{Home}', () => expect(highlightedName()).toBe('Vault holder'))
    await pressUntil('g', () => expect(highlightedName()).toBe('Galleon balance'))

    // ArrowRight on the submenu trigger opens its submenu, and ArrowLeft closes it.
    await pressUntil('{ArrowDown}', () => expect(highlightedName()).toBe('Send by Owl'), {
      when: () => highlightedName() === 'Galleon balance'
    })
    await pressUntil('{ArrowRight}', () => expect(screen.getAllByRole('menu')).toHaveLength(2), {
      when: () => screen.getAllByRole('menu').length === 1
    })
    await pressUntil('{ArrowLeft}', () => expect(screen.getAllByRole('menu')).toHaveLength(1), {
      when: () => screen.getAllByRole('menu').length === 2
    })

    // Enter picks the highlighted item, closes the menu, and returns focus to the trigger.
    await pressUntil('{Home}', () => expect(highlightedName()).toBe('Vault holder'))
    // One press: the control that takes it already holds focus (asserted above), and a second press
    // could land on the trigger as focus returns to it and reopen the popup. The popup stays in the
    // page for its exit animation, so the wait is longer on a loaded runner.
    await userEvent.keyboard('{Enter}')
    await untilGone(popup)
    await waitFor(() => expect(trigger).toHaveFocus())
  }
})

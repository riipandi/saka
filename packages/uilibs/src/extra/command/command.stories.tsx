import * as stylex from '@stylexjs/stylex'
import { detectPlatform, formatForDisplay, useHotkey } from '@tanstack/react-hotkeys'
import * as React from 'react'
import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'
import preview from '../../../.storybook/preview'
import { Button } from '../../base/button'
import { expectHighlightedItem } from '../../contracts/control-sizes'
import { pressUntil } from '../../contracts/keyboard'
import { gone } from '../../contracts/overlay'
import { shadow } from '../../styles/colors.stylex'
import { container } from '../../styles/tokens.stylex'
import { Kbd, KbdGroup } from '../kbd'
import { Command, CommandDialog, CommandEmpty } from './command'
import { CommandList, CommandSeparator, CommandShortcut } from './command'
import { CommandGroup, CommandInput, CommandItem } from './command'

const meta = preview.meta({
  title: 'Extra Components/Command',
  component: Command,
  parameters: { layout: 'centered' }
})

const commands = [
  { value: 'expelliarmus', label: 'Expelliarmus', group: 'Spells' },
  { value: 'expecto-patronum', label: 'Expecto Patronum', group: 'Spells' },
  { value: 'wingardium-leviosa', label: 'Wingardium Leviosa', group: 'Spells' },
  { value: 'potions', label: 'Potions', group: 'Subjects', shortcut: '⌘P' },
  { value: 'divination', label: 'Divination', group: 'Subjects', shortcut: '⌘B' },
  {
    value: 'defence-against-the-dark-arts',
    label: 'Defence Against the Dark Arts',
    group: 'Subjects',
    shortcut: '⌘S'
  }
]

type CommandEntry = (typeof commands)[number]

// Base UI erases the item type, so narrow with a guard before reading it.
const itemLabel = (item: unknown): string =>
  typeof item === 'object' && item !== null && 'label' in item ? String(item.label) : ''

const commandGroups = [
  {
    value: 'spells',
    label: 'Spells',
    items: [
      { value: 'expelliarmus', label: 'Expelliarmus' },
      { value: 'expecto-patronum', label: 'Expecto Patronum' }
    ]
  },
  {
    value: 'subjects',
    label: 'Subjects',
    items: [
      { value: 'potions', label: 'Potions', shortcut: '⌘P' },
      { value: 'divination', label: 'Divination', shortcut: '⌘B' }
    ]
  }
]

const spells = [
  'Accio',
  'Aguamenti',
  'Alohomora',
  'Anapneo',
  'Aparecium',
  'Ascendio',
  'Bombarda',
  'Colloportus',
  'Confringo',
  'Confundo',
  'Descendo',
  'Deprimo',
  'Duro',
  'Engorgio',
  'Episkey',
  'Expelliarmus',
  'Expecto Patronum',
  'Ferula',
  'Finite Incantatem',
  'Flagrate',
  'Glisseo',
  'Homenum Revelio',
  'Immobulus',
  'Impedimenta',
  'Incendio',
  'Lumos',
  'Meteolojinx Recanto',
  'Muffliato',
  'Nox',
  'Obliviate',
  'Petrificus Totalus',
  'Prior Incantato',
  'Protego',
  'Reducio',
  'Rennervate',
  'Reparo',
  'Riddikulus',
  'Silencio',
  'Sonorus',
  'Stupefy',
  'Wingardium Leviosa'
].map((label) => ({ label, value: label }))

const styles = stylex.create({
  root: {
    maxWidth: container.xlarge
  }
})

// The placeholder belongs to `CommandInput`; the rest are root props.
type PlaygroundArgs = React.ComponentProps<typeof Command> &
  Pick<React.ComponentProps<typeof CommandInput>, 'placeholder'>

export const Playground = meta.type<{ args: PlaygroundArgs }>().story({
  parameters: {
    controls: { disable: false, include: ['placeholder', 'autoHighlight', 'disabled'] },
    docs: {
      source: {
        code: `<Command items={commands} itemToStringValue={(item) => item.label}>
  <CommandInput placeholder='Cast a spell or search…' />
  <CommandEmpty>No spells found.</CommandEmpty>
  <CommandList>
    {(item) => (
      <CommandItem key={item.value} value={item}>
        {item.label}
        {item.shortcut && <CommandShortcut>{item.shortcut}</CommandShortcut>}
      </CommandItem>
    )}
  </CommandList>
</Command>`
      }
    }
  },
  argTypes: {
    placeholder: { control: 'text' },
    autoHighlight: { control: 'boolean' },
    disabled: { control: 'boolean' }
  },
  args: { placeholder: 'Cast a spell or search…', autoHighlight: true, disabled: false },
  render: ({ placeholder, ...args }) => (
    <Command items={commands} itemToStringValue={itemLabel} {...args} style={styles.root}>
      <CommandInput placeholder={placeholder} />
      <CommandEmpty>No spells found.</CommandEmpty>
      <CommandList>
        {(item: CommandEntry) => (
          <CommandItem key={item.value} value={item}>
            {item.label}
            {item.shortcut && <CommandShortcut>{item.shortcut}</CommandShortcut>}
          </CommandItem>
        )}
      </CommandList>
    </Command>
  ),
  play: async ({ canvas }) => {
    const input = canvas.getByPlaceholderText('Cast a spell or search…')

    // On the page the palette draws its own 1px edge, since its fill is the page's. The root is
    // the input's field wrapper's parent.
    const root = input.parentElement?.parentElement
    if (!root) throw new Error('No command root')
    await expect(getComputedStyle(root).borderTopWidth).toBe('1px')
    await expect(getComputedStyle(root).borderTopStyle).toBe('solid')

    // Typing filters the command list.
    await userEvent.type(input, 'expecto')
    await waitFor(() => expect(screen.getByText('Expecto Patronum')).toBeInTheDocument())

    // The first match is highlighted (`autoHighlight`) and says so.
    await expectHighlightedItem(screen.getByRole('option', { name: /Expecto Patronum/ }))

    // No match shows the empty message.
    await userEvent.clear(input)
    await userEvent.type(input, 'aquamenti maxima')
    await waitFor(() => expect(screen.getByText('No spells found.')).toBeInTheDocument())
  }
})

export const Groups = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<Command items={groups}>
  <CommandInput placeholder='Cast a spell or search…' />
  <CommandEmpty>No spells found.</CommandEmpty>
  <CommandList>
    {(group) => (
      <Fragment key={group.value}>
        <CommandGroup heading={group.label}>
          {group.items.map((item) => (
            <CommandItem key={item.value} value={item}>
              {item.label}
              {item.shortcut && <CommandShortcut>{item.shortcut}</CommandShortcut>}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
      </Fragment>
    )}
  </CommandList>
</Command>`
      }
    }
  },
  render: () => (
    <Command items={commandGroups} style={styles.root}>
      <CommandInput placeholder='Cast a spell or search…' />
      <CommandEmpty>No spells found.</CommandEmpty>
      <CommandList>
        {(group: (typeof commandGroups)[number]) => (
          <React.Fragment key={group.value}>
            <CommandGroup heading={group.label}>
              {group.items.map((item) => (
                <CommandItem key={item.value} value={item}>
                  {item.label}
                  {'shortcut' in item && item.shortcut && (
                    <CommandShortcut>{item.shortcut}</CommandShortcut>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
            {group.value !== commandGroups[commandGroups.length - 1]?.value && <CommandSeparator />}
          </React.Fragment>
        )}
      </CommandList>
    </Command>
  )
})

export const Scrollable = meta.story({
  render: () => (
    <Command items={spells} itemToStringValue={itemLabel} style={styles.root}>
      <CommandInput placeholder='Search spells…' />
      <CommandEmpty>No spells found.</CommandEmpty>
      <CommandList>
        {(item: (typeof spells)[number]) => (
          <CommandItem key={item.value} value={item}>
            {item.label}
          </CommandItem>
        )}
      </CommandList>
    </Command>
  )
})

const picked = fn()

const highlighted = () =>
  screen.getAllByRole('option').find((option) => option.hasAttribute('data-highlighted'))

/**
 * `selected` makes the list a choice: it opens with that item highlighted and in view, so the arrows
 * move from it and Enter keeps it.
 */
export const Selected = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<Command items={spells} itemToStringValue={itemLabel} selected={protego}>
  <CommandInput placeholder='Search spells…' />
  <CommandList>
    {(item) => <CommandItem value={item}>{item.label}</CommandItem>}
  </CommandList>
</Command>`
      }
    }
  },
  render: () => (
    <Command
      items={spells}
      itemToStringValue={itemLabel}
      selected={spells.find((spell) => spell.value === 'Protego')}
      style={styles.root}
    >
      <CommandInput placeholder='Search spells…' />
      <CommandEmpty>No spells found.</CommandEmpty>
      <CommandList>
        {(item: (typeof spells)[number]) => (
          <CommandItem key={item.value} value={item} onClick={() => picked(item.label)}>
            {item.label}
          </CommandItem>
        )}
      </CommandList>
    </Command>
  ),
  play: async () => {
    picked.mockClear()
    const input = await screen.findByRole('combobox')
    await waitFor(() => expect(highlighted()).toHaveTextContent('Protego'))
    // In view: the row lies inside the list's box, which is far down a 41 item list.
    const list = screen.getByRole('listbox').getBoundingClientRect()
    const row = highlighted()!.getBoundingClientRect()
    await expect(row.top).toBeGreaterThanOrEqual(list.top - 1)
    await expect(row.bottom).toBeLessThanOrEqual(list.bottom + 1)
    await expect(input).toHaveValue('')
    await userEvent.click(input)
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(picked).toHaveBeenCalledWith('Protego'))
  }
})

export const DialogHotkey = meta.story({
  parameters: {
    docs: {
      source: {
        code: `const [open, setOpen] = useState(false)

// Toggle the dialog with Mod+J: Cmd on macOS, Ctrl on Windows and Linux.
useHotkey('Mod+J', () => setOpen((prev) => !prev))

<Button variant='outline' onClick={() => setOpen(true)}>
  Open the Marauder's Map
  <KbdGroup>
    <Kbd>{formatForDisplay('Mod+J')}</Kbd>
  </KbdGroup>
</Button>
<CommandDialog open={open} onOpenChange={setOpen}>
  <Command items={commands} itemToStringValue={(item) => item.label}>
    <CommandInput placeholder='Cast a spell or search…' />
    <CommandEmpty>No spells found.</CommandEmpty>
    <CommandList>
      {(item) => (
        <CommandItem key={item.value} value={item} onClick={() => setOpen(false)}>
          {item.label}
        </CommandItem>
      )}
    </CommandList>
  </Command>
</CommandDialog>`
      }
    }
  },
  name: 'Keyboard shortcut',
  render: () => {
    const [open, setOpen] = React.useState(false)

    // Toggle the dialog with Mod+J — Cmd on macOS, Ctrl on Windows/Linux.
    useHotkey('Mod+J', () => setOpen((prev) => !prev))

    return (
      <>
        <Button variant='outline' onClick={() => setOpen(true)}>
          Open the Marauder's Map
          <KbdGroup>
            <Kbd>{formatForDisplay('Mod+J')}</Kbd>
          </KbdGroup>
        </Button>
        <CommandDialog open={open} onOpenChange={setOpen}>
          <Command items={commands} itemToStringValue={itemLabel}>
            <CommandInput placeholder='Cast a spell or search…' />
            <CommandEmpty>No spells found.</CommandEmpty>
            <CommandList>
              {(item: CommandEntry) => (
                <CommandItem key={item.value} value={item} onClick={() => setOpen(false)}>
                  {item.label}
                </CommandItem>
              )}
            </CommandList>
          </Command>
        </CommandDialog>
      </>
    )
  },
  play: async ({ canvas }) => {
    const modKey = detectPlatform() === 'mac' ? 'Meta' : 'Control'

    // The Mod+J hotkey toggles the dialog.
    await userEvent.keyboard(`{${modKey}>}j{/${modKey}}`)
    await screen.findByRole('dialog')
    await userEvent.keyboard(`{${modKey}>}j{/${modKey}}`)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    // Opening via the button mounts the command dialog.
    await userEvent.click(canvas.getByRole('button', { name: /marauder's map/i }))
    await screen.findByRole('dialog')

    // Selecting an item closes the dialog.
    await userEvent.click(screen.getByText('Potions'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  }
})

export const TranslatedDialog = meta.story({
  render: () => (
    <CommandDialog
      open
      labels={{ title: 'Palet perintah', description: 'Cari perintah untuk dijalankan' }}
    >
      <Command items={commands} itemToStringValue={itemLabel}>
        <CommandInput placeholder='Cari…' labels={{ search: 'Cari perintah' }} />
        <CommandList>
          {(item: CommandEntry) => (
            <CommandItem key={item.value} value={item}>
              {item.label}
            </CommandItem>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  ),
  play: async () => {
    const dialog = await screen.findByRole('dialog', { name: 'Palet perintah' })
    await expect(dialog).toHaveAccessibleDescription('Cari perintah untuk dijalankan')
    // The search field has its own name, translated by its `labels`, not the placeholder.
    await expect(within(dialog).getByRole('combobox', { name: 'Cari perintah' })).toBeVisible()

    // The dialog's own ring is the edge: the palette inside draws none, and the dialog lifts with
    // the overlay shadow token, the same as any other dialog.
    const input = within(dialog).getByPlaceholderText('Cari…')
    const root = input.parentElement?.parentElement
    if (!root) throw new Error('No command root')
    await expect(getComputedStyle(root).borderTopWidth).toBe('0px')
    const probe = document.createElement('div')
    probe.style.boxShadow = shadow.overlay
    document.body.append(probe)
    const overlay = getComputedStyle(probe).boxShadow
    probe.remove()
    await expect(getComputedStyle(dialog).boxShadow.endsWith(overlay)).toBe(true)
  }
})

function Palette({
  open,
  onOpenChange,
  onRun
}: {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  onRun?: (label: string) => void
}) {
  return (
    <CommandDialog
      open={open}
      defaultOpen={open === undefined ? true : undefined}
      onOpenChange={onOpenChange}
    >
      <Command items={commands} itemToStringValue={itemLabel}>
        <CommandInput placeholder='Cast a spell or search…' />
        <CommandEmpty>No spells found.</CommandEmpty>
        <CommandList>
          {(item: CommandEntry) => (
            <CommandItem key={item.value} value={item} onClick={() => onRun?.(item.label)}>
              {item.label}
            </CommandItem>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}

// The a11y gate runs after `play`, when a dialog a play opened has closed again: this story keeps
// the palette open so the gate checks it.
export const Open = meta.story({
  render: () => <Palette />,
  play: async () => {
    const dialog = await screen.findByRole('dialog', { name: 'Command Palette' })
    await waitFor(() => expect(dialog).toBeVisible())
    await expect(within(dialog).getAllByRole('option')).toHaveLength(commands.length)
    // A placeholder is not a name: the field is named `Search` by default.
    await expect(within(dialog).getByRole('combobox', { name: 'Search' })).toBeVisible()
  }
})

// Records the commands the palette runs; the play resets it, so the light and dark runs do not share.
const run = fn()

const options = () => screen.queryAllByRole('option')

const index = () => options().findIndex((option) => option.hasAttribute('data-highlighted'))

/** The arrows move a visible highlight through the list, typing filters it, Enter runs the highlighted command, and Escape closes the palette. */
export const Keyboard = meta.story({
  render: () => <Palette onRun={run} />,
  play: async () => {
    run.mockClear()

    // The palette opens with focus in the input. Nothing is highlighted until the arrows or typing set it.
    await screen.findByRole('dialog')
    const input = await screen.findByRole('combobox')
    await waitFor(() => expect(input).toHaveFocus())

    // ArrowDown highlights a command and then the next; ArrowUp goes back. The input keeps focus.
    await pressUntil('{ArrowDown}', () => expect(index()).toBeGreaterThanOrEqual(0), {
      when: () => index() < 0
    })
    const first = index()
    await pressUntil('{ArrowDown}', () => expect(index()).toBe(first + 1), {
      when: () => index() === first
    })
    // The highlight fades in, so its colors are read once settled.
    await waitFor(() => expectHighlightedItem(options()[first + 1]!, options()[first]))
    await pressUntil('{ArrowUp}', () => expect(index()).toBe(first), {
      when: () => index() === first + 1
    })
    await expect(input).toHaveFocus()

    // Typing filters the list, and `autoHighlight` highlights the first match.
    await userEvent.type(input, 'potions')
    await waitFor(() => expect(options()).toHaveLength(1))
    await waitFor(() => expect(index()).toBe(0))

    // One press: the highlighted command is the only match (asserted above). Enter runs it and
    // the palette stays open, because closing is the page's choice: `Command` does not close itself.
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(run).toHaveBeenCalledWith('Potions'))
    await expect(screen.getByRole('dialog')).toBeVisible()

    // Escape closes the palette at once, and the query does not need clearing first. The key is
    // dispatched natively, not through `userEvent`: Storybook wraps `userEvent` in a React `act`
    // scope, and in WebKit Base UI blurs the focused input while the dialog closes (to stop Safari
    // scrolling), which updates the highlight inside that scope and logs `act` warnings the gate
    // counts as failures. Without the wrapper the same close runs clean. It repeats
    // until the dialog is gone, because WebKit can lose a key sent while the dialog settles.
    await expect(input).toHaveValue('potions')
    await waitFor(() => {
      if (screen.queryByRole('dialog')) {
        input.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })
        )
      }
      return gone(() => screen.queryByRole('dialog'))()
    })
  }
})

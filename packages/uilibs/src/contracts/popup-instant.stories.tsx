import { expect, screen, userEvent, waitFor } from 'storybook/test'
import preview from '../../.storybook/preview'
import { Button } from '../base/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '../base/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../base/select'
import { pressUntil } from './keyboard'

const meta = preview.meta({
  title: 'Foundations/Instant popups',
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A popup opened from the keyboard appears at once: Base UI marks it `data-instant`, and the shared popup motion then takes no time. A popup opened by a pointer keeps its short transition.'
      }
    }
  }
})

const popup = (role: 'listbox' | 'menu') => screen.queryByRole(role)

/** The transition the popup around `role` runs, read once it is open. */
function motion(role: 'listbox' | 'menu') {
  const box = popup(role)?.closest('[data-open][data-side]')
  if (!box) throw new Error(`No open popup around the ${role}`)
  return {
    instant: box.hasAttribute('data-instant'),
    seconds: Number.parseFloat(getComputedStyle(box).transitionDuration)
  }
}

async function expectInstantFromKeyboard(trigger: HTMLElement, role: 'listbox' | 'menu') {
  await userEvent.click(trigger)
  await screen.findByRole(role)
  // Base UI turns transitions off for the frame it measures the popup in, so the read waits for it.
  await waitFor(() => expect(motion(role).seconds).toBeGreaterThan(0))
  await expect(motion(role).instant).toBe(false)
  await pressUntil('{Escape}', () => expect(popup(role)).toBeNull())

  trigger.focus()
  await userEvent.keyboard('{Enter}')
  await screen.findByRole(role)
  const box = popup(role)?.closest('[data-side]')
  await waitFor(() => expect(box).not.toHaveAttribute('data-starting-style'))
  await expect(motion(role)).toEqual({ instant: true, seconds: 0 })
  await pressUntil('{Escape}', () => expect(popup(role)).toBeNull())
}

export const FromTheKeyboard = meta.story({
  name: 'From the keyboard',
  render: () => (
    <>
      <Select>
        <SelectTrigger aria-label='House'>
          <SelectValue placeholder='Select a house' />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value='gryffindor'>Gryffindor</SelectItem>
          <SelectItem value='ravenclaw'>Ravenclaw</SelectItem>
        </SelectContent>
      </Select>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant='outline'>Spells</Button>} />
        <DropdownMenuContent>
          <DropdownMenuItem>Lumos</DropdownMenuItem>
          <DropdownMenuItem>Alohomora</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  ),
  play: async ({ canvas }) => {
    await expectInstantFromKeyboard(canvas.getByRole('combobox', { name: 'House' }), 'listbox')
    await expectInstantFromKeyboard(canvas.getByRole('button', { name: 'Spells' }), 'menu')
  }
})

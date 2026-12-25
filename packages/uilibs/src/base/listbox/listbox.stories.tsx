import * as stylex from '@stylexjs/stylex'
import type { ComponentProps } from 'react'
import { expect, fn, userEvent, waitFor } from 'storybook/test'
import preview from '../../../.storybook/preview'
import { expectHighlightedItem } from '../../contracts/control-sizes'
import { pressUntil } from '../../contracts/keyboard'
import { container } from '../../styles/tokens.stylex'
import {
  Listbox,
  ListboxGroup,
  ListboxGroupLabel,
  ListboxItem,
  ListboxLabel,
  ListboxList
} from './listbox'

const meta = preview.meta({
  title: 'Base Components/Listbox',
  component: Listbox,
  parameters: { layout: 'centered' }
})

const styles = stylex.create({
  root: { maxWidth: '100%', width: container.small }
})

const houses = ['Gryffindor', 'Hufflepuff', 'Ravenclaw', 'Slytherin']

const ingredients = [
  { label: 'Wand cores', items: ['Phoenix feather', 'Dragon heartstring', 'Unicorn hair'] },
  { label: 'Potion ingredients', items: ['Bezoar', 'Asphodel', 'Wormwood'] }
]

type HousesProps = Pick<
  ComponentProps<typeof Listbox<string, boolean | 'opt-in'>>,
  'multiple' | 'disabled' | 'orientation' | 'activateOnFocus' | 'defaultValue' | 'onValueChange'
> & { disabledHouse?: string }

function Houses({ disabledHouse, ...props }: HousesProps) {
  return (
    <div {...stylex.props(styles.root)}>
      <Listbox {...props}>
        <ListboxLabel>House</ListboxLabel>
        <ListboxList>
          {houses.map((house) => (
            <ListboxItem key={house} value={house} disabled={house === disabledHouse}>
              {house}
            </ListboxItem>
          ))}
        </ListboxList>
      </Listbox>
    </div>
  )
}

type PlaygroundArgs = Pick<HousesProps, 'multiple' | 'disabled' | 'orientation' | 'activateOnFocus'>

export const Playground = meta.type<{ args: PlaygroundArgs }>().story({
  // `multiple` changes the shape of the value, so the render remounts the list when it changes.
  parameters: {
    controls: {
      disable: false,
      include: ['multiple', 'disabled', 'orientation', 'activateOnFocus']
    }
  },
  argTypes: {
    multiple: { control: 'radio', options: [false, true, 'opt-in'] },
    disabled: { control: 'boolean' },
    orientation: { control: 'radio', options: ['vertical', 'horizontal'] },
    activateOnFocus: { control: 'boolean' }
  },
  args: { multiple: false, disabled: false, orientation: 'vertical', activateOnFocus: false },
  render: ({ multiple, disabled, orientation, activateOnFocus }) => (
    <Houses
      key={String(multiple)}
      multiple={multiple}
      disabled={disabled}
      orientation={orientation}
      activateOnFocus={activateOnFocus}
    />
  )
})

const options = (canvas: { getAllByRole: (role: string) => HTMLElement[] }) =>
  canvas
    .getAllByRole('option')
    .filter((option) => option.getAttribute('aria-selected') === 'true')
    .map((option) => option.textContent)

/** One value: a press on another option replaces it. */
export const Single = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<Listbox defaultValue='Ravenclaw'>
  <ListboxLabel>House</ListboxLabel>
  <ListboxList>
    <ListboxItem value='Gryffindor'>Gryffindor</ListboxItem>
    <ListboxItem value='Ravenclaw'>Ravenclaw</ListboxItem>
  </ListboxList>
</Listbox>`
      }
    }
  },
  render: () => <Houses defaultValue='Ravenclaw' />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('listbox', { name: 'House' })).toBeVisible()
    await expect(options(canvas)).toEqual(['Ravenclaw'])
    await userEvent.click(canvas.getByRole('option', { name: 'Slytherin' }))
    await waitFor(() => expect(options(canvas)).toEqual(['Slytherin']))
  }
})

/** `multiple`: each press toggles one option, and Shift with a press selects the range. */
export const Multiple = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<Listbox multiple defaultValue={['Gryffindor']}>
  <ListboxLabel>House</ListboxLabel>
  <ListboxList>…</ListboxList>
</Listbox>`
      }
    }
  },
  render: () => <Houses multiple defaultValue={['Gryffindor']} />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'true')
    await userEvent.click(canvas.getByRole('option', { name: 'Ravenclaw' }))
    await waitFor(() => expect(options(canvas)).toEqual(['Gryffindor', 'Ravenclaw']))
    await userEvent.click(canvas.getByRole('option', { name: 'Gryffindor' }))
    await waitFor(() => expect(options(canvas)).toEqual(['Ravenclaw']))
    // The range starts at the last pressed option.
    const user = userEvent.setup()
    await user.keyboard('{Shift>}')
    await user.click(canvas.getByRole('option', { name: 'Ravenclaw' }))
    await user.keyboard('{/Shift}')
    await waitFor(() => expect(options(canvas)).toEqual(['Gryffindor', 'Hufflepuff', 'Ravenclaw']))
  }
})

/** `multiple='opt-in'`: a press replaces the selection, and Control or Command with a press adds to it. */
export const OptInMultiple = meta.story({
  name: 'Opt-in multiple',
  parameters: {
    docs: {
      source: {
        code: `<Listbox multiple='opt-in' activateOnFocus>
  <ListboxLabel>House</ListboxLabel>
  <ListboxList>…</ListboxList>
</Listbox>`
      }
    }
  },
  render: () => <Houses multiple='opt-in' activateOnFocus defaultValue={['Gryffindor']} />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('option', { name: 'Ravenclaw' }))
    await waitFor(() => expect(options(canvas)).toEqual(['Ravenclaw']))
    const modifier = /mac/i.test(navigator.platform) ? 'Meta' : 'Control'
    const user = userEvent.setup()
    await user.keyboard(`{${modifier}>}`)
    await user.click(canvas.getByRole('option', { name: 'Slytherin' }))
    await user.keyboard(`{/${modifier}}`)
    await waitFor(() => expect(options(canvas)).toEqual(['Ravenclaw', 'Slytherin']))
  }
})

export const Groups = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<Listbox>
  <ListboxLabel>Ingredient</ListboxLabel>
  <ListboxList>
    <ListboxGroup>
      <ListboxGroupLabel>Wand cores</ListboxGroupLabel>
      <ListboxItem value='phoenix'>Phoenix feather</ListboxItem>
    </ListboxGroup>
    <ListboxGroup>
      <ListboxGroupLabel>Potion ingredients</ListboxGroupLabel>
      <ListboxItem value='bezoar'>Bezoar</ListboxItem>
    </ListboxGroup>
  </ListboxList>
</Listbox>`
      }
    }
  },
  render: () => (
    <div {...stylex.props(styles.root)}>
      <Listbox>
        <ListboxLabel>Ingredient</ListboxLabel>
        <ListboxList>
          {ingredients.map((group) => (
            <ListboxGroup key={group.label}>
              <ListboxGroupLabel>{group.label}</ListboxGroupLabel>
              {group.items.map((item) => (
                <ListboxItem key={item} value={item}>
                  {item}
                </ListboxItem>
              ))}
            </ListboxGroup>
          ))}
        </ListboxList>
      </Listbox>
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('group', { name: 'Potion ingredients' })).toBeVisible()
  }
})

const houseChanged = fn()

export const DisabledOptions = meta.story({
  name: 'Disabled options',
  render: () => <Houses disabledHouse='Hufflepuff' onValueChange={houseChanged} />,
  play: async ({ canvas }) => {
    houseChanged.mockClear()
    const disabled = canvas.getByRole('option', { name: 'Hufflepuff' })
    await expect(disabled).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(disabled)
    await expect(options(canvas)).toEqual([])
    await expect(houseChanged).not.toHaveBeenCalled()
  }
})

/** `orientation='horizontal'`: the options sit in a row that scrolls when it is too wide, and the left and right arrows move. */
export const Horizontal = meta.story({
  parameters: {
    overflow: 'allowed',
    docs: {
      source: {
        code: `<Listbox orientation='horizontal'>
  <ListboxLabel>House</ListboxLabel>
  <ListboxList>…</ListboxList>
</Listbox>`
      }
    }
  },
  render: () => <Houses orientation='horizontal' />,
  play: async ({ canvas }) => {
    const [first, second] = canvas.getAllByRole('option')
    if (!first || !second) throw new Error('No options')
    await expect(second.getBoundingClientRect().top).toBe(first.getBoundingClientRect().top)
    await userEvent.click(first)
    await pressUntil('{ArrowRight}', () => expect(second).toHaveFocus(), {
      when: () => document.activeElement === first
    })
  }
})

const focused = () => document.activeElement?.textContent ?? null

/** Tab lands on one option; the arrows, Home, End, and typeahead move; Space and Enter select. */
export const Keyboard = meta.story({
  render: () => <Houses multiple />,
  play: async ({ canvas }) => {
    await pressUntil('{Tab}', () => expect(focused()).toBe('Gryffindor'), {
      when: () => document.activeElement === document.body
    })
    await pressUntil('{ArrowDown}', () => expect(focused()).toBe('Hufflepuff'), {
      when: () => focused() === 'Gryffindor'
    })
    await expectHighlightedItem(
      canvas.getByRole('option', { name: 'Hufflepuff' }),
      canvas.getByRole('option', { name: 'Slytherin' })
    )
    await pressUntil('{ArrowUp}', () => expect(focused()).toBe('Gryffindor'), {
      when: () => focused() === 'Hufflepuff'
    })
    await pressUntil('{End}', () => expect(focused()).toBe('Slytherin'))
    await pressUntil('{Home}', () => expect(focused()).toBe('Gryffindor'))

    await userEvent.keyboard(' ')
    await waitFor(() => expect(options(canvas)).toEqual(['Gryffindor']))
    // Shift with an arrow grows the selection from the option it started at.
    await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}')
    await waitFor(() => expect(options(canvas)).toEqual(['Gryffindor', 'Hufflepuff']))

    await pressUntil('r', () => expect(focused()).toBe('Ravenclaw'))
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(options(canvas)).toContain('Ravenclaw'))
  }
})

import * as stylex from '@stylexjs/stylex'
import { expect, fn, screen, userEvent, waitFor } from 'storybook/test'
import preview from '../../../.storybook/preview'
import { Field, FieldError, FieldLabel } from '../../base/field'
import {
  cellOf,
  controlSizeNames,
  controlVariantNames,
  expectControlHeights,
  expectControlVariants,
  expectDisabledLook
} from '../../contracts/control-sizes'
import { pressUntil } from '../../contracts/keyboard'
import { expectForcedColors } from '../../contracts/motion'
import { highlightedIndex, untilGone } from '../../contracts/overlay'
import { Axis } from '../../contracts/story-axes'
import { controlSizes, controlVariants } from '../../styles/control.stylex'
import { container } from '../../styles/tokens.stylex'
import { InputPhone } from './input-phone'

const meta = preview.meta({
  title: 'Extra Components/InputPhone',
  component: InputPhone,
  parameters: { layout: 'centered' }
})

const styles = stylex.create({
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    width: container.medium
  },
  wrap: {
    width: container.medium
  }
})

export const Playground = meta.story({
  parameters: {
    controls: {
      disable: false,
      include: [
        'size',
        'variant',
        'disabled',
        'invalid',
        'readOnly',
        'withCountrySelect',
        'addInternationalOption'
      ]
    }
  },
  argTypes: {
    size: { control: 'radio', options: Object.keys(controlSizes) },
    variant: { control: 'radio', options: Object.keys(controlVariants) },
    disabled: { control: 'boolean' },
    invalid: { control: 'boolean' },
    readOnly: { control: 'boolean' },
    withCountrySelect: { control: 'boolean' },
    addInternationalOption: { control: 'boolean' }
  },
  args: {
    size: 'medium',
    variant: 'outline',
    disabled: false,
    invalid: false,
    readOnly: false,
    withCountrySelect: true,
    addInternationalOption: true
  },
  render: (args) => (
    <div {...stylex.props(styles.wrap)}>
      <InputPhone aria-label='Phone number' {...args} />
    </div>
  )
})

/** Every fill of the control; each has the focus ring, only `outline` has the 3:1 edge at rest. */
export const Variants = meta.story({
  parameters: {
    docs: { source: { code: `<InputPhone variant='faded' aria-label='Phone faded' />` } }
  },
  render: () => (
    <Axis axis='variant' rows={controlVariantNames}>
      {(variant) => <InputPhone variant={variant} aria-label={`Phone ${variant}`} />}
    </Axis>
  ),
  play: async ({ canvasElement }) => expectControlVariants(canvasElement)
})

export const Sizes = meta.story({
  parameters: {
    docs: { source: { code: `<InputPhone size='large' aria-label='Phone large' />` } }
  },
  render: () => (
    <Axis axis='size' rows={controlSizeNames}>
      {(size) => <InputPhone size={size} aria-label={`Phone ${size}`} />}
    </Axis>
  ),
  play: async ({ canvasElement }) => expectControlHeights(canvasElement)
})

export const States = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<InputPhone aria-label='Owl line disabled' defaultCountry='US' placeholder='(555) 013-1692' disabled />

<InputPhone aria-label='Owl line readOnly' defaultCountry='US' value='+12135551234' readOnly />

<Field invalid>
  <FieldLabel htmlFor='phone-invalid'>Emergency contact</FieldLabel>
  <InputPhone id='phone-invalid' defaultCountry='US' placeholder='(555) 000-0000' invalid />
  <FieldError>Enter a valid phone number.</FieldError>
</Field>`
      }
    }
  },
  render: () => (
    <Axis axis='state' rows={['default', 'disabled', 'readOnly', 'invalid'] as const}>
      {(state) =>
        state === 'invalid' ? (
          <Field invalid>
            <FieldLabel htmlFor='phone-invalid'>Emergency contact</FieldLabel>
            <InputPhone
              id='phone-invalid'
              defaultCountry='US'
              placeholder='(555) 000-0000'
              invalid
            />
            <FieldError>Enter a valid phone number.</FieldError>
          </Field>
        ) : (
          <InputPhone
            aria-label={`Owl line ${state}`}
            defaultCountry='US'
            {...(state === 'readOnly'
              ? { value: '+12135551234', onValueChange: () => {}, readOnly: true }
              : { placeholder: '(555) 013-1692', disabled: state === 'disabled' })}
          />
        )
      }
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    const input = (state: string) => {
      const el = cellOf(canvasElement, 'state', state).querySelector('input[type="tel"]')
      if (!el) throw new Error(`No phone input for ${state}`)
      return el
    }
    const disabled = input('disabled')
    await expect(disabled).toBeDisabled()
    await userEvent.type(disabled, '123')
    await expect(disabled).toHaveValue('')
    const group = disabled.closest('[role="group"]')
    if (!group) throw new Error('No phone group')
    await expectDisabledLook(group, { text: true, edge: true, cursor: false })

    const readOnly = input('readOnly')
    await expect(readOnly).toHaveAttribute('readonly')
    await expect(readOnly).toHaveValue('+1 213 555 1234')

    await expect(
      cellOf(canvasElement, 'state', 'invalid').querySelector('[data-invalid]')
    ).not.toBeNull()
  }
})

export const WithLabel = meta.story({
  name: 'With label',
  render: () => (
    <Field style={styles.field}>
      <FieldLabel htmlFor='phone-labeled'>Owl office hotline</FieldLabel>
      <InputPhone id='phone-labeled' defaultCountry='GB' placeholder='020 7946 0958' />
    </Field>
  )
})

const listbox = () => screen.queryByRole('listbox')

/** The list ends with International, and picking it reports no country. */
export const International = meta.story({
  name: 'International option',
  args: { onCountryChange: fn() },
  render: ({ onCountryChange }) => (
    <div {...stylex.props(styles.wrap)}>
      <InputPhone
        defaultCountry='ID'
        placeholder='812 3456 7890'
        aria-label='Phone number'
        onCountryChange={onCountryChange}
      />
    </div>
  ),
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: /^Select country, Indonesia/ }))
    // The search field is named by `labels.searchCountry`, not left to its placeholder.
    await expect(
      await screen.findByRole('combobox', { name: 'Search country…' })
    ).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('option', { name: /International/ }))
    await waitFor(() => expect(args.onCountryChange).toHaveBeenLastCalledWith(undefined))
    await expect(
      canvas.getByRole('combobox', { name: 'Select country, International' })
    ).toBeVisible()
    await untilGone(listbox)
  }
})

/** `onValueChange` reports the E.164 value as it forms, and `''` when the field is cleared. */
export const ReportsValue = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<InputPhone aria-label='Phone number' defaultCountry='US' onValueChange={setPhone} />`
      }
    }
  },
  name: 'Reports value',
  args: { onValueChange: fn() },
  render: ({ onValueChange }) => (
    <div {...stylex.props(styles.wrap)}>
      <InputPhone aria-label='Phone number' defaultCountry='US' onValueChange={onValueChange} />
    </div>
  ),
  play: async ({ args, canvas }) => {
    const field = canvas.getByRole('textbox')
    await userEvent.type(field, '2135551234')
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith('+12135551234'))
    await userEvent.clear(field)
    await waitFor(() => expect(args.onValueChange).toHaveBeenLastCalledWith(''))
  }
})

export const RestrictedCountries = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<InputPhone countries={['ID', 'SG', 'MY']} defaultCountry='ID' placeholder='812 3456 7890' />`
      }
    }
  },
  name: 'Restricted countries',
  render: () => (
    <div {...stylex.props(styles.wrap)}>
      <InputPhone countries={['ID', 'SG', 'MY']} defaultCountry='ID' placeholder='812 3456 7890' />
    </div>
  )
})

export const WithDefaultValue = meta.story({
  name: 'With default value',
  render: () => (
    <div {...stylex.props(styles.wrap)}>
      <InputPhone aria-label='Phone number' value='+12135551234' onValueChange={() => {}} />
    </div>
  ),
  play: async ({ canvas }) => {
    const el = canvas.getByRole('textbox')
    await expect(el).toHaveValue('+1 213 555 1234')
  }
})

export const WithoutCountry = meta.story({
  name: 'Without country',
  render: () => (
    <Field style={styles.field}>
      <FieldLabel htmlFor='phone-no-country'>Ministry hotline</FieldLabel>
      <InputPhone id='phone-no-country' withCountrySelect={false} placeholder='(555) 123-4567' />
    </Field>
  ),
  play: async ({ canvas }) => {
    // No flag button rendered; the digits span the whole group.
    await expect(canvas.queryByRole('combobox')).toBeNull()
  }
})

/** The country button is named for the country it shows, and its flag carries the full name. */
export const CountryNames = meta.story({
  name: 'Country names',
  render: () => (
    <div {...stylex.props(styles.field)}>
      <InputPhone aria-label='Phone number' defaultCountry='US' />
      <InputPhone
        aria-label='Nomor telepon'
        defaultCountry='ID'
        labels={{ selectCountry: (country) => `Pilih negara, ${country}` }}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    const us = canvas.getByRole('combobox', { name: 'Select country, United States' })
    await waitFor(() => expect(us.querySelector('svg title')).toHaveTextContent('United States'))
    const id = canvas.getByRole('combobox', { name: 'Pilih negara, Indonesia' })
    await waitFor(() => expect(id.querySelector('svg title')).toHaveTextContent('Indonesia'))
  }
})

/**
 * Each flag is its own chunk: the list draws the flags of the rows in view, a row scrolled into view
 * draws its own, and the flag of a picked country reaches the trigger.
 */
export const LazyFlags = meta.story({
  name: 'Lazy flags',
  render: () => (
    <div {...stylex.props(styles.wrap)}>
      <InputPhone aria-label='Phone number' defaultCountry='US' />
    </div>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: /Select country/ }))
    const rows = await screen.findAllByRole('option')
    await expect(rows.length).toBeGreaterThan(200)
    await waitFor(() => expect(rows[0]!.querySelector('svg')).not.toBeNull())
    const drawn = () => rows.filter((row) => row.querySelector('svg')).length
    await expect(drawn()).toBeLessThan(40)

    const last = rows.at(-1)!
    // The opening list scrolls to the selected row a moment later and can undo one early scroll.
    await waitFor(async () => {
      last.scrollIntoView({ block: 'end' })
      await expect(last.querySelector('svg')).not.toBeNull()
    })

    await userEvent.click(last)
    const name = last.querySelector('svg title')?.textContent ?? ''
    await expect(name).not.toBe('')
    await waitFor(() =>
      expect(
        canvas.getByRole('combobox', { name: /Select country/ }).querySelector('svg title')
      ).toHaveTextContent(name)
    )
    await untilGone(listbox)
  }
})

// The a11y gate runs after `play`: this story leaves the country list open so the gate checks it.
export const Open = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<InputPhone aria-label='Phone number' defaultCountry='ID' />`
      }
    }
  },
  render: () => (
    <div {...stylex.props(styles.wrap)}>
      <InputPhone aria-label='Phone number' defaultCountry='ID' />
    </div>
  ),
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole('combobox', { name: /^Select country, Indonesia/ })
    await userEvent.click(trigger)
    const list = await screen.findByRole('listbox')
    await waitFor(() => expect(list).toBeVisible())
    // The list is anchored to the whole field, so it is as wide as the field and not as the button.
    const popup = list.closest('[data-side]')
    if (!(popup instanceof HTMLElement)) throw new Error('The list sits in a popup')
    // The popup is a dialog and takes the name of the button that opened it.
    await expect(popup).toHaveAccessibleName(/^Select country, Indonesia/)
    const field = canvas.getByRole('group')
    await expect(popup.getBoundingClientRect().width).toBeGreaterThanOrEqual(
      field.getBoundingClientRect().width - 8
    )
    // Forced colors drop the ring's shadow, so the popup draws its edge as an outline.
    await expectForcedColors(popup, ['outline'])
  }
})

/**
 * Tab reaches the country button before the digits. Enter opens the list and moves focus to its
 * search, typing narrows it, the arrows move the highlight, and Enter picks and moves focus on to
 * the digits. Escape closes the list and returns focus to the button.
 */
export const Keyboard = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<InputPhone aria-label='Phone number' defaultCountry='US' onCountryChange={setCountry} />`
      }
    }
  },
  args: { onCountryChange: fn() },
  render: ({ onCountryChange }) => (
    <div {...stylex.props(styles.wrap)}>
      <InputPhone aria-label='Phone number' defaultCountry='US' onCountryChange={onCountryChange} />
    </div>
  ),
  play: async ({ args, canvas }) => {
    const trigger = () => canvas.getByRole('combobox', { name: /^Select country/ })
    const expanded = () => trigger().getAttribute('aria-expanded') === 'true'

    await userEvent.tab()
    await expect(trigger()).toHaveFocus()

    await pressUntil('{Enter}', () => expect(screen.getByRole('listbox')).toBeVisible(), {
      when: () => !expanded()
    })
    const search = await screen.findByRole('combobox', { name: 'Search country…' })
    await waitFor(() => expect(search).toHaveFocus())

    // Typing narrows the list; ArrowDown highlights its first row, and Enter picks it.
    await userEvent.keyboard('Indo')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1))
    await pressUntil('{ArrowDown}', () => expect(highlightedIndex()).toBe(0), {
      when: () => highlightedIndex() < 0
    })
    await pressUntil('{Enter}', () => expect(args.onCountryChange).toHaveBeenLastCalledWith('ID'), {
      when: expanded
    })
    await untilGone(listbox)
    await waitFor(() => expect(trigger()).toHaveAccessibleName(/^Select country, Indonesia/))
    // A picked country sends the focus on to the digits.
    const digits = canvas.getByRole('textbox', { name: 'Phone number' })
    await expect(digits).toHaveFocus()

    // Escape closes a reopened list, keeps the country, and returns focus to the button.
    await userEvent.tab({ shift: true })
    await expect(trigger()).toHaveFocus()
    await pressUntil('{Enter}', () => expect(screen.getByRole('listbox')).toBeVisible(), {
      when: () => !expanded()
    })
    await pressUntil('{Escape}', () => expect(expanded()).toBe(false), { when: expanded })
    await untilGone(listbox)
    await expect(trigger()).toHaveAccessibleName(/^Select country, Indonesia/)
    await expect(trigger()).toHaveFocus()
  }
})

export const Interaction = meta.story({
  render: () => (
    <div {...stylex.props(styles.wrap)}>
      <InputPhone id='phone-typing' aria-label='Phone number' defaultCountry='US' />
    </div>
  ),
  play: async ({ canvas }) => {
    const el = canvas.getByRole('textbox')
    await userEvent.type(el, '2135551234')
    await expect(el).toHaveValue('(213) 555-1234')
  }
})

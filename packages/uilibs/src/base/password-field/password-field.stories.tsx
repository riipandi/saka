import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import preview from '../../../.storybook/preview'
import {
  cellOf,
  controlSizeNames,
  controlVariantNames,
  expectControlHeights,
  expectControlVariants,
  expectDisabledLook
} from '../../contracts/control-sizes'
import { pressUntil } from '../../contracts/keyboard'
import { Axis } from '../../contracts/story-axes'
import { controlSizes } from '../../styles/control.stylex'
import { container } from '../../styles/tokens.stylex'
import { Button } from '../button'
import { Field, FieldError, FieldLabel } from '../field'
import { PasswordField } from './password-field'

const meta = preview.meta({
  title: 'Base Components/PasswordField',
  component: PasswordField,
  parameters: { layout: 'centered' }
})

const styles = stylex.create({
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    width: container.medium
  }
})

export const Playground = meta.story({
  // `defaultRevealed` only seeds the state, so the render remounts the field when it changes.
  parameters: {
    controls: {
      disable: false,
      include: ['placeholder', 'size', 'variant', 'disabled', 'defaultRevealed', 'autoComplete']
    }
  },
  argTypes: {
    placeholder: { control: 'text' },
    size: { control: 'radio', options: Object.keys(controlSizes) },
    variant: { control: 'radio', options: controlVariantNames },
    autoComplete: { control: 'radio', options: ['current-password', 'new-password'] },
    disabled: { control: 'boolean' },
    defaultRevealed: { control: 'boolean' }
  },
  args: {
    placeholder: 'Enter the password...',
    size: 'medium',
    variant: 'outline',
    autoComplete: 'current-password',
    disabled: false,
    defaultRevealed: false
  },
  render: (args) => (
    <div {...stylex.props(styles.field)}>
      <PasswordField key={String(args.defaultRevealed)} {...args} />
    </div>
  )
})

/** Every fill of the control; each has the focus ring, only `outline` has the 3:1 edge at rest. */
export const Variants = meta.story({
  parameters: {
    docs: { source: { code: `<PasswordField variant='faded' aria-label='Password faded' />` } }
  },
  render: () => (
    <Axis axis='variant' rows={controlVariantNames}>
      {(variant) => <PasswordField variant={variant} aria-label={`Password ${variant}`} />}
    </Axis>
  ),
  play: async ({ canvasElement }) => expectControlVariants(canvasElement)
})

export const Sizes = meta.story({
  parameters: {
    docs: { source: { code: `<PasswordField size='large' aria-label='Password large' />` } }
  },
  render: () => (
    <Axis axis='size' rows={controlSizeNames}>
      {(size) => <PasswordField size={size} aria-label={`Password ${size}`} />}
    </Axis>
  ),
  play: async ({ canvasElement }) => expectControlHeights(canvasElement)
})

export const States = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<PasswordField aria-label='Passphrase disabled' placeholder='Sealed by the Ministry' disabled />

<Field invalid>
  <FieldLabel htmlFor='password-field-invalid'>Vault passphrase</FieldLabel>
  <PasswordField id='password-field-invalid' defaultValue='123' />
  <FieldError match>The passphrase must be at least 8 characters.</FieldError>
</Field>`
      }
    }
  },
  render: () => (
    <Axis axis='state' rows={['default', 'disabled', 'invalid'] as const}>
      {(state) =>
        state === 'invalid' ? (
          <Field invalid>
            <FieldLabel htmlFor='password-field-invalid'>Vault passphrase</FieldLabel>
            <PasswordField id='password-field-invalid' defaultValue='123' />
            <FieldError match>The passphrase must be at least 8 characters.</FieldError>
          </Field>
        ) : (
          <PasswordField
            aria-label={`Passphrase ${state}`}
            placeholder='Sealed by the Ministry'
            disabled={state === 'disabled'}
          />
        )
      }
    </Axis>
  ),
  play: async ({ canvas, canvasElement }) => {
    const disabled = cellOf(canvasElement, 'state', 'disabled').querySelector('input')
    if (!disabled) throw new Error('No password input for disabled')
    await expect(disabled).toBeDisabled()
    const group = disabled.parentElement
    if (!group) throw new Error('No password group')
    await expectDisabledLook(group, { text: true, edge: true, cursor: false })

    await expect(
      within(cellOf(canvasElement, 'state', 'disabled')).getByRole('button')
    ).toBeDisabled()

    const invalid = canvas.getByLabelText('Vault passphrase')
    await expect(invalid).toHaveAttribute('data-invalid')
  }
})

export const WithLabel = meta.story({
  name: 'With label',
  render: () => (
    <Field style={styles.field}>
      <FieldLabel htmlFor='password-field-labeled'>Vault passphrase</FieldLabel>
      <PasswordField id='password-field-labeled' placeholder='Pick a strong one...' />
    </Field>
  )
})

export const RevealedByDefault = meta.story({
  name: 'Revealed by default',
  render: () => (
    <div {...stylex.props(styles.field)}>
      <PasswordField defaultRevealed defaultValue='alohomora-2024' aria-label='Password' />
    </div>
  )
})

export const Controlled = meta.story({
  parameters: {
    docs: {
      source: {
        code: `const [revealed, setRevealed] = useState(false)

<PasswordField
  aria-label='Password'
  revealed={revealed}
  onRevealedChange={setRevealed}
  defaultValue='expecto-patronum'
/>`
      }
    }
  },
  render: () => {
    const [revealed, setRevealed] = React.useState(false)
    return (
      <div {...stylex.props(styles.field)}>
        <PasswordField
          aria-label='Password'
          revealed={revealed}
          onRevealedChange={setRevealed}
          defaultValue='expecto-patronum'
        />
        <Button variant='outline' onClick={() => setRevealed((value) => !value)}>
          External toggle
        </Button>
      </div>
    )
  }
})

/** The default hint is for sign-in; a sign-up or reset form names `new-password`, and an undefined prop keeps the default. */
export const AutoComplete = meta.story({
  name: 'Auto complete',
  render: () => (
    <div {...stylex.props(styles.field)}>
      <PasswordField aria-label='Sign in password' />
      <PasswordField aria-label='Reset password' autoComplete='new-password' />
      <PasswordField aria-label='Unset password' autoComplete={undefined} />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByLabelText('Sign in password')).toHaveAttribute(
      'autocomplete',
      'current-password'
    )
    await expect(canvas.getByLabelText('Reset password')).toHaveAttribute(
      'autocomplete',
      'new-password'
    )
    await expect(canvas.getByLabelText('Unset password')).toHaveAttribute(
      'autocomplete',
      'current-password'
    )
  }
})

export const Interaction = meta.story({
  render: () => (
    <div {...stylex.props(styles.field)}>
      <PasswordField id='password-field-toggle' placeholder='Type and toggle...' />
    </div>
  ),
  play: async ({ canvas }) => {
    const el = canvas.getByPlaceholderText('Type and toggle...')
    await userEvent.type(el, 'alohomora')
    await expect(el).toHaveAttribute('type', 'password')
    await expect(el).toHaveValue('alohomora')
    // One name for both states: `aria-pressed` carries the state, never "Hide password, pressed".
    const toggle = canvas.getByRole('button', { name: 'Show password', pressed: false })
    await userEvent.click(toggle)
    await expect(el).toHaveAttribute('type', 'text')
    await expect(toggle).toHaveAccessibleName('Show password')
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(canvas.queryByRole('button', { name: /hide/i })).toBeNull()
    await userEvent.click(toggle)
    await expect(el).toHaveAttribute('type', 'password')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  }
})

export const Translated = meta.story({
  render: () => (
    <PasswordField aria-label='Kata sandi' labels={{ toggle: 'Tampilkan kata sandi' }} />
  ),
  play: async ({ canvas }) => {
    const toggle = canvas.getByRole('button', { name: 'Tampilkan kata sandi' })
    await userEvent.click(toggle)
    await expect(toggle).toHaveAccessibleName('Tampilkan kata sandi')
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  }
})

/** Tab moves from the input to the toggle; Space and Enter press the toggle and focus stays on it. */
export const Keyboard = meta.story({
  render: () => (
    <div {...stylex.props(styles.field)}>
      <PasswordField aria-label='Vault passphrase' defaultValue='alohomora' />
    </div>
  ),
  play: async ({ canvas }) => {
    const input = canvas.getByLabelText('Vault passphrase')
    const toggle = canvas.getByRole('button', { name: 'Show password' })
    input.focus()
    await userEvent.tab()
    await waitFor(() => expect(toggle).toHaveFocus())
    await userEvent.tab({ shift: true })
    await waitFor(() => expect(input).toHaveFocus())
    await userEvent.tab()
    await waitFor(() => expect(toggle).toHaveFocus())

    // Space shows the value; Enter hides it again. The toggle keeps focus and its one name.
    await pressUntil(' ', () => expect(input).toHaveAttribute('type', 'text'), {
      when: () => input.getAttribute('type') === 'password'
    })
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(toggle).toHaveFocus()
    await pressUntil('{Enter}', () => expect(input).toHaveAttribute('type', 'password'), {
      when: () => input.getAttribute('type') === 'text'
    })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(toggle).toHaveAccessibleName('Show password')
    await expect(toggle).toHaveFocus()
  }
})

const submitted = fn()
const visibilityChanged = fn()

/** A submit hides the value and a reset restores the first visibility; the browser gets no autofill hint while it shows. */
export const InForm = meta.story({
  name: 'In a form',
  parameters: {
    docs: {
      source: {
        code: `<form onSubmit={signIn}>
  <Field name='passphrase'>
    <FieldLabel htmlFor='passphrase'>Vault passphrase</FieldLabel>
    <PasswordField id='passphrase' />
  </Field>
  <Button type='submit'>Open the vault</Button>
  <Button type='reset' variant='outline'>Reset</Button>
</form>`
      }
    }
  },
  render: () => (
    <form
      {...stylex.props(styles.field)}
      onSubmit={(event) => {
        event.preventDefault()
        submitted(new FormData(event.currentTarget).get('passphrase'))
      }}
    >
      <Field name='passphrase'>
        <FieldLabel htmlFor='password-field-form'>Vault passphrase</FieldLabel>
        <PasswordField id='password-field-form' onRevealedChange={visibilityChanged} />
      </Field>
      <Button type='submit'>Open the vault</Button>
      <Button type='reset' variant='outline'>
        Reset
      </Button>
    </form>
  ),
  play: async ({ canvas }) => {
    submitted.mockClear()
    visibilityChanged.mockClear()
    const input = canvas.getByLabelText('Vault passphrase')
    const toggle = canvas.getByRole('button', { name: 'Show password' })
    await expect(toggle).toHaveAttribute('aria-controls', input.id)

    await userEvent.type(input, 'alohomora')
    await userEvent.click(toggle)
    await expect(input).toHaveAttribute('type', 'text')
    await expect(input).toHaveAttribute('autocomplete', 'off')
    // The press on the toggle left the focus in the input, so typing goes on.
    await expect(input).toHaveFocus()

    await userEvent.click(canvas.getByRole('button', { name: 'Open the vault' }))
    await waitFor(() => expect(input).toHaveAttribute('type', 'password'))
    await expect(input).toHaveAttribute('autocomplete', 'current-password')
    await expect(submitted).toHaveBeenLastCalledWith('alohomora')
    await expect(visibilityChanged).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'form-submit' })
    )

    await userEvent.click(toggle)
    await expect(input).toHaveAttribute('type', 'text')
    await userEvent.click(canvas.getByRole('button', { name: 'Reset' }))
    await waitFor(() => expect(input).toHaveAttribute('type', 'password'))
    await expect(input).toHaveValue('')
    await expect(visibilityChanged).toHaveBeenLastCalledWith(
      false,
      expect.objectContaining({ reason: 'form-reset' })
    )
  }
})

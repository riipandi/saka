import * as stylex from '@stylexjs/stylex'
import type { ComponentProps } from 'react'
import { expect, fn, userEvent, waitFor, mocked } from 'storybook/test'
import preview from '../../../.storybook/preview'
import { cellOf, expectBoxSizes, expectDisabledLook } from '../../contracts/control-sizes'
import { expectForcedColors, mediaRules, pose } from '../../contracts/motion'
import { Axis } from '../../contracts/story-axes'
import { colors } from '../../styles/colors.stylex'
import { fontFamily, fontSize, radius, stroke } from '../../styles/tokens.stylex'
import { Button } from '../button'
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from '../field'
import { RadioGroup, RadioGroupItem } from './radio'
import { radioSizes } from './radio.stylex'

const meta = preview.meta({
  title: 'Base Components/Radio',
  component: RadioGroup,
  parameters: { layout: 'centered' }
})

const options = ['Gryffindor', 'Slytherin', 'Ravenclaw']

const plans = [
  {
    value: 'starter',
    label: 'Owl post plan',
    description: 'Five vault visits a month and standard owl support.'
  },
  {
    value: 'pro',
    label: 'Galleon plan',
    description: 'Unlimited vault visits and priority House-elf support.'
  }
]

const styles = stylex.create({
  label: {
    alignItems: 'center',
    color: colors.foregroundNeutral,
    display: 'flex',
    fontFamily: fontFamily.body,
    fontSize: fontSize.body2,
    gap: 8
  },
  disabled: {
    color: colors.foregroundDisabled
  },
  groupGap4: {
    gap: 16
  },
  groupGap3: {
    gap: 12
  },
  card: {
    alignItems: 'flex-start',
    borderColor: {
      default: colors.borderNeutral,
      ':has([data-checked])': colors.borderPrimary
    },
    borderRadius: radius.large,
    borderStyle: 'solid',
    borderWidth: stroke.ring1,
    cursor: 'pointer',
    display: 'flex',
    gap: 12,
    padding: 16
  },
  cardItem: {
    marginTop: 4
  }
})

type PlaygroundArgs = ComponentProps<typeof RadioGroup> &
  Pick<ComponentProps<typeof RadioGroupItem>, 'size'>

export const Playground = meta.type<{ args: PlaygroundArgs }>().story({
  parameters: { controls: { disable: false, include: ['size', 'disabled', 'readOnly'] } },
  argTypes: {
    size: { control: 'radio', options: Object.keys(radioSizes) },
    disabled: { control: 'boolean' },
    readOnly: { control: 'boolean' }
  },
  args: { defaultValue: 'Slytherin', size: 'medium', disabled: false, readOnly: false },
  render: ({ size, ...args }) => (
    <RadioGroup {...args}>
      {options.map((option) => (
        <label key={option} {...stylex.props(styles.label)}>
          <RadioGroupItem value={option} size={size} /> {option}
        </label>
      ))}
    </RadioGroup>
  ),
  play: async ({ canvas }) => {
    const slytherin = canvas.getByRole('radio', { name: 'Slytherin' })
    const ravenclaw = canvas.getByRole('radio', { name: 'Ravenclaw' })

    await expect(slytherin).toHaveAttribute('aria-checked', 'true')

    // Selection is exclusive.
    await userEvent.click(ravenclaw)
    await expect(ravenclaw).toHaveAttribute('aria-checked', 'true')
    await expect(slytherin).toHaveAttribute('aria-checked', 'false')
  }
})

const dot = (radio: HTMLElement) => radio.querySelector<HTMLElement>(':scope > span')

const states = ['default', 'disabled', 'read only', 'invalid'] as const

export const States = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<RadioGroup defaultValue='a' disabled aria-label='Dossier disabled'>
  <label>
    <RadioGroupItem value='a' /> Illuminati dossier
  </label>
  <label>
    <RadioGroupItem value='b' /> Priory of Sion dossier
  </label>
</RadioGroup>

<Field invalid>
  <RadioGroup defaultValue='a' aria-label='Dossier invalid'>…</RadioGroup>
</Field>`
      }
    }
  },
  render: () => (
    <Axis axis='state' rows={states}>
      {(state) => {
        const group = (
          <RadioGroup
            defaultValue='a'
            disabled={state === 'disabled'}
            readOnly={state === 'read only'}
            aria-label={`Dossier ${state}`}
          >
            <label {...stylex.props(styles.label, state === 'disabled' && styles.disabled)}>
              <RadioGroupItem value='a' /> Illuminati dossier
            </label>
            <label {...stylex.props(styles.label, state === 'disabled' && styles.disabled)}>
              <RadioGroupItem value='b' /> Priory of Sion dossier
            </label>
          </RadioGroup>
        )
        return state === 'invalid' ? <Field invalid>{group}</Field> : group
      }}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    const items = (state: string) =>
      Array.from(cellOf(canvasElement, 'state', state).querySelectorAll('[role="radio"]'))
    for (const item of items('disabled')) {
      await expect(item).toHaveAttribute('data-disabled')
      await expectDisabledLook(item, { text: true, edge: true })
    }
    const [first, second] = items('disabled')
    if (!first || !second) throw new Error('Disabled radios not found')
    await userEvent.click(second)
    await expect(second).toHaveAttribute('aria-checked', 'false')
    await expect(first).toHaveAttribute('aria-checked', 'true')

    // The checked dot is a fill, which forced colors repaint to the page: it takes a system color.
    const checked = items('default').find((item) => item.getAttribute('aria-checked') === 'true')
    const mark = checked instanceof HTMLElement ? dot(checked) : null
    if (!mark) throw new Error('A checked radio renders its dot')
    await expectForcedColors(mark, ['background-color'])

    // Read-only is a different state from enabled: the value stays, and the cursor is not a press.
    const [kept, other] = items('read only')
    if (!kept || !other) throw new Error('Read-only radios not found')
    await expect(kept).toHaveAttribute('data-readonly')
    await expect(getComputedStyle(kept).cursor).toBe('default')
    await expect(getComputedStyle(items('default')[0]!).cursor).toBe('pointer')
    await userEvent.click(other)
    await expect(kept).toHaveAttribute('aria-checked', 'true')

    for (const item of items('invalid')) await expect(item).toHaveAttribute('data-invalid')
    for (const item of items('default')) await expect(item).not.toHaveAttribute('data-invalid')
  }
})

export const Description = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<RadioGroup defaultValue='starter'>
  <Field orientation='horizontal'>
    <RadioGroupItem value='starter' id='plan-starter' />
    <FieldContent>
      <FieldLabel htmlFor='plan-starter'>Owl post plan</FieldLabel>
      <FieldDescription>Five vault visits a month and standard owl support.</FieldDescription>
    </FieldContent>
  </Field>
  …
</RadioGroup>`
      }
    }
  },
  args: { defaultValue: 'starter' },
  render: (args) => (
    <RadioGroup {...args} style={styles.groupGap4}>
      {plans.map((plan) => (
        <Field key={plan.value} orientation='horizontal'>
          <RadioGroupItem value={plan.value} id={`radio-group-description-${plan.value}`} />
          <FieldContent>
            <FieldLabel htmlFor={`radio-group-description-${plan.value}`}>{plan.label}</FieldLabel>
            <FieldDescription>{plan.description}</FieldDescription>
          </FieldContent>
        </Field>
      ))}
    </RadioGroup>
  )
})

export const ChoiceCard = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<RadioGroup defaultValue='pro'>
  <Field orientation='horizontal'>
    <FieldLabel style={…}>
      <RadioGroupItem value='starter' />
      <FieldContent>
        <FieldTitle>Owl post plan</FieldTitle>
        <FieldDescription>Five vault visits a month and standard owl support.</FieldDescription>
      </FieldContent>
    </FieldLabel>
  </Field>
  …
</RadioGroup>`
      }
    }
  },
  name: 'Choice card',
  args: { defaultValue: 'pro' },
  render: (args) => (
    <RadioGroup {...args} style={styles.groupGap3}>
      {plans.map((plan) => (
        <Field key={plan.value} orientation='horizontal'>
          {/* The label is the card, so the whole surface toggles the radio. */}
          <FieldLabel style={styles.card}>
            <RadioGroupItem value={plan.value} style={styles.cardItem} />
            <FieldContent>
              <FieldTitle>{plan.label}</FieldTitle>
              <FieldDescription>{plan.description}</FieldDescription>
            </FieldContent>
          </FieldLabel>
        </Field>
      ))}
    </RadioGroup>
  )
})

export const OnValueChange = meta.type<{ args: { handleChange: ReturnType<typeof fn> } }>().story({
  name: 'onValueChange',
  args: { handleChange: fn() },
  render: (args) => (
    <RadioGroup onValueChange={args.handleChange}>
      {options.map((option) => (
        <label key={option} {...stylex.props(styles.label)}>
          <RadioGroupItem value={option} /> {option}
        </label>
      ))}
    </RadioGroup>
  ),
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole('radio', { name: 'Gryffindor' }))
    // onValueChange carries (value, eventDetails) — check the value arg.
    await expect(mocked(args.handleChange).mock.calls[0]?.[0]).toBe('Gryffindor')
  }
})

export const Sizes = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<RadioGroup defaultValue='house' aria-label='House small'>
  <label>
    <RadioGroupItem value='house' size='small' /> small
  </label>
</RadioGroup>`
      }
    }
  },
  render: () => (
    <Axis axis='size' rows={['small', 'medium', 'large'] as const}>
      {(size) => (
        <RadioGroup defaultValue='house' aria-label={`House ${size}`}>
          <label {...stylex.props(styles.label)}>
            <RadioGroupItem value='house' size={size} /> {size}
          </label>
        </RadioGroup>
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) =>
    expectBoxSizes(canvasElement, '[role="radio"]', {
      small: [12, 12],
      medium: [16, 16],
      large: [20, 20]
    })
})

/** The dot scales and fades in and out, and reduced motion keeps the fade and drops the scale. */
export const Motion = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<RadioGroup defaultValue='Gryffindor' aria-label='House'>
  <label>
    <RadioGroupItem value='Gryffindor' /> Gryffindor
  </label>
  <label>
    <RadioGroupItem value='Slytherin' /> Slytherin
  </label>
</RadioGroup>`
      }
    }
  },
  render: () => (
    <RadioGroup defaultValue='Gryffindor' aria-label='House'>
      {['Gryffindor', 'Slytherin'].map((house) => (
        <label key={house} {...stylex.props(styles.label)}>
          <RadioGroupItem value={house} /> {house}
        </label>
      ))}
    </RadioGroup>
  ),
  play: async ({ canvas }) => {
    const gryffindor = canvas.getByRole('radio', { name: 'Gryffindor' })
    const slytherin = canvas.getByRole('radio', { name: 'Slytherin' })
    const indicator = dot(gryffindor)
    if (!indicator) throw new Error('A checked radio renders its dot')

    const style = getComputedStyle(indicator)
    await expect(style.transitionProperty).toBe('opacity, transform')
    await expect(style.transitionDuration).toBe('0.15s')
    for (const attribute of ['data-starting-style', 'data-ending-style']) {
      await expect(pose(indicator, attribute)).toEqual({
        opacity: '0',
        transform: 'matrix(0.6, 0, 0, 0.6, 0, 0)'
      })
    }
    await expect(
      mediaRules(indicator, 'prefers-reduced-motion').some(
        (rule) => rule.style.transitionProperty === 'opacity'
      )
    ).toBe(true)

    // The old dot leaves when its exit is done, and the new one arrives.
    await userEvent.click(slytherin)
    await waitFor(() => expect(dot(gryffindor)).toBeNull())
    await expect(dot(slytherin)).not.toBeNull()
  }
})

/** Tab enters the group on the checked option, the arrow keys move focus and select, and Space selects the focused one. */
export const Keyboard = meta.story({
  args: { defaultValue: 'Slytherin' },
  render: (args) => (
    <>
      <RadioGroup {...args} aria-label='House'>
        {options.map((option) => (
          <label key={option} {...stylex.props(styles.label)}>
            <RadioGroupItem value={option} /> {option}
          </label>
        ))}
      </RadioGroup>
      <Button size='small'>Sort me</Button>
    </>
  ),
  play: async ({ canvas }) => {
    const gryffindor = canvas.getByRole('radio', { name: 'Gryffindor' })
    const slytherin = canvas.getByRole('radio', { name: 'Slytherin' })
    const ravenclaw = canvas.getByRole('radio', { name: 'Ravenclaw' })
    const after = canvas.getByRole('button', { name: 'Sort me' })

    // The group is one tab stop, and it is the checked option.
    await userEvent.tab()
    await expect(slytherin).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    await waitFor(() => expect(ravenclaw).toHaveFocus())
    await expect(ravenclaw).toHaveAttribute('aria-checked', 'true')
    await expect(slytherin).toHaveAttribute('aria-checked', 'false')

    // The arrows wrap around the ends.
    await userEvent.keyboard('{ArrowDown}')
    await waitFor(() => expect(gryffindor).toHaveFocus())
    await expect(gryffindor).toHaveAttribute('aria-checked', 'true')
    await userEvent.keyboard('{ArrowUp}')
    await waitFor(() => expect(ravenclaw).toHaveFocus())
    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() => expect(gryffindor).toHaveFocus())
    await userEvent.keyboard('{ArrowLeft}')
    await waitFor(() => expect(ravenclaw).toHaveFocus())

    // Tab leaves the group in one press.
    await userEvent.tab()
    await expect(after).toHaveFocus()
  }
})

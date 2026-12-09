import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { expect, userEvent } from 'storybook/test'
import preview from '../../../.storybook/preview'
import { cellOf, controlSizeNames, expectBoxSizes } from '../../contracts/control-sizes'
import { expectForcedColors, mediaRules } from '../../contracts/motion'
import { Axis } from '../../contracts/story-axes'
import { colors } from '../../styles/colors.stylex'
import { container, fontFamily, fontSize, unit } from '../../styles/tokens.stylex'
import { Slider } from './slider'

const meta = preview.meta({
  title: 'Base Components/Slider',
  component: Slider,
  parameters: { layout: 'centered' }
})

const styles = stylex.create({
  root: {
    maxWidth: container.small
  },
  row: {
    alignItems: 'center',
    display: 'flex',
    gap: 16,
    width: container.medium
  },
  slider: {
    flex: 1
  },
  value: {
    color: colors.foregroundNeutralFaded,
    fontFamily: fontFamily.body,
    fontSize: fontSize.body2,
    fontVariantNumeric: 'tabular-nums',
    width: 32
  },
  verticalRow: {
    height: 160,
    display: 'flex',
    alignItems: 'center'
  },
  sizeRow: {
    alignItems: 'center',
    display: 'flex',
    gap: 24
  },
  sizeSlider: {
    flex: 1,
    minWidth: 0
  },
  sizeVertical: {
    alignItems: 'center',
    display: 'flex',
    height: container.xxsmall,
    justifyContent: 'center',
    // A vertical slider is as wide as its track; the room holds the thumb and its pointer target.
    width: unit.x6
  }
})

const thumbValue = (thumb: HTMLElement) => thumb.getAttribute('aria-valuenow')

export const Playground = meta.story({
  parameters: {
    controls: { disable: false, include: ['min', 'max', 'step', 'orientation', 'size', 'disabled'] }
  },
  argTypes: {
    min: { control: 'number' },
    max: { control: 'number' },
    step: { control: 'number' },
    orientation: { control: 'radio', options: ['horizontal', 'vertical'] },
    size: { control: 'radio', options: ['small', 'medium', 'large'] },
    disabled: { control: 'boolean' }
  },
  args: {
    defaultValue: 50,
    min: 0,
    max: 100,
    step: 1,
    orientation: 'horizontal',
    size: 'medium',
    disabled: false,
    'aria-label': 'Volume'
  },
  render: (args) => <Slider {...args} style={styles.root} />,
  play: async ({ canvas }) => {
    // Base UI exposes more than one slider element; pick the value thumb.
    const thumbs = canvas.getAllByRole('slider')
    const thumb = thumbs.find((el) => el.getAttribute('aria-valuenow') === '50') ?? thumbs[0]
    if (!thumb) throw new Error('Slider thumb not found')
    await expect(thumb).toHaveAttribute('aria-valuenow', '50')

    // Arrow keys step the value.
    thumb.focus()
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowLeft}')
    await expect(thumb).toHaveAttribute('aria-valuenow', '51')

    // Home/End jump to the extremes.
    await userEvent.keyboard('{Home}')
    await expect(thumb).toHaveAttribute('aria-valuenow', '0')
  }
})

export const Orientations = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<Slider orientation='vertical' defaultValue={[40]} aria-label='Volume vertical' />`
      }
    }
  },
  render: () => (
    <Axis axis='orientation' rows={['horizontal', 'vertical'] as const}>
      {(orientation) => (
        <div {...stylex.props(orientation === 'vertical' && styles.verticalRow)}>
          <Slider
            orientation={orientation}
            defaultValue={[40]}
            aria-label={`Volume ${orientation}`}
          />
        </div>
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    for (const orientation of ['horizontal', 'vertical']) {
      const root = cellOf(canvasElement, 'orientation', orientation).querySelector(
        `[data-orientation="${orientation}"]`
      )
      if (!root) throw new Error(`No ${orientation} slider`)
      const { width, height } = root.getBoundingClientRect()
      await expect(width > height).toBe(orientation === 'horizontal')
    }
  }
})

export const Sizes = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<Slider size='small' defaultValue={[40]} aria-label='Volume small' />
<Slider size='medium' defaultValue={[40]} aria-label='Volume medium' />
<Slider size='large' defaultValue={[40]} aria-label='Volume large' />`
      }
    }
  },
  render: () => (
    <Axis axis='size' rows={controlSizeNames}>
      {(size) => (
        <div {...stylex.props(styles.sizeRow)}>
          <Slider
            size={size}
            defaultValue={[40]}
            aria-label={`Volume ${size}`}
            style={styles.sizeSlider}
          />
          <div {...stylex.props(styles.sizeVertical)}>
            <Slider
              size={size}
              orientation='vertical'
              defaultValue={[40]}
              aria-label={`Volume ${size} vertical`}
            />
          </div>
        </div>
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    const tracks = { small: 2, medium: 4, large: 6 }
    const thumbs = { small: 10, medium: 12, large: 16 }
    await expectBoxSizes(canvasElement, '[data-index]', {
      small: [thumbs.small, thumbs.small],
      medium: [thumbs.medium, thumbs.medium],
      large: [thumbs.large, thumbs.large]
    })
    for (const size of controlSizeNames) {
      const cell = cellOf(canvasElement, 'size', size)
      for (const orientation of ['horizontal', 'vertical'] as const) {
        const thumb = cell.querySelector(`[data-orientation="${orientation}"] [data-index]`)
        const track = thumb?.parentElement?.firstElementChild
        const range = track?.firstElementChild
        const input = thumb?.querySelector('input')
        if (!thumb || !track || !range || !input)
          throw new Error(`No ${orientation} ${size} slider`)
        // The track's thickness is its height when horizontal and its width when vertical.
        const rect = track.getBoundingClientRect()
        await expect(orientation === 'horizontal' ? rect.height : rect.width).toBe(tracks[size])

        // The pointer target never shrinks below 24px (WCAG 2.5.8), however small the thumb.
        const target = getComputedStyle(thumb, '::after')
        await expect([target.width, target.height]).toEqual(['24px', '24px'])
        // ...and it is centered on the thumb: a point 11px off center, outside a small thumb, still hits it.
        thumb.scrollIntoView({ block: 'center' })
        const { left, top, width, height } = thumb.getBoundingClientRect()
        const [x, y] = [left + width / 2, top + height / 2]
        for (const [dx, dy] of [
          [-11, 0],
          [11, 0],
          [0, -11],
          [0, 11]
        ] as const) {
          await expect(document.elementFromPoint(x + dx, y + dy)).toBe(thumb)
        }
        // The thumb's forced-colors ring is drawn while its input has focus.
        await expectForcedColors(track, ['outline'])
        await expectForcedColors(range, ['background-color'])
        input.focus()
        await expectForcedColors(thumb, ['outline'])
        input.blur()
      }
    }
  }
})

export const States = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<Slider defaultValue={[40]} disabled aria-label='Volume disabled' />`
      }
    }
  },
  render: () => (
    <Axis axis='state' rows={['default', 'disabled'] as const}>
      {(state) => (
        <Slider
          defaultValue={[40]}
          disabled={state === 'disabled'}
          aria-label={`Volume ${state}`}
          style={styles.root}
        />
      )}
    </Axis>
  ),
  play: async ({ canvasElement }) => {
    // A disabled slider is drawn with the disabled tokens, so nothing in it is dimmed by opacity.
    const disabledParts = Array.from(
      cellOf(canvasElement, 'state', 'disabled').querySelectorAll('[data-disabled]')
    )
    await expect(disabledParts.length).toBeGreaterThan(0)
    for (const part of disabledParts) await expect(getComputedStyle(part).opacity).toBe('1')
    await expect(
      cellOf(canvasElement, 'state', 'default').querySelector('[data-disabled]')
    ).toBeNull()

    // Forced colors repaint the range to the page, so a disabled range needs its own system color
    // (a rule for the enabled range matches it too, and loses to the disabled one in the cascade).
    const range = disabledParts.find(
      (part) => part instanceof HTMLDivElement && part.childElementCount === 0
    )
    if (!range) throw new Error('No disabled range')
    const grayed = mediaRules(range, 'forced-colors').some((rule) =>
      /graytext/i.test(rule.style.getPropertyValue('background-color'))
    )
    await expect(grayed, 'no forced-colors rule grays the disabled range').toBe(true)
  }
})

export const Range = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<Slider defaultValue={[25, 75]} thumbLabels={['Minimum price', 'Maximum price']} />`
      }
    }
  },
  args: { defaultValue: [25, 75], thumbLabels: ['Minimum price', 'Maximum price'] },
  render: (args) => <Slider {...args} style={styles.root} />,
  play: async ({ canvas }) => {
    const min = canvas.getByRole('slider', { name: 'Minimum price' })
    const max = canvas.getByRole('slider', { name: 'Maximum price' })
    await expect(min).toHaveAttribute('aria-valuenow', '25')
    await expect(max).toHaveAttribute('aria-valuenow', '75')
  }
})

export const Controlled = meta.story({
  parameters: {
    docs: {
      source: {
        code: `<Slider
  aria-label='Volume'
  value={value}
  onValueChange={(next) => setValue(typeof next === 'number' ? [next] : [...next])}
/>`
      }
    }
  },
  args: { value: [40] },
  render: () => {
    const [value, setValue] = React.useState([40])

    return (
      <div {...stylex.props(styles.row)}>
        <Slider
          aria-label='Volume'
          value={value}
          onValueChange={(next) => setValue(typeof next === 'number' ? [next] : [...next])}
          style={styles.slider}
        />
        <span {...stylex.props(styles.value)}>{value[0]}</span>
      </div>
    )
  }
})

/** The arrow keys step the thumb, Shift or Page Up and Down take the large step, Home and End jump to the ends, and a range has one tab stop per thumb. */
export const Keyboard = meta.story({
  args: {
    defaultValue: [20, 60],
    min: 0,
    max: 100,
    step: 1,
    thumbLabels: ['Minimum price', 'Maximum price']
  },
  render: (args) => <Slider {...args} style={styles.root} />,
  play: async ({ canvas }) => {
    const min = canvas.getByRole('slider', { name: 'Minimum price' })
    const max = canvas.getByRole('slider', { name: 'Maximum price' })

    await userEvent.tab()
    await expect(min).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowLeft}')
    await expect(thumbValue(min)).toBe('21')
    await userEvent.keyboard('{ArrowUp}')
    await expect(thumbValue(min)).toBe('22')
    await userEvent.keyboard('{ArrowDown}')
    await expect(thumbValue(min)).toBe('21')
    // The large step is 10.
    await userEvent.keyboard('{PageUp}')
    await expect(thumbValue(min)).toBe('31')
    await userEvent.keyboard('{PageDown}')
    await expect(thumbValue(min)).toBe('21')
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}')
    await expect(thumbValue(min)).toBe('31')

    // Home and End jump to the ends of the range the thumb may take.
    await userEvent.keyboard('{Home}')
    await expect(thumbValue(min)).toBe('0')
    await userEvent.keyboard('{End}')
    await expect(thumbValue(min)).toBe('60')

    // Each thumb is its own tab stop, and the thumbs do not cross.
    await userEvent.tab()
    await expect(max).toHaveFocus()
    await userEvent.keyboard('{Home}')
    await expect(thumbValue(max)).toBe('60')
    await userEvent.keyboard('{End}')
    await expect(thumbValue(max)).toBe('100')
  }
})

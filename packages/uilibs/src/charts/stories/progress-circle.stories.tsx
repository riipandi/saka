import * as stylex from '@stylexjs/stylex'
import { defineChart } from '@tanstack/charts'
import { polar, radialArc } from '@tanstack/charts/polar'
import { expect } from 'storybook/test'
import preview from '../../../.storybook/preview'
import { fontSize, fontWeight, unit } from '../../styles/tokens.stylex'
import { Chart, ChartContainer } from '../chart.component'
import { canvasDecorator, seriesColors, seriesNames } from './chart.samples'

const meta = preview.meta({
  id: 'visualizations-progresscircle',
  title: 'Visualizations',
  component: undefined,
  decorators: [canvasDecorator]
})

const RING_INNER = 44
const RING_OUTER = 56

const styles = stylex.create({
  overlay: {
    alignItems: 'center',
    display: 'flex',
    inset: 0,
    justifyContent: 'center',
    pointerEvents: 'none',
    position: 'absolute'
  },
  label: {
    fontSize: fontSize.featured6,
    fontWeight: fontWeight.semibold,
    fontVariantNumeric: 'tabular-nums'
  },
  relative: {
    position: 'relative'
  },
  galleryRow: {
    alignItems: 'center',
    display: 'flex',
    flexWrap: 'wrap',
    gap: unit.x5
  }
})

interface ProgressStoryProps {
  fraction: number
  label: string
}

function ProgressCircle({ fraction, label }: ProgressStoryProps) {
  const turns = Math.PI * 2
  const definition = defineChart({
    marks: [
      polar({
        scales: { angle: null, radius: null },
        marks: [
          radialArc([{ start: 0, end: turns }], {
            id: 'track',
            startAngle: 'start',
            endAngle: 'end',
            innerRadius: RING_INNER,
            outerRadius: RING_OUTER,
            fill: seriesColors.neutral
          }),
          radialArc([{ start: 0, end: turns * fraction }], {
            id: 'value',
            startAngle: 'start',
            endAngle: 'end',
            innerRadius: RING_INNER,
            outerRadius: RING_OUTER,
            cornerRadius: (RING_OUTER - RING_INNER) / 2,
            fill: seriesColors.brand
          })
        ]
      })
    ],
    scales: { x: null, y: null }
  })

  const percent = Math.round(fraction * 100)

  return (
    <ChartContainer config={{ value: { label: 'Progress', color: seriesNames.brand } }}>
      <div {...stylex.props(styles.relative)}>
        <Chart definition={definition} ariaLabel={label} height={120} width={120} />
        <div {...stylex.props(styles.overlay)}>
          <span {...stylex.props(styles.label)}>{percent}%</span>
        </div>
      </div>
    </ChartContainer>
  )
}

interface PlaygroundArgs {
  fraction: number
}

export const Playground = meta.type<{ args: PlaygroundArgs }>().story({
  name: 'ProgressCircle Playground',
  parameters: { controls: { disable: false, include: ['fraction'] } },
  argTypes: {
    fraction: { control: { type: 'range', min: 0, max: 1, step: 0.01 } }
  },
  args: { fraction: 0.68 },
  render: ({ fraction }) => <ProgressCircle fraction={fraction} label='Shelves restocked' />,
  play: async ({ canvas }) => {
    const chart = canvas.getByRole('img', { name: 'Shelves restocked' })
    await expect(chart).toBeVisible()
    // Track plus value arc.
    await expect(chart.querySelectorAll('path').length).toBeGreaterThanOrEqual(2)
    await expect(canvas.getByText('68%')).toBeVisible()
  }
})

export const Gallery = meta.story({
  name: 'ProgressCircle Gallery',
  render: () => (
    <div {...stylex.props(styles.galleryRow)}>
      <ProgressCircle fraction={0.25} label='Circulation desk queue' />
      <ProgressCircle fraction={0.5} label='Overdue notices sent' />
      <ProgressCircle fraction={0.75} label='New acquisitions catalogued' />
      <ProgressCircle fraction={0.92} label='Reading challenge progress' />
    </div>
  ),
  play: async ({ canvas }) => {
    for (const label of [
      'Circulation desk queue',
      'Overdue notices sent',
      'New acquisitions catalogued',
      'Reading challenge progress'
    ]) {
      await expect(canvas.getByRole('img', { name: label })).toBeVisible()
    }
  }
})

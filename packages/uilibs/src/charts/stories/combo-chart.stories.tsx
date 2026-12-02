import { barY, crosshair, defineChart, lineY, ruleY } from '@tanstack/charts'
import { tooltip } from '@tanstack/charts/tooltip'
import { portal } from '@tanstack/charts/tooltip/portal'
import { expect } from 'storybook/test'
import preview from '../../../.storybook/preview'
import { colors } from '../../styles/colors.stylex'
import { Chart, ChartContainer, ChartLegend } from '../chart.component'
import {
  barHoverStates,
  barMotion,
  barRadius,
  canvasDecorator,
  chartTheme,
  checkouts,
  checkoutConfig,
  checkoutScales,
  seriesColors
} from './chart.samples'

const meta = preview.type<{ args: PlaygroundArgs }>().meta({
  id: 'visualizations-combochart',
  title: 'Visualizations',
  component: undefined,
  decorators: [canvasDecorator]
})

interface PlaygroundArgs {
  legend: boolean
  langdon: boolean
  potter: boolean
}

export const Playground = meta.story({
  name: 'ComboChart',
  parameters: {
    docs: {
      description: {
        story:
          'Langdon checkouts as bars with the Harry Potter trend layered on top. ' +
          'Both marks share the band x scale, so the line runs through the band centers.'
      }
    },
    controls: { disable: false, include: ['legend', 'langdon', 'potter'] }
  },
  argTypes: {
    legend: { control: 'boolean' },
    langdon: { control: 'boolean' },
    potter: { control: 'boolean' }
  },
  args: { legend: true, langdon: true, potter: true },
  render: ({ legend, langdon, potter }) => {
    const definition = defineChart({
      marks: [
        ...(langdon
          ? [
              barY(checkouts, {
                id: 'langdon',
                x: 'month',
                y: 'langdon',
                fill: seriesColors.langdon,
                fillOpacity: 0.85,
                radius: barRadius,
                states: barHoverStates()
              })
            ]
          : []),
        ...(potter
          ? [
              lineY(checkouts, {
                id: 'potter',
                x: 'month',
                y: 'potter',
                stroke: seriesColors.potter,
                strokeWidth: 2,
                points: true
              })
            ]
          : []),
        crosshair({ x: { label: true }, y: false, marker: true }),
        // Covers the baseline rounding so only the bar tips read as rounded.
        ruleY([0], { stroke: colors.backgroundPage, strokeWidth: 6 })
      ],
      scales: checkoutScales,
      theme: chartTheme,
      motion: barMotion,
      focus: 'group-x',
      tooltip: {
        use: tooltip,
        portal,
        anchor: 'group-center',
        placement: ['top', 'right', 'left', 'bottom'],
        sort: 'color-domain',
        items: [{ channel: 'y', label: 'Checkouts' }] as const
      }
    })

    return (
      <ChartContainer config={checkoutConfig}>
        <Chart
          definition={definition}
          ariaLabel='Langdon checkouts with Potter trend'
          height={260}
        />
        {legend && (
          <ChartLegend
            hide={Object.entries({ langdon, potter }).flatMap(([key, on]) => (on ? [] : [key]))}
          />
        )}
      </ChartContainer>
    )
  },
  play: async ({ canvas }) => {
    const chart = canvas.getByRole('img', { name: 'Langdon checkouts with Potter trend' })
    await expect(chart).toBeVisible()
    await expect(chart.querySelectorAll('rect').length).toBeGreaterThanOrEqual(checkouts.length)
    // The trend line paints at least one path plus its point markers.
    await expect(chart.querySelectorAll('path').length).toBeGreaterThanOrEqual(1)
    await expect(canvas.getByText('Robert Langdon')).toBeVisible()
    await expect(canvas.getByText('Harry Potter')).toBeVisible()
  }
})

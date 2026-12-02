import { areaY, crosshair, defineChart, lineY } from '@tanstack/charts'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { scalePoint } from '@tanstack/charts/scales/point'
import { tooltip } from '@tanstack/charts/tooltip'
import { portal } from '@tanstack/charts/tooltip/portal'
import { expect } from 'storybook/test'
import preview from '../../../.storybook/preview'
import { Chart, ChartContainer, ChartLegend } from '../chart.component'
import { canvasDecorator, chartTheme, mulberry32, seriesColors, seriesNames } from './chart.samples'

const meta = preview.type<{ args: PlaygroundArgs }>().meta({
  id: 'visualizations-bollingerband',
  title: 'Visualizations',
  component: undefined,
  decorators: [canvasDecorator]
})

// Bollinger band over 45 sessions of moonstone powder prices in Galleons.
// Deterministic seeded noise on a slow seasonal drift. A SMA-10 ± 2σ window
// gives the band; the first WINDOW - 1 sessions have no band yet — the marks
// skip null channels.
interface PriceDay {
  day: string
  price: number
  sma: number | null
  upper: number | null
  lower: number | null
}

const WINDOW = 10

const priceRows: readonly PriceDay[] = (() => {
  const random = mulberry32(42)
  const prices: number[] = []
  for (let i = 0; i < 45; i++) {
    const drift = 14 + 3 * Math.sin(i / 7) + i * 0.05
    prices.push(drift + (random() - 0.5) * 2.4)
  }
  return prices.map((price, i) => {
    const day = `Day ${i + 1}`
    if (i < WINDOW - 1) return { day, price, sma: null, upper: null, lower: null }
    const window = prices.slice(i - WINDOW + 1, i + 1)
    const mean = window.reduce((sum, value) => sum + value, 0) / window.length
    const sd = Math.sqrt(
      window.reduce((sum, value) => sum + (value - mean) ** 2, 0) / window.length
    )
    return { day, price, sma: mean, upper: mean + 2 * sd, lower: mean - 2 * sd }
  })
})()

const priceConfig = {
  price: { label: 'Price', color: seriesNames.langdon },
  sma: { label: 'SMA-10', color: seriesNames.neutral },
  band: { label: '±2σ band', color: seriesNames.brand }
} as const

const priceScales = {
  x: { scale: () => scalePoint().padding(0.4) },
  y: { scale: scaleLinear, nice: true, grid: true }
} as const

interface PlaygroundArgs {
  band: boolean
  sma: boolean
  price: boolean
  legend: boolean
}

export const Playground = meta.story({
  name: 'BollingerBand',
  parameters: { controls: { disable: false, include: ['band', 'sma', 'price', 'legend'] } },
  argTypes: {
    band: { control: 'boolean' },
    sma: { control: 'boolean' },
    price: { control: 'boolean' },
    legend: { control: 'boolean' }
  },
  args: { band: true, sma: true, price: true, legend: true },
  render: ({ band, sma, price, legend }) => {
    const definition = defineChart({
      marks: [
        // Band first so the price line paints on top of the translucent fill.
        ...(band
          ? [
              areaY(priceRows, {
                id: 'band',
                x: 'day',
                y1: 'lower',
                y2: 'upper',
                fill: seriesColors.brand,
                fillOpacity: 0.12,
                stroke: 'none'
              })
            ]
          : []),
        ...(sma
          ? [
              lineY(priceRows, {
                id: 'sma',
                x: 'day',
                y: 'sma',
                stroke: seriesColors.neutral,
                strokeWidth: 1.5,
                strokeDasharray: '4 3'
              })
            ]
          : []),
        ...(price
          ? [
              lineY(priceRows, {
                id: 'price',
                x: 'day',
                y: 'price',
                stroke: seriesColors.langdon,
                strokeWidth: 2
              })
            ]
          : []),
        crosshair({ x: { label: true }, y: false, marker: true })
      ],
      scales: priceScales,
      theme: chartTheme,
      focus: 'nearest-x',
      tooltip: {
        use: tooltip,
        portal,
        items: [{ channel: 'y', label: 'Galleons' }] as const
      }
    })

    return (
      <ChartContainer config={priceConfig}>
        <Chart
          definition={definition}
          ariaLabel='Moonstone powder price with Bollinger band'
          height={260}
        />
        {legend && (
          <ChartLegend
            hide={Object.entries({ price, sma, band }).flatMap(([key, on]) => (on ? [] : [key]))}
          />
        )}
      </ChartContainer>
    )
  },
  play: async ({ canvas }) => {
    const chart = canvas.getByRole('img', { name: 'Moonstone powder price with Bollinger band' })
    await expect(chart).toBeVisible()
    // One band area plus two line paths at minimum.
    await expect(chart.querySelectorAll('path').length).toBeGreaterThanOrEqual(3)
    await expect(canvas.getByText('SMA-10')).toBeVisible()
    await expect(canvas.getByText('±2σ band')).toBeVisible()
  }
})

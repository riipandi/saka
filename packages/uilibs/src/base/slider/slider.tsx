/**
 * Allows users to select a value from a range.
 *
 * @see: https://base-ui.com/react/components/slider
 *
 * BaseUI Anatomy:
 * <Slider.Root>
 *   <Slider.Value />
 *   <Slider.Control>
 *     <Slider.Track>
 *       <Slider.Indicator />
 *       <Slider.Thumb />
 *     </Slider.Track>
 *   </Slider.Control>
 * </Slider.Root>
 */

import { Slider as BaseSlider } from '@base-ui/react/slider'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import type { PartProps } from '../../styles/types'
import { sliderStyles as s } from './slider.stylex'
import { sliderRootOrientations as rootOrientations } from './slider.stylex'
import { sliderControlOrientations as controlOrientations } from './slider.stylex'
import { sliderTrackOrientations as trackOrientations } from './slider.stylex'
import { sliderRangeOrientations as rangeOrientations } from './slider.stylex'
import { sliderThumbSizes as thumbSizes, sliderTrackSizes as trackSizes } from './slider.stylex'

export type SliderSize = 'small' | 'medium' | 'large'

export interface SliderProps extends PartProps<React.ComponentProps<typeof BaseSlider.Root>> {
  /**
   * Accessible name of each thumb, in order (`['Minimum', 'Maximum']` for a range). A slider with
   * one thumb takes its `aria-label` when this is not given.
   */
  thumbLabels?: string[]
  /**
   * Track thickness and thumb size: `small` (2px track, 10px thumb), `medium` (4px, 12px; default),
   * or `large` (6px, 16px). The pointer target is 24px at every size. Since v0.12.0.
   */
  size?: SliderSize
}

export function Slider({
  style,
  defaultValue,
  value,
  min = 0,
  max = 100,
  orientation = 'horizontal',
  thumbLabels,
  size = 'medium',
  ...props
}: SliderProps) {
  // One thumb unless the value says otherwise.
  const thumbCount = Array.isArray(value)
    ? value.length
    : Array.isArray(defaultValue)
      ? defaultValue.length
      : 1

  return (
    <BaseSlider.Root
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      orientation={orientation}
      thumbAlignment='edge'
      {...props}
      {...stylex.props(rootOrientations[orientation], style)}
    >
      <BaseSlider.Control {...stylex.props(s.control, controlOrientations[orientation])}>
        <BaseSlider.Track
          {...stylex.props(s.track, trackOrientations[orientation], trackSizes[orientation][size])}
        >
          <BaseSlider.Indicator {...stylex.props(s.range, rangeOrientations[orientation])} />
        </BaseSlider.Track>
        {Array.from({ length: thumbCount }, (_, index) => (
          <BaseSlider.Thumb
            key={index}
            index={index}
            aria-label={
              thumbLabels?.[index] ?? (thumbCount === 1 ? props['aria-label'] : undefined)
            }
            {...stylex.props(s.thumb, thumbSizes[size])}
          />
        ))}
      </BaseSlider.Control>
    </BaseSlider.Root>
  )
}

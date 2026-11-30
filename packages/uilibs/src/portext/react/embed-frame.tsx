import * as stylex from '@stylexjs/stylex'
import { Card, CardContent } from '../../extra/card'
import { Link } from '../../extra/link'
import { Text } from '../../extra/text'
import { embedFrame, matchEmbed } from '../core/embed'
import { isHttpUrl } from '../core/safe-url'
import type { PortextViewerLabels } from './labels'
import { embedStyles } from './node-views/node-views.stylex'
import { prose } from './prose.stylex'

export interface PortextEmbedProps {
  url: string
  labels: Pick<PortextViewerLabels, 'embedProvider' | 'embedTitle'>
  /**
   * Keeps the page under a frame from taking the pointer, so a click on the block selects it
   * instead of landing inside the provider's page (the editor sets it until the block is selected).
   */
  inert?: boolean
}

/**
 * An embed block (D11), in the editor and in the viewer: a provider on the allowlist is an iframe
 * whose `src`, sandbox, and referrer policy come from `embedFrame` (never from the URL the author
 * typed), loaded lazily and titled from `labels`; any other `http(s)` URL is a link card. Anything
 * else draws nothing.
 */
export function PortextEmbed({ url, labels, inert = false }: PortextEmbedProps) {
  const target = url.trim()
  const frame = embedFrame(target)
  if (frame) {
    return (
      <div {...stylex.props(embedStyles.frame)}>
        <iframe
          src={frame.src}
          sandbox={frame.sandbox}
          referrerPolicy={frame.referrerPolicy}
          loading='lazy'
          allowFullScreen
          title={labels.embedTitle(frame.provider)}
          {...stylex.props(embedStyles.iframe, inert && embedStyles.iframeInert)}
        />
      </div>
    )
  }
  if (!isHttpUrl(target)) return null
  const provider = matchEmbed(target)?.provider
  return (
    <Card size='small'>
      <CardContent>
        {provider ? (
          <Text variant='caption-1' color='neutral-faded'>
            {labels.embedProvider(provider)}
          </Text>
        ) : null}
        <Link href={target} target='_blank' rel='noopener noreferrer' style={prose.embedLink}>
          {target}
        </Link>
      </CardContent>
    </Card>
  )
}

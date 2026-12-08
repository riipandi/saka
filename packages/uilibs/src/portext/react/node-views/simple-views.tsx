import { ImageOff } from '@keyline-icons/react'
import { useNodeViewContext } from '@prosemirror-adapter/react'
import * as stylex from '@stylexjs/stylex'
import * as React from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../../base/select'
import { glyphSize } from '../../../styles/glyph'
import { isSafeImageSrc } from '../../core/safe-url'
import { portextCalloutTones, type PortextCalloutTone } from '../../core/schema'
import { PortextEmbed } from '../embed-frame'
import { popupCollisionPadding } from '../popup'
import { isTone } from '../prose-maps'
import { prose } from '../prose.stylex'
import { useNodeEnv } from './env'
import { FieldReset } from './field-reset'
import { calloutStyles, imageStyles } from './node-views.stylex'

// The node views that have no editor of their own: the image, the embed, and the callout's header.

/** The picture of an image block; one that cannot load keeps its box and names itself. */
export function ImageView() {
  const { node } = useNodeViewContext()
  const src = typeof node.attrs.src === 'string' ? node.attrs.src : ''
  const alt = typeof node.attrs.alt === 'string' ? node.attrs.alt : ''
  // The address that last failed to load: a new address is tried again.
  const [failed, setFailed] = React.useState<string | null>(null)
  if (!isSafeImageSrc(src)) return null
  return (
    <figure {...stylex.props(imageStyles.figure)}>
      {failed === src ? (
        <div role='img' aria-label={alt} {...stylex.props(imageStyles.missing)}>
          <ImageOff size={glyphSize.large} aria-hidden />
          {alt}
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          title={typeof node.attrs.title === 'string' ? node.attrs.title : undefined}
          width={typeof node.attrs.width === 'number' ? node.attrs.width : undefined}
          height={typeof node.attrs.height === 'number' ? node.attrs.height : undefined}
          referrerPolicy='no-referrer'
          onError={() => setFailed(src)}
          {...stylex.props(prose.image)}
        />
      )}
    </figure>
  )
}

/** An embed block: the provider's frame, or a link card; a frame plays once the block is selected. */
export function EmbedView() {
  const { node, selected } = useNodeViewContext()
  const { labels } = useNodeEnv()
  return <PortextEmbed url={String(node.attrs.url ?? '')} labels={labels} inert={!selected} />
}

/**
 * The header of a callout: its tone, as a `Select` while the editor is editable. The text of the
 * callout is the node's own content, which ProseMirror renders into `contentRef`.
 */
export function CalloutView() {
  const { node, setAttrs, contentRef } = useNodeViewContext()
  const { labels, editable } = useNodeEnv()
  const tone = isTone(node.attrs.tone) ? node.attrs.tone : 'note'
  return (
    <FieldReset>
      <div contentEditable={false} data-portext-chrome='' {...stylex.props(calloutStyles.header)}>
        {editable ? (
          <Select
            items={portextCalloutTones.map((value) => ({
              value,
              label: labels.calloutTone(value)
            }))}
            value={tone}
            onValueChange={(next: PortextCalloutTone | null) => {
              if (next) setAttrs({ tone: next })
            }}
          >
            <SelectTrigger size='small' variant='ghost' aria-label={labels.calloutToneSelect}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent collisionPadding={popupCollisionPadding}>
              {portextCalloutTones.map((value) => (
                <SelectItem key={value} value={value}>
                  {labels.calloutTone(value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <span {...stylex.props(calloutStyles.tone)}>{labels.calloutTone(tone)}</span>
        )}
      </div>
      <div ref={contentRef} {...stylex.props(calloutStyles.body)} />
    </FieldReset>
  )
}

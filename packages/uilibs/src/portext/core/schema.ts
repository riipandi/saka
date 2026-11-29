import { compileSchema, defineSchema } from '@portabletext/schema'

// Names and field shapes follow the defaults of `@portabletext/markdown` and
// `@portabletext/plugin-table`, so markdown conversion needs a custom matcher only for `embed`.

export const portextStyles = ['normal', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote'] as const
export const portextLists = ['bullet', 'number', 'task'] as const
export const portextDecorators = [
  'strong',
  'em',
  'underline',
  'strike-through',
  'code',
  'sub',
  'sup'
] as const
export const portextCalloutTones = ['note', 'tip', 'important', 'warning', 'caution'] as const
export const portextTextAligns = ['start', 'center', 'end', 'justify'] as const
export const portextTableAligns = ['left', 'center', 'right'] as const

export type PortextStyle = (typeof portextStyles)[number]
export type PortextList = (typeof portextLists)[number]
export type PortextDecorator = (typeof portextDecorators)[number]
export type PortextCalloutTone = (typeof portextCalloutTones)[number]
export type PortextTextAlign = (typeof portextTextAligns)[number]
export type PortextTableAlign = (typeof portextTableAligns)[number]

const names = (list: readonly string[]) => list.map((name) => ({ name }))

export const portextSchemaDefinition = defineSchema({
  block: {
    fields: [
      { name: 'checked', type: 'boolean' },
      { name: 'textAlign', type: 'string' }
    ]
  },
  styles: names(portextStyles),
  lists: names(portextLists),
  decorators: names(portextDecorators),
  annotations: [
    {
      name: 'link',
      fields: [
        { name: 'href', type: 'string' },
        { name: 'title', type: 'string' },
        { name: 'blank', type: 'boolean' }
      ]
    }
  ],
  blockObjects: [
    {
      name: 'code',
      fields: [
        { name: 'language', type: 'string' },
        { name: 'code', type: 'string' }
      ]
    },
    {
      name: 'image',
      fields: [
        { name: 'src', type: 'string' },
        { name: 'alt', type: 'string' },
        { name: 'title', type: 'string' },
        { name: 'width', type: 'number' },
        { name: 'height', type: 'number' }
      ]
    },
    { name: 'horizontal-rule' },
    {
      name: 'callout',
      fields: [
        { name: 'tone', type: 'string' },
        { name: 'content', type: 'array', of: [{ type: 'block' }] }
      ]
    },
    {
      name: 'table',
      fields: [
        { name: 'headerRows', type: 'number' },
        { name: 'alignment', type: 'array' },
        {
          name: 'rows',
          type: 'array',
          of: [
            {
              type: 'object',
              name: 'row',
              fields: [
                {
                  name: 'cells',
                  type: 'array',
                  of: [
                    {
                      type: 'object',
                      name: 'cell',
                      fields: [{ name: 'value', type: 'array', of: [{ type: 'block' }] }]
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    },
    {
      name: 'embed',
      fields: [
        { name: 'url', type: 'string' },
        { name: 'provider', type: 'string' }
      ]
    }
  ]
})

export const portextSchema = compileSchema(portextSchemaDefinition)

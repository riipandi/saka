import { describe, expect, it } from 'vitest'
import { portextSchema } from '../schema'

const fieldTypes = (fields: ReadonlyArray<{ name: string; type: string }>) =>
  Object.fromEntries(fields.map((field) => [field.name, field.type]))

const blockObject = (name: string) => portextSchema.blockObjects.find((item) => item.name === name)

describe('portext schema', () => {
  it('has the styles', () => {
    expect(portextSchema.styles.map((item) => item.name)).toEqual([
      'normal',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'blockquote'
    ])
  })

  it('has the lists', () => {
    expect(portextSchema.lists.map((item) => item.name)).toEqual(['bullet', 'number', 'task'])
  })

  it('has the decorators', () => {
    expect(portextSchema.decorators.map((item) => item.name)).toEqual([
      'strong',
      'em',
      'underline',
      'strike-through',
      'code',
      'sub',
      'sup'
    ])
  })

  it('has the link annotation with its fields', () => {
    expect(portextSchema.annotations.map((item) => item.name)).toEqual(['link'])
    expect(fieldTypes(portextSchema.annotations[0]!.fields)).toEqual({
      href: 'string',
      title: 'string',
      blank: 'boolean'
    })
  })

  it('has the block fields for task items and alignment', () => {
    expect(portextSchema.block.name).toBe('block')
    expect(fieldTypes(portextSchema.block.fields ?? [])).toEqual({
      checked: 'boolean',
      textAlign: 'string'
    })
  })

  it('has the mention inline object', () => {
    expect(portextSchema.inlineObjects.map((item) => item.name)).toEqual(['mention'])
    expect(fieldTypes(portextSchema.inlineObjects[0]!.fields)).toEqual({
      id: 'string',
      label: 'string',
      kind: 'string'
    })
  })

  it('has the block objects', () => {
    expect(portextSchema.blockObjects.map((item) => item.name).toSorted()).toEqual([
      'callout',
      'code',
      'embed',
      'horizontal-rule',
      'image',
      'snippet',
      'table'
    ])
  })

  it.each([
    ['code', { language: 'string', code: 'string' }],
    ['image', { src: 'string', alt: 'string', title: 'string', width: 'number', height: 'number' }],
    ['horizontal-rule', {}],
    ['callout', { tone: 'string', content: 'array' }],
    ['table', { headerRows: 'number', alignment: 'array', columnWidths: 'array', rows: 'array' }],
    ['snippet', { html: 'string', css: 'string', js: 'string', mode: 'string' }],
    ['embed', { url: 'string', provider: 'string' }]
  ])('gives %s its fields', (name, fields) => {
    expect(fieldTypes(blockObject(name)!.fields)).toEqual(fields)
  })

  it('nests text blocks in a callout', () => {
    const content = blockObject('callout')!.fields.find((field) => field.name === 'content')
    expect(content).toMatchObject({ type: 'array', of: [{ type: 'block' }] })
  })

  it('nests table rows of cells of text blocks', () => {
    const rows = blockObject('table')!.fields.find((field) => field.name === 'rows')
    expect(rows).toMatchObject({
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
    })
  })
})

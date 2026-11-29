import { describe, expect, it } from 'vitest'
import { matchEmbed } from './embed'

describe('matchEmbed', () => {
  it('matches a page of each allowlisted provider', () => {
    const cases: Array<[string, string]> = [
      ['https://www.youtube.com/watch?v=hiDaVinci1', 'youtube'],
      ['https://youtube.com/shorts/hiDaVinci1', 'youtube'],
      ['https://youtu.be/hiDaVinci1', 'youtube'],
      ['https://vimeo.com/76979871', 'vimeo'],
      ['https://vimeo.com/76979871/abcdef0123', 'vimeo'],
      ['https://player.vimeo.com/video/76979871', 'vimeo'],
      ['https://twitter.com/Hogwarts/status/1234567890', 'twitter'],
      ['https://x.com/Hogwarts/status/1234567890', 'twitter'],
      ['https://codepen.io/hermione/pen/AbCdEf', 'codepen'],
      ['https://www.figma.com/design/AbC123/Hogwarts-Map', 'figma'],
      ['https://www.figma.com/file/AbC123', 'figma']
    ]
    expect(cases.map(([url]) => matchEmbed(url)?.provider)).toEqual(
      cases.map(([, provider]) => provider)
    )
  })

  it('returns the URL as written, trimmed, so an export is the same text', () => {
    expect(matchEmbed('  https://youtu.be/hiDaVinci1\n')).toEqual({
      provider: 'youtube',
      url: 'https://youtu.be/hiDaVinci1'
    })
    expect(matchEmbed(new URL('https://vimeo.com/76979871'))).toEqual({
      provider: 'vimeo',
      url: 'https://vimeo.com/76979871'
    })
  })

  it('accepts http as well as https', () => {
    expect(matchEmbed('http://vimeo.com/76979871')?.provider).toBe('vimeo')
  })

  it('refuses a provider URL that is not one piece of content', () => {
    for (const url of [
      'https://www.youtube.com/',
      'https://www.youtube.com/@hogwarts',
      'https://www.youtube.com/watch',
      'https://www.youtube.com/watch?v=',
      'https://vimeo.com/channels/staffpicks',
      'https://x.com/hogwarts',
      'https://x.com/hogwarts/likes',
      'https://codepen.io/hermione',
      'https://www.figma.com/'
    ]) {
      expect([url, matchEmbed(url)]).toEqual([url, null])
    }
  })

  it('refuses a host that only looks like a provider', () => {
    for (const url of [
      'https://youtube.com.evil.example/watch?v=hiDaVinci1',
      'https://notyoutube.com/watch?v=hiDaVinci1',
      'https://evil.example/youtube.com/watch?v=hiDaVinci1',
      'https://vimeo.com@evil.example/76979871',
      'https://user:secret@vimeo.com/76979871'
    ]) {
      expect([url, matchEmbed(url)]).toEqual([url, null])
    }
  })

  it('refuses anything that is not a URL or not http(s)', () => {
    for (const text of [
      'javascript:alert(1)',
      'data:text/html,<p>Hi</p>',
      'ftp://vimeo.com/76979871',
      'youtu.be/hiDaVinci1',
      'The Teacher',
      ''
    ]) {
      expect([text, matchEmbed(text)]).toEqual([text, null])
    }
  })
})

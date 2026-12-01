import type { PixelIconName } from '../../src/soup/PixelIcon'

const platforms: [PixelIconName, string[]][] = [
  ['github', ['github.com']],
  ['discord', ['discord.com', 'discord.gg']],
  ['telegram', ['t.me', 'telegram.me', 'telegram.org']],
  ['youtube', ['youtube.com', 'youtu.be']],
  ['linkedin', ['linkedin.com']],
  ['x', ['x.com', 'twitter.com']],
]
/** Choose a platform glyph from the actual destination, not its display label. */
export function communityIcon(raw: string): PixelIconName {
  try {
    const url = new URL(raw)
    if (url.protocol === 'mailto:') return 'chat'
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'globe'
    const host = url.hostname.toLowerCase()
    return (
      platforms.find(([, domains]) =>
        domains.some(
          (domain) => host === domain || host.endsWith('.' + domain),
        ),
      )?.[0] ?? 'globe'
    )
  } catch {
    return 'globe'
  }
}

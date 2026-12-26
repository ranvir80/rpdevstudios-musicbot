/**
 * MusicBot — Built by Ranvir (https://ranvirpardeshi.vercel.app)
 */
export const BRAND = {
  author: 'Ranvir',
  website: 'https://ranvirpardeshi.vercel.app',
  shortUrl: 'ranvirpardeshi.vercel.app',
  userAgent: 'MusicBot/1.0 (+https://ranvirpardeshi.vercel.app)',
  footer: 'Built by Ranvir • ranvirpardeshi.vercel.app',
} as const;

export function formatStartupBanner(tag: string, guilds: number, nodes: number, engine: string): string {
  return [
    '',
    '  ┌────────────────────────────────────────────────────────┐',
    `  │  MusicBot • Built by ${BRAND.author} (${BRAND.shortUrl})  │`,
    '  ├────────────────────────────────────────────────────────┤',
    `  │  Bot     : ${tag}`,
    `  │  Guilds  : ${guilds}  |  Nodes: ${nodes}  |  Engine: ${engine}`,
    `  │  Website : ${BRAND.website}`,
    '  └────────────────────────────────────────────────────────┘',
    '',
  ].join('\n');
}

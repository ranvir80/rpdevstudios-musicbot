"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BRAND = void 0;
exports.formatStartupBanner = formatStartupBanner;
/**
 * MusicBot — Built by Ranvir (https://ranvirpardeshi.vercel.app)
 */
exports.BRAND = {
    author: 'Ranvir',
    website: 'https://ranvirpardeshi.vercel.app',
    shortUrl: 'ranvirpardeshi.vercel.app',
    userAgent: 'MusicBot/1.0 (+https://ranvirpardeshi.vercel.app)',
    footer: 'Built by Ranvir • ranvirpardeshi.vercel.app',
};
function formatStartupBanner(tag, guilds, nodes, engine) {
    return [
        '',
        '  ┌────────────────────────────────────────────────────────┐',
        `  │  MusicBot • Built by ${exports.BRAND.author} (${exports.BRAND.shortUrl})  │`,
        '  ├────────────────────────────────────────────────────────┤',
        `  │  Bot     : ${tag}`,
        `  │  Guilds  : ${guilds}  |  Nodes: ${nodes}  |  Engine: ${engine}`,
        `  │  Website : ${exports.BRAND.website}`,
        '  └────────────────────────────────────────────────────────┘',
        '',
    ].join('\n');
}
//# sourceMappingURL=branding.js.map
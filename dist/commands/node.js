"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NodeCommand = void 0;
const discord_js_1 = require("discord.js");
const branding_1 = require("../utils/branding");
const emojis_1 = require("../utils/emojis");
const format_1 = require("../utils/format");
exports.NodeCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('node')
        .setDescription('Show status and load across all configured Lavalink nodes'),
    voiceChannelRequired: false,
    sameVoiceChannelRequired: false,
    queueRequired: false,
    async execute(interaction, client) {
        await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
        const statuses = client.lavalink.getNodeStatuses();
        const connectedCount = statuses.filter((s) => s.state === 'CONNECTED').length;
        const lines = statuses.map((s) => {
            const icon = s.state === 'CONNECTED'
                ? (0, emojis_1.emoji)('node_on')
                : s.state === 'CONNECTING'
                    ? (0, emojis_1.emoji)('node_warn')
                    : (0, emojis_1.emoji)('node_off');
            const activeTag = s.active ? ' ★' : '';
            const header = `${icon} **${s.name}**${activeTag} \`${s.state}\`${s.group ? ` • \`${s.group}\`` : ''}`;
            if (s.state !== 'CONNECTED') {
                return `${header}\n\`${s.url}\``;
            }
            const pingPart = s.latencyMs !== null ? ` • Ping: \`${s.latencyMs}ms\`` : '';
            return (`${header}\n` +
                `Players: \`${s.playingPlayers}/${s.players}\` • CPU: \`${s.cpuLoad}%\` • ` +
                `RAM: \`${s.memoryUsedMb}/${s.memoryAllocatedMb}MB\`${pingPart} • Up: \`${(0, format_1.formatUptime)(s.uptimeMs)}\``);
        });
        const ytdlpStatus = !client.resolver.ytdlp.isAvailable()
            ? 'unavailable'
            : client.resolver.ytdlp.hasCookies()
                ? 'ready (cookies)'
                : 'ready';
        const embed = new discord_js_1.EmbedBuilder()
            .setColor(connectedCount > 0 ? 0x2b2d31 : 0xed4245)
            .setDescription(lines.join('\n\n') || 'No Lavalink nodes configured.')
            .setFooter({
            text: `${connectedCount}/${statuses.length} online • Engine: ${client.config.defaultSearchEngine} • yt-dlp fallback: ${ytdlpStatus} • by ${branding_1.BRAND.author}`,
        });
        await interaction.editReply({ embeds: [embed] });
    },
};
//# sourceMappingURL=node.js.map
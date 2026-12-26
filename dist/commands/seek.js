"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SeekCommand = void 0;
const discord_js_1 = require("discord.js");
const emojis_1 = require("../utils/emojis");
const embed_1 = require("../utils/embed");
const format_1 = require("../utils/format");
exports.SeekCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('seek')
        .setDescription('Seek to a timestamp in the current track (e.g. 1:30 or 90s)')
        .addStringOption((option) => option
        .setName('time')
        .setDescription('Timestamp like 1:30, 0:45, 90s, or 2m10s')
        .setRequired(true)),
    voiceChannelRequired: true,
    sameVoiceChannelRequired: true,
    queueRequired: true,
    async execute(interaction, client) {
        await interaction.deferReply(client.config.ephemeralReplies ? { flags: discord_js_1.MessageFlags.Ephemeral } : undefined);
        const queue = client.queueManager.get(interaction.guildId);
        if (!queue?.current) {
            await interaction.editReply({ embeds: [(0, embed_1.createErrorEmbed)('Nothing is currently playing.')] });
            return;
        }
        if (queue.current.isStream) {
            await interaction.editReply({ embeds: [(0, embed_1.createErrorEmbed)('Cannot seek in a live stream.')] });
            return;
        }
        const raw = interaction.options.getString('time', true);
        const ms = (0, format_1.parseTimeToMs)(raw);
        if (ms === null) {
            await interaction.editReply({
                embeds: [(0, embed_1.createErrorEmbed)('Invalid time format. Use `1:30`, `90s`, or `2m10s`.')],
            });
            return;
        }
        const clamped = Math.min(ms, queue.current.length);
        const ok = await queue.seek(clamped);
        if (!ok) {
            await interaction.editReply({ embeds: [(0, embed_1.createErrorEmbed)('Could not seek in that track.')] });
            return;
        }
        await interaction.editReply({
            embeds: [(0, embed_1.createSuccessEmbed)(`${(0, emojis_1.emoji)('play')} Seeked to \`${(0, format_1.formatDuration)(clamped)}\``)],
        });
    },
};
//# sourceMappingURL=seek.js.map
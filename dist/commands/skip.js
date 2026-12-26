"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SkipCommand = void 0;
const discord_js_1 = require("discord.js");
const emojis_1 = require("../utils/emojis");
const embed_1 = require("../utils/embed");
const format_1 = require("../utils/format");
exports.SkipCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('skip')
        .setDescription('Skip the current track'),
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
        const skipped = await queue.skip();
        if (!skipped) {
            await interaction.editReply({ embeds: [(0, embed_1.createErrorEmbed)('Could not skip track.')] });
            return;
        }
        await interaction.editReply({
            embeds: [(0, embed_1.createSuccessEmbed)(`${(0, emojis_1.emoji)('skip')} Skipped **${(0, format_1.escapeMarkdown)((0, format_1.truncate)(skipped.title, 60))}**`)],
        });
    },
};
//# sourceMappingURL=skip.js.map
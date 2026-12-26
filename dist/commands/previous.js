"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PreviousCommand = void 0;
const discord_js_1 = require("discord.js");
const emojis_1 = require("../utils/emojis");
const embed_1 = require("../utils/embed");
const format_1 = require("../utils/format");
exports.PreviousCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('previous')
        .setDescription('Play the previous track'),
    voiceChannelRequired: true,
    sameVoiceChannelRequired: true,
    queueRequired: true,
    async execute(interaction, client) {
        await interaction.deferReply(client.config.ephemeralReplies ? { flags: discord_js_1.MessageFlags.Ephemeral } : undefined);
        const queue = client.queueManager.get(interaction.guildId);
        if (!queue?.previous) {
            await interaction.editReply({ embeds: [(0, embed_1.createErrorEmbed)('No previous track available.')] });
            return;
        }
        const prev = await queue.playPrevious();
        if (!prev) {
            await interaction.editReply({ embeds: [(0, embed_1.createErrorEmbed)('Could not replay previous track.')] });
            return;
        }
        await interaction.editReply({
            embeds: [
                (0, embed_1.createSuccessEmbed)(`${(0, emojis_1.emoji)('previous')} Playing previous: **${(0, format_1.escapeMarkdown)((0, format_1.truncate)(prev.title, 60))}**`),
            ],
        });
    },
};
//# sourceMappingURL=previous.js.map
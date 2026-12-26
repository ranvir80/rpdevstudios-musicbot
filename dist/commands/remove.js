"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RemoveCommand = void 0;
const discord_js_1 = require("discord.js");
const emojis_1 = require("../utils/emojis");
const embed_1 = require("../utils/embed");
const format_1 = require("../utils/format");
exports.RemoveCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('remove')
        .setDescription('Remove a track from the queue by position')
        .addIntegerOption((option) => option
        .setName('position')
        .setDescription('Position in the queue')
        .setMinValue(1)
        .setRequired(true)),
    voiceChannelRequired: true,
    sameVoiceChannelRequired: true,
    queueRequired: true,
    async execute(interaction, client) {
        await interaction.deferReply(client.config.ephemeralReplies ? { flags: discord_js_1.MessageFlags.Ephemeral } : undefined);
        const queue = client.queueManager.get(interaction.guildId);
        const position = interaction.options.getInteger('position', true);
        const removed = queue?.removeAt(position);
        if (!removed) {
            await interaction.editReply({
                embeds: [(0, embed_1.createErrorEmbed)(`Invalid position. Queue has **${queue?.tracks.length ?? 0}** upcoming track(s).`)],
            });
            return;
        }
        await interaction.editReply({
            embeds: [
                (0, embed_1.createSuccessEmbed)(`${(0, emojis_1.emoji)('success')} Removed **${(0, format_1.escapeMarkdown)((0, format_1.truncate)(removed.title, 60))}**`),
            ],
        });
    },
};
//# sourceMappingURL=remove.js.map
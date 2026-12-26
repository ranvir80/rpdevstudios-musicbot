"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ClearCommand = void 0;
const discord_js_1 = require("discord.js");
const emojis_1 = require("../utils/emojis");
const embed_1 = require("../utils/embed");
exports.ClearCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('clear')
        .setDescription('Clear all upcoming tracks from the queue'),
    voiceChannelRequired: true,
    sameVoiceChannelRequired: true,
    queueRequired: true,
    async execute(interaction, client) {
        await interaction.deferReply(client.config.ephemeralReplies ? { flags: discord_js_1.MessageFlags.Ephemeral } : undefined);
        const queue = client.queueManager.get(interaction.guildId);
        if (!queue || queue.tracks.length === 0) {
            await interaction.editReply({ embeds: [(0, embed_1.createErrorEmbed)('No upcoming tracks to clear.')] });
            return;
        }
        const removed = queue.clearUpcoming();
        await interaction.editReply({
            embeds: [(0, embed_1.createSuccessEmbed)(`${(0, emojis_1.emoji)('queue')} Cleared **${removed}** track(s) from the queue`)],
        });
    },
};
//# sourceMappingURL=clear.js.map
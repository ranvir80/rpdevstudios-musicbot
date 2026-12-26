"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StopCommand = void 0;
const discord_js_1 = require("discord.js");
const emojis_1 = require("../utils/emojis");
const embed_1 = require("../utils/embed");
exports.StopCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('stop')
        .setDescription('Stop playback, clear the queue, and disconnect'),
    voiceChannelRequired: true,
    sameVoiceChannelRequired: true,
    queueRequired: true,
    async execute(interaction, client) {
        await interaction.deferReply(client.config.ephemeralReplies ? { flags: discord_js_1.MessageFlags.Ephemeral } : undefined);
        const queue = client.queueManager.get(interaction.guildId);
        if (!queue) {
            await interaction.editReply({ embeds: [(0, embed_1.createErrorEmbed)('Nothing is currently playing.')] });
            return;
        }
        await queue.stop();
        await interaction.editReply({
            embeds: [(0, embed_1.createSuccessEmbed)(`${(0, emojis_1.emoji)('stop')} Stopped and cleared the queue`)],
        });
    },
};
//# sourceMappingURL=stop.js.map
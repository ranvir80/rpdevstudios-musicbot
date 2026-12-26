"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ResumeCommand = void 0;
const discord_js_1 = require("discord.js");
const emojis_1 = require("../utils/emojis");
const embed_1 = require("../utils/embed");
exports.ResumeCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('resume')
        .setDescription('Resume paused playback'),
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
        if (!queue.player.paused) {
            await interaction.editReply({ embeds: [(0, embed_1.createErrorEmbed)('Playback is not paused.')] });
            return;
        }
        await queue.setPause(false);
        await interaction.editReply({ embeds: [(0, embed_1.createSuccessEmbed)(`${(0, emojis_1.emoji)('play')} Resumed`)] });
    },
};
//# sourceMappingURL=resume.js.map
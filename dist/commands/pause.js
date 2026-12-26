"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PauseCommand = void 0;
const discord_js_1 = require("discord.js");
const emojis_1 = require("../utils/emojis");
const embed_1 = require("../utils/embed");
exports.PauseCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('pause')
        .setDescription('Pause playback'),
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
        if (queue.player.paused) {
            await interaction.editReply({ embeds: [(0, embed_1.createErrorEmbed)('Playback is already paused.')] });
            return;
        }
        await queue.setPause(true);
        await interaction.editReply({ embeds: [(0, embed_1.createSuccessEmbed)(`${(0, emojis_1.emoji)('pause')} Paused`)] });
    },
};
//# sourceMappingURL=pause.js.map
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VolumeCommand = void 0;
const discord_js_1 = require("discord.js");
const emojis_1 = require("../utils/emojis");
const embed_1 = require("../utils/embed");
exports.VolumeCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('volume')
        .setDescription('Set playback volume (1-100)')
        .addIntegerOption((option) => option
        .setName('amount')
        .setDescription('Volume level from 1 to 100')
        .setMinValue(1)
        .setMaxValue(100)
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
        const volume = await queue.setVolume(interaction.options.getInteger('amount', true));
        await interaction.editReply({
            embeds: [(0, embed_1.createSuccessEmbed)(`${(0, emojis_1.emoji)('volume')} Volume set to **${volume}%**`)],
        });
    },
};
//# sourceMappingURL=volume.js.map
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LoopCommand = void 0;
const discord_js_1 = require("discord.js");
const types_1 = require("../types");
const emojis_1 = require("../utils/emojis");
const embed_1 = require("../utils/embed");
exports.LoopCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('loop')
        .setDescription('Set loop mode for the current track or entire queue')
        .addStringOption((option) => option
        .setName('mode')
        .setDescription('Loop mode')
        .setRequired(true)
        .addChoices({ name: 'Off', value: types_1.RepeatMode.OFF }, { name: 'Track', value: types_1.RepeatMode.TRACK }, { name: 'Queue', value: types_1.RepeatMode.QUEUE })),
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
        const mode = interaction.options.getString('mode', true);
        queue.setRepeatMode(mode);
        const icon = mode === types_1.RepeatMode.TRACK ? (0, emojis_1.emoji)('loop_one') : (0, emojis_1.emoji)('loop');
        const label = mode === types_1.RepeatMode.TRACK ? 'Track' : mode === types_1.RepeatMode.QUEUE ? 'Queue' : 'Off';
        await interaction.editReply({
            embeds: [(0, embed_1.createSuccessEmbed)(`${icon} Loop set to **${label}**`)],
        });
    },
};
//# sourceMappingURL=loop.js.map
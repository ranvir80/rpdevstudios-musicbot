"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QueueCommand = void 0;
const discord_js_1 = require("discord.js");
const embed_1 = require("../utils/embed");
exports.QueueCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('queue')
        .setDescription('Show the current track and upcoming queue')
        .addIntegerOption((option) => option
        .setName('page')
        .setDescription('Page number')
        .setMinValue(1)
        .setRequired(false)),
    voiceChannelRequired: false,
    sameVoiceChannelRequired: false,
    queueRequired: true,
    async execute(interaction, client) {
        await interaction.deferReply();
        const queue = client.queueManager.get(interaction.guildId);
        if (!queue || (!queue.current && queue.tracks.length === 0)) {
            await interaction.editReply({ embeds: [(0, embed_1.createErrorEmbed)('Queue is empty.')] });
            return;
        }
        const page = interaction.options.getInteger('page') || 1;
        await interaction.editReply({
            embeds: [
                (0, embed_1.createQueueEmbed)(queue.current, queue.tracks, page, 10, queue.repeatMode, queue.autoplay),
            ],
        });
    },
};
//# sourceMappingURL=queue.js.map
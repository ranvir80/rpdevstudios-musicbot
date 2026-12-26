"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NowPlayingCommand = void 0;
const discord_js_1 = require("discord.js");
const embed_1 = require("../utils/embed");
exports.NowPlayingCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('nowplaying')
        .setDescription('Show the currently playing track'),
    voiceChannelRequired: false,
    sameVoiceChannelRequired: false,
    queueRequired: true,
    async execute(interaction, client) {
        await interaction.deferReply();
        const queue = client.queueManager.get(interaction.guildId);
        if (!queue?.current) {
            await interaction.editReply({ embeds: [(0, embed_1.createErrorEmbed)('Nothing is currently playing.')] });
            return;
        }
        await interaction.editReply({
            embeds: [
                (0, embed_1.createNowPlayingEmbed)(queue.current, queue.tracks.length, queue.repeatMode, queue.autoplay, queue.volume, queue.player.paused),
            ],
        });
    },
};
//# sourceMappingURL=nowplaying.js.map
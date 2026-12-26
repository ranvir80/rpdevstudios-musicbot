"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShuffleCommand = void 0;
const discord_js_1 = require("discord.js");
const emojis_1 = require("../utils/emojis");
const embed_1 = require("../utils/embed");
exports.ShuffleCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('shuffle')
        .setDescription('Shuffle the upcoming queue'),
    voiceChannelRequired: true,
    sameVoiceChannelRequired: true,
    queueRequired: true,
    async execute(interaction, client) {
        await interaction.deferReply(client.config.ephemeralReplies ? { flags: discord_js_1.MessageFlags.Ephemeral } : undefined);
        const queue = client.queueManager.get(interaction.guildId);
        if (!queue || !queue.shuffle()) {
            await interaction.editReply({
                embeds: [(0, embed_1.createErrorEmbed)('Need at least **2** upcoming tracks to shuffle.')],
            });
            return;
        }
        await interaction.editReply({
            embeds: [(0, embed_1.createSuccessEmbed)(`${(0, emojis_1.emoji)('shuffle')} Shuffled **${queue.tracks.length}** tracks`)],
        });
    },
};
//# sourceMappingURL=shuffle.js.map
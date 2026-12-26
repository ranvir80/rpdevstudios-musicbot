"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AutoplayCommand = void 0;
const discord_js_1 = require("discord.js");
const emojis_1 = require("../utils/emojis");
const embed_1 = require("../utils/embed");
exports.AutoplayCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('autoplay')
        .setDescription('Toggle automatic similar track recommendations')
        .addStringOption((option) => option
        .setName('mode')
        .setDescription('Leave empty to toggle, or choose On / Off')
        .setRequired(false)
        .addChoices({ name: 'On', value: 'on' }, { name: 'Off', value: 'off' })),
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
        const mode = interaction.options.getString('mode');
        const enabled = mode ? mode === 'on' : !queue.autoplay;
        queue.autoplay = enabled;
        await interaction.editReply({
            embeds: [
                (0, embed_1.createSuccessEmbed)(`${(0, emojis_1.emoji)('autoplay')} Autoplay **${enabled ? 'enabled' : 'disabled'}**`),
            ],
        });
    },
};
//# sourceMappingURL=autoplay.js.map
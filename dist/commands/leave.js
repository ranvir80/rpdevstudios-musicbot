"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeaveCommand = void 0;
const discord_js_1 = require("discord.js");
const emojis_1 = require("../utils/emojis");
const embed_1 = require("../utils/embed");
exports.LeaveCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('leave')
        .setDescription('Disconnect the bot from the voice channel'),
    voiceChannelRequired: true,
    sameVoiceChannelRequired: true,
    queueRequired: false,
    async execute(interaction, client) {
        await interaction.deferReply(client.config.ephemeralReplies ? { flags: discord_js_1.MessageFlags.Ephemeral } : undefined);
        const guildId = interaction.guildId;
        const botVoiceId = interaction.guild?.members.me?.voice?.channelId;
        if (!client.queueManager.has(guildId) && !botVoiceId) {
            await interaction.editReply({ embeds: [(0, embed_1.createErrorEmbed)('I am not in a voice channel.')] });
            return;
        }
        if (client.queueManager.has(guildId)) {
            await client.queueManager.destroy(guildId, 'User requested leave');
        }
        else {
            await client.lavalink.shoukaku.leaveVoiceChannel(guildId).catch(() => null);
        }
        await interaction.editReply({
            embeds: [(0, embed_1.createSuccessEmbed)(`${(0, emojis_1.emoji)('stop')} Disconnected`)],
        });
    },
};
//# sourceMappingURL=leave.js.map
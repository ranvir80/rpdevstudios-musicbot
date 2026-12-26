"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SkipToCommand = void 0;
const discord_js_1 = require("discord.js");
const emojis_1 = require("../utils/emojis");
const embed_1 = require("../utils/embed");
const format_1 = require("../utils/format");
exports.SkipToCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('skipto')
        .setDescription('Jump directly to a position in the queue')
        .addIntegerOption((option) => option
        .setName('position')
        .setDescription('Track number in the queue')
        .setMinValue(1)
        .setRequired(true)),
    voiceChannelRequired: true,
    sameVoiceChannelRequired: true,
    queueRequired: true,
    async execute(interaction, client) {
        await interaction.deferReply(client.config.ephemeralReplies ? { flags: discord_js_1.MessageFlags.Ephemeral } : undefined);
        const queue = client.queueManager.get(interaction.guildId);
        const position = interaction.options.getInteger('position', true);
        if (!queue || position > queue.tracks.length) {
            await interaction.editReply({
                embeds: [(0, embed_1.createErrorEmbed)(`Invalid position. Queue has **${queue?.tracks.length ?? 0}** upcoming track(s).`)],
            });
            return;
        }
        const target = await queue.skipTo(position);
        if (!target) {
            await interaction.editReply({ embeds: [(0, embed_1.createErrorEmbed)('Could not skip to that track.')] });
            return;
        }
        await interaction.editReply({
            embeds: [
                (0, embed_1.createSuccessEmbed)(`${(0, emojis_1.emoji)('skip')} Jumped to **${(0, format_1.escapeMarkdown)((0, format_1.truncate)(target.title, 60))}**`),
            ],
        });
    },
};
//# sourceMappingURL=skipto.js.map
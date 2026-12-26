"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HelpCommand = void 0;
const discord_js_1 = require("discord.js");
const branding_1 = require("../utils/branding");
const emojis_1 = require("../utils/emojis");
exports.HelpCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('help')
        .setDescription('Show all music commands'),
    voiceChannelRequired: false,
    sameVoiceChannelRequired: false,
    queueRequired: false,
    async execute(interaction, _client) {
        const embed = new discord_js_1.EmbedBuilder()
            .setColor(0x2b2d31)
            .setDescription([
            `${(0, emojis_1.emoji)('music')} **Playback**`,
            '`/play <query> [engine]` `/pause` `/resume` `/skip` `/skipto <pos>` `/previous` `/seek <time>` `/stop` `/leave`',
            '',
            `${(0, emojis_1.emoji)('queue')} **Queue & Modes**`,
            '`/queue [page]` `/nowplaying` `/shuffle` `/loop <mode>` `/autoplay [mode]` `/remove <pos>` `/clear` `/volume <1-100>`',
            '',
            `${(0, emojis_1.emoji)('info')} **System**`,
            '`/node` `/sync [dry_run]` `/help`',
            '',
            `Built by [**${branding_1.BRAND.author}**](<${branding_1.BRAND.website}>)`,
        ].join('\n'))
            .setFooter({ text: branding_1.BRAND.footer });
        await interaction.reply({ embeds: [embed], flags: discord_js_1.MessageFlags.Ephemeral });
    },
};
//# sourceMappingURL=help.js.map
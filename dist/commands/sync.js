"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SyncCommand = void 0;
const discord_js_1 = require("discord.js");
const CommandSync_1 = require("../structures/CommandSync");
const index_1 = require("./index");
const emojis_1 = require("../utils/emojis");
const embed_1 = require("../utils/embed");
exports.SyncCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('sync')
        .setDescription('Sync slash commands (creates, updates, or deletes only what changed)')
        .setDefaultMemberPermissions(discord_js_1.PermissionFlagsBits.Administrator)
        .addBooleanOption((option) => option
        .setName('dry_run')
        .setDescription('Preview changes without modifying Discord commands')
        .setRequired(false)),
    voiceChannelRequired: false,
    sameVoiceChannelRequired: false,
    queueRequired: false,
    ownerOnly: true,
    async execute(interaction, client) {
        await interaction.deferReply({ flags: discord_js_1.MessageFlags.Ephemeral });
        const dryRun = interaction.options.getBoolean('dry_run') ?? false;
        const report = await (0, CommandSync_1.syncApplicationCommands)(index_1.allCommands, {
            token: client.config.token,
            clientId: client.config.clientId,
            guildId: client.config.guildId,
            dryRun,
        });
        const lines = [
            `${(0, emojis_1.emoji)('success')} **Command sync ${dryRun ? '(dry run) ' : ''}done** (\`${report.scope}\`)`,
            `Added: \`${report.added.length}\` • Updated: \`${report.updated.length}\` • Removed: \`${report.removed.length}\` • Unchanged: \`${report.unchanged.length}\``,
        ];
        if (report.added.length)
            lines.push(`+ ${report.added.map((n) => `\`/${n}\``).join(' ')}`);
        if (report.updated.length)
            lines.push(`~ ${report.updated.map((n) => `\`/${n}\``).join(' ')}`);
        if (report.removed.length)
            lines.push(`- ${report.removed.map((n) => `\`/${n}\``).join(' ')}`);
        await interaction.editReply({
            embeds: [(0, embed_1.createSuccessEmbed)(lines.join('\n'))],
        });
    },
};
//# sourceMappingURL=sync.js.map
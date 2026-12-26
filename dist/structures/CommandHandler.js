"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommandHandler = void 0;
const discord_js_1 = require("discord.js");
const embed_1 = require("../utils/embed");
const errors_1 = require("../utils/errors");
const logger_1 = require("../utils/logger");
const log = (0, logger_1.createLogger)('CommandHandler');
class CommandHandler {
    commands = new discord_js_1.Collection();
    client;
    constructor(client) {
        this.client = client;
    }
    register(command) {
        this.commands.set(command.data.name, command);
    }
    async handleAutocomplete(interaction) {
        const command = this.commands.get(interaction.commandName);
        if (!command?.autocomplete)
            return;
        try {
            await command.autocomplete(interaction, this.client);
        }
        catch (error) {
            log.debug(`Autocomplete error for /${interaction.commandName}:`, error);
            await interaction.respond([]).catch(() => null);
        }
    }
    async replyError(interaction, message) {
        const payload = { embeds: [(0, embed_1.createErrorEmbed)(message)], flags: discord_js_1.MessageFlags.Ephemeral };
        if (interaction.deferred || interaction.replied) {
            await interaction.followUp(payload).catch(() => null);
        }
        else {
            await interaction.reply(payload).catch(() => null);
        }
    }
    async handle(interaction) {
        const command = this.commands.get(interaction.commandName);
        if (!command)
            return;
        if (!interaction.inGuild() || !interaction.guildId) {
            return this.replyError(interaction, 'This command can only be used in a server.');
        }
        if (command.ownerOnly) {
            const isOwner = this.client.config.ownerIds.includes(interaction.user.id);
            const isAdmin = interaction.memberPermissions?.has(discord_js_1.PermissionsBitField.Flags.Administrator) ?? false;
            if (!isOwner && !(this.client.config.ownerIds.length === 0 && isAdmin)) {
                return this.replyError(interaction, 'You do not have permission to run this command.');
            }
        }
        const member = interaction.member;
        const botMember = interaction.guild?.members.me;
        if ((command.voiceChannelRequired ?? true) && !member.voice?.channelId) {
            return this.replyError(interaction, 'Join a voice channel first.');
        }
        if ((command.sameVoiceChannelRequired ?? true) &&
            botMember?.voice?.channelId &&
            member.voice?.channelId &&
            botMember.voice.channelId !== member.voice.channelId) {
            return this.replyError(interaction, `Join <#${botMember.voice.channelId}> to use this.`);
        }
        if (command.queueRequired ?? false) {
            const queue = this.client.queueManager.get(interaction.guildId);
            if (!queue || (!queue.current && queue.tracks.length === 0)) {
                return this.replyError(interaction, 'Nothing is currently playing.');
            }
        }
        try {
            await command.execute(interaction, this.client);
        }
        catch (error) {
            log.error(`Error executing /${interaction.commandName}:`, error);
            await this.replyError(interaction, (0, errors_1.toUserError)(error));
        }
    }
}
exports.CommandHandler = CommandHandler;
//# sourceMappingURL=CommandHandler.js.map
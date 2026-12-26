"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PlayCommand = void 0;
const discord_js_1 = require("discord.js");
const embed_1 = require("../utils/embed");
const errors_1 = require("../utils/errors");
const format_1 = require("../utils/format");
exports.PlayCommand = {
    data: new discord_js_1.SlashCommandBuilder()
        .setName('play')
        .setDescription('Play a song or playlist (YouTube, Spotify, SoundCloud, URLs)')
        .addStringOption((option) => option
        .setName('query')
        .setDescription('Song name, artist, or URL')
        .setRequired(true)
        .setAutocomplete(true))
        .addStringOption((option) => option
        .setName('engine')
        .setDescription('Preferred search engine')
        .setRequired(false)
        .addChoices({ name: 'YouTube Music', value: 'ytmsearch' }, { name: 'YouTube', value: 'ytsearch' }, { name: 'SoundCloud', value: 'scsearch' }, { name: 'Spotify (LavaSrc)', value: 'spsearch' })),
    voiceChannelRequired: true,
    sameVoiceChannelRequired: true,
    queueRequired: false,
    async autocomplete(interaction, client) {
        const focused = interaction.options.getFocused().trim();
        if (focused.length < 2 || /^https?:\/\//i.test(focused)) {
            await interaction.respond([]);
            return;
        }
        const tracks = await client.resolver.autocomplete(focused);
        await interaction.respond(tracks.slice(0, 8).map((t) => ({
            name: (0, format_1.truncate)(`${t.title} — ${t.author}`, 100),
            value: (0, format_1.truncate)(t.uri || `${t.author} - ${t.title}`, 100),
        })));
    },
    async execute(interaction, client) {
        const ephemeral = client.config.ephemeralReplies;
        await interaction.deferReply(ephemeral ? { flags: discord_js_1.MessageFlags.Ephemeral } : undefined);
        const member = interaction.member;
        const guild = interaction.guild;
        const me = guild?.members.me;
        const voiceChannelId = member.voice?.channelId;
        if (!voiceChannelId || !interaction.guildId || !guild || !me) {
            await interaction.editReply({
                embeds: [(0, embed_1.createErrorEmbed)('Join a voice channel first.')],
            });
            return;
        }
        const voiceChannel = guild.channels.cache.get(voiceChannelId) ??
            (await guild.channels.fetch(voiceChannelId).catch(() => null));
        if (voiceChannel?.isVoiceBased()) {
            const perms = voiceChannel.permissionsFor(me);
            if (!perms?.has([discord_js_1.PermissionsBitField.Flags.Connect, discord_js_1.PermissionsBitField.Flags.Speak])) {
                await interaction.editReply({
                    embeds: [(0, embed_1.createErrorEmbed)('I need **Connect** and **Speak** permissions in your voice channel.')],
                });
                return;
            }
        }
        const query = interaction.options.getString('query', true).trim();
        const engine = (interaction.options.getString('engine') || undefined);
        const requesterName = member.displayName || interaction.user.username;
        try {
            const result = await client.resolver.resolve(query, {
                requesterId: interaction.user.id,
                requesterName,
                engine,
            });
            if (result.kind === 'empty') {
                await interaction.editReply({
                    embeds: [(0, embed_1.createErrorEmbed)(`No results found for **${(0, format_1.truncate)(query, 80)}**.`)],
                });
                return;
            }
            if (result.kind === 'error') {
                await interaction.editReply({
                    embeds: [(0, embed_1.createErrorEmbed)(result.message || 'Could not load that track.')],
                });
                return;
            }
            const queue = await client.queueManager.getOrCreate({
                guildId: interaction.guildId,
                textChannelId: interaction.channelId,
                voiceChannelId,
            });
            if (result.kind === 'playlist') {
                const enqueueRes = queue.enqueue(result.tracks, true);
                if (enqueueRes.added === 0) {
                    await interaction.editReply({
                        embeds: [(0, embed_1.createErrorEmbed)(`Queue is full (max ${client.config.maxQueueSize} tracks).`)],
                    });
                    return;
                }
                const totalDuration = result.tracks
                    .slice(0, enqueueRes.added)
                    .reduce((acc, t) => acc + t.length, 0);
                await interaction.editReply({
                    embeds: [
                        (0, embed_1.createPlaylistAddedEmbed)(result.playlistName || 'Playlist', enqueueRes.added, totalDuration, enqueueRes.dropped, result.source),
                    ],
                });
                return;
            }
            const track = result.kind === 'track' || result.kind === 'search' ? result.tracks[0] : null;
            if (!track) {
                await interaction.editReply({
                    embeds: [(0, embed_1.createErrorEmbed)('No playable track found.')],
                });
                return;
            }
            const enqueueRes = queue.enqueue(track, true);
            if (enqueueRes.added === 0) {
                await interaction.editReply({
                    embeds: [(0, embed_1.createErrorEmbed)(`Queue is full (max ${client.config.maxQueueSize} tracks).`)],
                });
                return;
            }
            await interaction.editReply({
                embeds: [
                    (0, embed_1.createTrackAddedEmbed)(track, enqueueRes.position, enqueueRes.startedImmediately),
                ],
            });
        }
        catch (error) {
            await interaction.editReply({
                embeds: [(0, embed_1.createErrorEmbed)((0, errors_1.toUserError)(error))],
            });
        }
    },
};
//# sourceMappingURL=play.js.map
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PlayerState = exports.RepeatMode = void 0;
exports.detectTrackSource = detectTrackSource;
exports.toCompactTrack = toCompactTrack;
var RepeatMode;
(function (RepeatMode) {
    RepeatMode["OFF"] = "OFF";
    RepeatMode["TRACK"] = "TRACK";
    RepeatMode["QUEUE"] = "QUEUE";
})(RepeatMode || (exports.RepeatMode = RepeatMode = {}));
var PlayerState;
(function (PlayerState) {
    PlayerState["IDLE"] = "IDLE";
    PlayerState["PLAYING"] = "PLAYING";
    PlayerState["PAUSED"] = "PAUSED";
    PlayerState["DESTROYED"] = "DESTROYED";
})(PlayerState || (exports.PlayerState = PlayerState = {}));
function detectTrackSource(uri, sourceName) {
    const src = (sourceName ?? '').toLowerCase();
    const url = (uri ?? '').toLowerCase();
    if (src === 'spotify' || url.includes('spotify.com'))
        return 'spotify';
    if (src === 'soundcloud' || url.includes('soundcloud.com') || url.includes('snd.sc')) {
        return 'soundcloud';
    }
    if (src === 'youtube' ||
        src === 'ytmusic' ||
        url.includes('youtube.com') ||
        url.includes('youtu.be')) {
        return 'youtube';
    }
    if (src === 'http' || url.startsWith('http://') || url.startsWith('https://')) {
        return 'http';
    }
    return 'other';
}
function toCompactTrack(rawTrack, requesterId, requesterName, overrideSource) {
    return {
        encoded: rawTrack.encoded,
        title: rawTrack.info.title || 'Unknown Title',
        author: rawTrack.info.author || 'Unknown Artist',
        length: Number(rawTrack.info.length) || 0,
        identifier: rawTrack.info.identifier,
        uri: rawTrack.info.uri,
        artworkUrl: rawTrack.info.artworkUrl,
        source: overrideSource ?? detectTrackSource(rawTrack.info.uri, rawTrack.info.sourceName),
        requesterId,
        requesterName,
        isStream: Boolean(rawTrack.info.isStream),
    };
}
//# sourceMappingURL=index.js.map
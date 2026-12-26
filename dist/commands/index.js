"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.allCommands = void 0;
const play_1 = require("./play");
const skip_1 = require("./skip");
const skipto_1 = require("./skipto");
const previous_1 = require("./previous");
const pause_1 = require("./pause");
const resume_1 = require("./resume");
const stop_1 = require("./stop");
const leave_1 = require("./leave");
const queue_1 = require("./queue");
const nowplaying_1 = require("./nowplaying");
const loop_1 = require("./loop");
const shuffle_1 = require("./shuffle");
const clear_1 = require("./clear");
const remove_1 = require("./remove");
const seek_1 = require("./seek");
const volume_1 = require("./volume");
const autoplay_1 = require("./autoplay");
const node_1 = require("./node");
const help_1 = require("./help");
const sync_1 = require("./sync");
exports.allCommands = [
    play_1.PlayCommand,
    skip_1.SkipCommand,
    skipto_1.SkipToCommand,
    previous_1.PreviousCommand,
    pause_1.PauseCommand,
    resume_1.ResumeCommand,
    stop_1.StopCommand,
    leave_1.LeaveCommand,
    queue_1.QueueCommand,
    nowplaying_1.NowPlayingCommand,
    loop_1.LoopCommand,
    shuffle_1.ShuffleCommand,
    clear_1.ClearCommand,
    remove_1.RemoveCommand,
    seek_1.SeekCommand,
    volume_1.VolumeCommand,
    autoplay_1.AutoplayCommand,
    node_1.NodeCommand,
    help_1.HelpCommand,
    sync_1.SyncCommand,
];
//# sourceMappingURL=index.js.map
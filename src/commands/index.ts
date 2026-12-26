import { Command } from '../structures/Command';
import { PlayCommand } from './play';
import { SkipCommand } from './skip';
import { SkipToCommand } from './skipto';
import { PreviousCommand } from './previous';
import { PauseCommand } from './pause';
import { ResumeCommand } from './resume';
import { StopCommand } from './stop';
import { LeaveCommand } from './leave';
import { QueueCommand } from './queue';
import { NowPlayingCommand } from './nowplaying';
import { LoopCommand } from './loop';
import { ShuffleCommand } from './shuffle';
import { ClearCommand } from './clear';
import { RemoveCommand } from './remove';
import { SeekCommand } from './seek';
import { VolumeCommand } from './volume';
import { AutoplayCommand } from './autoplay';
import { NodeCommand } from './node';
import { HelpCommand } from './help';
import { SyncCommand } from './sync';

export const allCommands: Command[] = [
  PlayCommand,
  SkipCommand,
  SkipToCommand,
  PreviousCommand,
  PauseCommand,
  ResumeCommand,
  StopCommand,
  LeaveCommand,
  QueueCommand,
  NowPlayingCommand,
  LoopCommand,
  ShuffleCommand,
  ClearCommand,
  RemoveCommand,
  SeekCommand,
  VolumeCommand,
  AutoplayCommand,
  NodeCommand,
  HelpCommand,
  SyncCommand,
];

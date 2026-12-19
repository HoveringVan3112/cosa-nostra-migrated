import type { RuleAlert, RuleAlertKey } from './alerts';

export type PlayerId = string;
export type RoomId = string;

export type Faction = 'TOWN' | 'MAFIA' | 'NEUTRAL';

export type SubFaction = 'KILLING' | 'PROTECTIVE' | 'INFORMATIVE' | 'SUPPORT' | 'NONE';

export type RoleId =
  | 'VIGILANTE' | 'VETERAN' | 'DOCTOR' | 'BODYGUARD' | 'JAILOR'
  | 'LOOKOUT' | 'SHERIFF' | 'SPY' | 'PRIVATE_EYE' | 'ESCORT'
  | 'MAYOR' | 'TRANSPORTER' | 'RETRIBUTIONIST' | 'MEDIUM'
  | 'GODFATHER' | 'CONSORT' | 'FRAMER' | 'HYPNOTIZER' | 'DISGUISER'
  | 'POISONER' | 'TRAPPER'
  | 'JESTER' | 'EXECUTIONER' | 'WITCH';

export type WitchSpell = 'MIND_CONTROL' | 'NECROMANCY' | 'REJUVENATION';
export type TrialVerdict = 'guilty' | 'innocent' | 'abstain';

export type AbilityTargetType =
  | 'SELF'
  | 'PLAYER'
  | 'TWO_PLAYERS'
  | 'TWO_PLAYERS_EXCLUDING_SELF'
  | 'UP_TO_TWO'
  | 'YES_NO'
  | 'CHOICE'
  | 'NONE'
  | 'MAFIA_MEMBER_AND_TARGET'
  | 'ALERT_CHOICE'
  | 'DEAD_UP_TO_TWO'
  | 'WITCH_SPELL';

export interface Ability {
  id: string;
  name: string;
  targetType: AbilityTargetType;
  charges?: number;
  nightAbility: boolean;
  description?: string;
}

export interface RoleDefinition {
  id: RoleId;
  name: string;
  faction: Faction;
  subFaction: SubFaction;
  unique: boolean;
  /** Roles marked difficult are never handed to players who opted out. */
  difficult: boolean;
  description: string;
  tips: string;
  targetScreen: string;
  immunitiesText: string;
  notes?: string;
  abilities: Ability[];
  roleblockImmune?: boolean;
  attackImmuneFirst?: boolean;
  attackImmuneAlways?: boolean;
}

export interface Player {
  id: PlayerId;
  name: string;
  roleId: RoleId | null;
  wantsSimpleRole: boolean;
  alive: boolean;
  baseVoteWeight: number;
  roleCharges: Record<string, number>;
  hasAttackedImmunityUsed: boolean;
  alerts: RuleAlert[];
  blackmailed: boolean;
  poisoned: boolean;
  poisonedNight: number | null;
  framed: boolean;
  framedFaction: Faction | null;
  hypnotizedAlert: string | null;
  jailorImprisoned: boolean;
  roleblocked: boolean;
  roleblockedBy: PlayerId | null;
  visitedBy: PlayerId[];
  visitedTarget: PlayerId | null;
  escortLastTarget: PlayerId | null;
  veteranOnAlert: boolean;
  vigilanteKilledTown: boolean;
  jesterHauntTarget: PlayerId | null;
  jesterGuiltyVoterIds: PlayerId[];
  executionerTargetId: PlayerId | null;
  executionerTargetExecuted: boolean;
  isJesterNow: boolean;
  jesterExecuted: boolean;
  mediumSeanceUsed: boolean;
  seanceMessage: string | null;
  seanceFrom: PlayerId | null;
  retributionistTarget: PlayerId | null;
  spyMafiaVisitors: string[];
  lookoutResult: string[];
  sheriffResult: string | null;
  peResult: string[] | null;
  peMode: 'STALK' | 'INVESTIGATE' | null;
  stalkResult: string | null;
  godfatherMafiaMember: PlayerId | null;
  godfatherOrderedMemberId: PlayerId | null;
  witchControlledRoleId: RoleId | null;
  godfatherIsCurrent: boolean;
  disguisedRoleId: RoleId | null;
  witchSpell: WitchSpell | null;
  witchSpellActorId: PlayerId | null;
  witchSpellDeadId: PlayerId | null;
  witchSpellTargetIds: PlayerId[];
  witchSpellSetDay: number;
  witchRejuvenationCasts: number;
  witchExtraImmunities: number;
}

export type Phase = 'LOBBY' | 'NIGHT' | 'DAY_DISCUSSION' | 'DAY_VOTING' | 'TRIAL_DEFENSE' | 'TRIAL_VOTE' | 'GAME_OVER';

export interface NightAction {
  actorId: PlayerId;
  abilityId: string;
  targets: PlayerId[];
  locked: boolean;
  alertKey?: RuleAlertKey;
  mafiaMemberId?: PlayerId;
}

export interface DeathEvent {
  playerId: PlayerId;
  roleId: RoleId;
  displayRoleId?: RoleId;
  cause: string;
}

export interface DeadChatMessage {
  id: string;
  senderId: PlayerId;
  senderName: string;
  content: string;
  timestamp: number;
}

export interface SeanceMessage {
  fromId: PlayerId;
  toId: PlayerId;
  content: string;
  timestamp: number;
}

export interface CompositionCounter {
  /** 'ANY' means random across every faction. */
  faction: Faction | 'ANY';
  /** 'ANY' means random within the chosen faction. */
  subFaction: SubFaction | 'ANY';
  count: number;
}

export interface RoomConfig {
  composition: CompositionCounter[];
  duplicateAllowed: boolean;
  timers?: Partial<TimerConfig>;
}

export interface Whisper {
  id: string;
  fromId: PlayerId;
  toId: PlayerId;
  content: string;
  timestamp: number;
  dayCount: number;
  phase: Phase;
}

export interface AlertHistoryEntry {
  day: number;
  playerId: PlayerId;
  alerts: RuleAlert[];
  globalAlerts?: RuleAlert[];
}

export interface TimerConfig {
  nightMs: number;
  discussionMs: number;
  votingMs: number;
  trialDefenseMs: number;
  trialVoteMs: number;
}

export interface GameState {
  roomId: RoomId;
  phase: Phase;
  hostId: PlayerId;
  players: Player[];
  roleList: RoleId[];
  rolePool: RoleId[];
  composition: CompositionCounter[];
  capacity: number;
  duplicateAllowed: boolean;
  startCountdownEnd: number | null;
  devMode: boolean;
  dayCount: number;
  daysWithNoDeaths: number;
  nightCount: number;
  timerEnd: number | null;
  timerConfig: TimerConfig;
  autoEndNight: boolean;
  currentTrialTargetId: PlayerId | null;
  votingRemainingMsAtTrial: number;
  votes: { [voterId: string]: PlayerId | null };
  trialVotes: Partial<Record<PlayerId, TrialVerdict>>;
  nightActions: NightAction[];
  mediumChanneledIds: PlayerId[];
  deadChat: DeadChatMessage[];
  seances: SeanceMessage[];
  whispers: Whisper[];
  alertHistory: AlertHistoryEntry[];
  graveyard: DeathEvent[];
  lastDeaths: DeathEvent[];
  gameOver: boolean;
  winnerFaction: Faction | null;
  winnerLabel: string;
  winnerIds: PlayerId[];
  trapState: { ownerId: PlayerId; targetId: PlayerId; active: boolean; placedNight: number } | null;
  mayorRevealed: boolean;
  publicLog: string[];
  nightSubmittedCount: number;
  nightTotalNeeded: number;
  lastNightAlerts: { playerId: PlayerId; alerts: RuleAlert[] }[];
  lastNightSpyMafiaVisits: string[];
  lastNightLookoutResults: { [playerId: string]: string[] };
  lastNightSheriffResults: { [playerId: string]: string };
  lastNightPEResults: { [playerId: string]: string[] };
  lastNightStalkResults: { [playerId: string]: string };
  lastNightWitchRoles: { [playerId: string]: RoleId };
  lastNightSeances: SeanceMessage[];
}

export const TOWN_ROLES: RoleId[] = ['VIGILANTE','VETERAN','DOCTOR','BODYGUARD','JAILOR','LOOKOUT','SHERIFF','SPY','PRIVATE_EYE','ESCORT','MAYOR','TRANSPORTER','RETRIBUTIONIST','MEDIUM'];
export const MAFIA_ROLES: RoleId[] = ['GODFATHER','CONSORT','FRAMER','HYPNOTIZER','DISGUISER','POISONER','TRAPPER'];
export const NEUTRAL_ROLES: RoleId[] = ['JESTER','EXECUTIONER','WITCH'];

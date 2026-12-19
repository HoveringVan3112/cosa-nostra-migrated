import { GameState, Player, RoleId, PlayerId, TimerConfig, TOWN_ROLES } from './types';
import { ROLE_REGISTRY } from './roles';
import { ALERTS } from './alerts';
import { createRng, createSeed, pickRandom, shuffle, type Rng } from '../random';

export function createPlayer(id: PlayerId, name: string, wantsSimpleRole = false): Player {
  return {
    id,
    name,
    roleId: null,
    wantsSimpleRole,
    alive: true,
    baseVoteWeight: 1,
    roleCharges: {},
    hasAttackedImmunityUsed: false,
    alerts: [],
    blackmailed: false,
    poisoned: false,
    poisonedNight: null,
    framed: false,
    framedFaction: null,
    hypnotizedAlert: null,
    jailorImprisoned: false,
    roleblocked: false,
    roleblockedBy: null,
    visitedBy: [],
    visitedTarget: null,
    escortLastTarget: null,
    veteranOnAlert: false,
    vigilanteKilledTown: false,
    jesterHauntTarget: null,
    jesterGuiltyVoterIds: [],
    executionerTargetId: null,
    executionerTargetExecuted: false,
    isJesterNow: false,
    jesterExecuted: false,
    mediumSeanceUsed: false,
    seanceMessage: null,
    seanceFrom: null,
    retributionistTarget: null,
    spyMafiaVisitors: [],
    lookoutResult: [],
    sheriffResult: null,
    peResult: null,
    peMode: null,
    stalkResult: null,
    godfatherMafiaMember: null,
    godfatherOrderedMemberId: null,
    witchControlledRoleId: null,
    godfatherIsCurrent: false,
    disguisedRoleId: null,
    witchSpell: null,
    witchSpellActorId: null,
    witchSpellDeadId: null,
    witchSpellTargetIds: [],
    witchSpellSetDay: 0,
    witchRejuvenationCasts: 0,
    witchExtraImmunities: 0,
  };
}

export function defaultTimerConfig(): TimerConfig {
  return {
    nightMs: 60_000,
    discussionMs: 300_000,
    votingMs: 300_000,
    trialDefenseMs: 60_000,
    trialVoteMs: 10_000,
  };
}

export function createGameState(roomId: string, hostId: PlayerId): GameState {
  return {
    roomId,
    phase: 'LOBBY',
    hostId,
    players: [],
    roleList: [],
    rolePool: [],
    composition: [],
    capacity: 0,
    duplicateAllowed: false,
    startCountdownEnd: null,
    devMode: false,
    dayCount: 0,
    daysWithNoDeaths: 0,
    nightCount: 0,
    timerEnd: null,
    timerConfig: defaultTimerConfig(),
    autoEndNight: true,
    currentTrialTargetId: null,
    votingRemainingMsAtTrial: 0,
    votes: {},
    trialVotes: {},
    nightActions: [],
    mediumChanneledIds: [],
    deadChat: [],
    seances: [],
    whispers: [],
    alertHistory: [],
    graveyard: [],
    lastDeaths: [],
    gameOver: false,
    winnerFaction: null,
    winnerLabel: '',
    winnerIds: [],
    trapState: null,
    mayorRevealed: false,
    publicLog: [],
    nightSubmittedCount: 0,
    nightTotalNeeded: 0,
    lastNightAlerts: [],
    lastNightSpyMafiaVisits: [],
    lastNightLookoutResults: {},
    lastNightSheriffResults: {},
    lastNightPEResults: {},
    lastNightStalkResults: {},
    lastNightWitchRoles: {},
    lastNightSeances: [],
  };
}

function applyRole(player: Player, roleId: RoleId): void {
  player.roleId = roleId;
  player.roleCharges = {};
  const def = ROLE_REGISTRY[roleId];
  for (const ability of def.abilities) {
    if (ability.charges !== undefined) {
      player.roleCharges[ability.id] = ability.charges;
    }
  }
  player.alive = true;
  if (roleId === 'GODFATHER') {
    player.godfatherIsCurrent = true;
  }
}

function assignExecutionerTargets(players: Player[], rng: Rng): void {
  const executioners = players.filter(p => p.roleId === 'EXECUTIONER');
  const townPlayers = players.filter(p => p.roleId && TOWN_ROLES.includes(p.roleId));
  for (const exec of executioners) {
    if (exec.executionerTargetId) continue;
    const candidates = townPlayers.filter(p => p.id !== exec.id && p.roleId !== 'MAYOR');
    const target = pickRandom(rng, candidates);
    if (target) {
      exec.executionerTargetId = target.id;
      const message = ALERTS.executionerTarget(target.name);
      if (!exec.alerts.includes(message)) exec.alerts.push(message);
    }
  }
}

export function assignRoles(players: Player[], roleList: RoleId[], rng = createRng(createSeed())): void {
  if (roleList.length === 0) return;
  const shuffled = shuffle(rng, roleList);
  const shuffledPlayers = shuffle(rng, players);
  for (let i = 0; i < shuffledPlayers.length; i++) {
    applyRole(shuffledPlayers[i], shuffled[i % shuffled.length]);
  }
  assignExecutionerTargets(shuffledPlayers, rng);
}

// Dev mode: host assigns an exact role to every player
export function assignRolesFixed(
  players: Player[],
  assignments: Record<PlayerId, RoleId>,
  rng = createRng(createSeed()),
): void {
  for (const player of players) {
    const roleId = assignments[player.id];
    if (!roleId) continue;
    applyRole(player, roleId);
  }
  assignExecutionerTargets(players, rng);
}

// Strict-vision flow: pull one role out of the remaining pool for a joining player.
export function drawAndAssignRole(state: GameState, player: Player, rng = createRng(createSeed())): RoleId | null {
  if (state.rolePool.length === 0) return null;
  const simplePool = player.wantsSimpleRole
    ? state.rolePool.filter(r => !ROLE_REGISTRY[r].difficult)
    : [];
  const pool = simplePool.length > 0 ? simplePool : state.rolePool;
  const roleId = pickRandom(rng, pool);
  if (!roleId) return null;
  const idx = state.rolePool.indexOf(roleId);
  if (idx >= 0) state.rolePool.splice(idx, 1);
  applyRole(player, roleId);
  return roleId;
}

// Executioner targets depend on the final roster, so they are chosen at game start.
export function finalizeRoleAssignments(players: Player[], rng = createRng(createSeed())): void {
  assignExecutionerTargets(players, rng);
}

export function startNight(state: GameState, now = Date.now()): void {
  state.phase = 'NIGHT';
  state.nightCount += 1;
  state.nightActions = [];
  state.mediumChanneledIds = [];
  state.timerEnd = now + state.timerConfig.nightMs;
  // Count how many players need to submit actions
  state.nightSubmittedCount = 0;
  state.nightTotalNeeded = state.players.filter(p => {
    if (!p.roleId) return false;
    if (p.roleId === 'VIGILANTE' && (state.nightCount <= 1 || p.vigilanteKilledTown)) return false;
    if (!p.alive) {
      if (p.roleId === 'JESTER' && p.jesterExecuted && (p.roleCharges['haunt'] ?? 0) > 0) return true;
      // Revived players can act
      const retribTarget = state.players.find(x => x.alive && x.roleId === 'RETRIBUTIONIST' && x.retributionistTarget === p.id);
      if (!retribTarget) return false;
    }
    if (p.roleId === 'WITCH') {
      // Mind Control needs the Witch to pick targets for the controlled role.
      return p.witchSpell === 'MIND_CONTROL';
    }
    const def = ROLE_REGISTRY[p.roleId];
    // Count only if they have at least one night ability with remaining charges
    return def.abilities.some(a => a.nightAbility && (a.charges === undefined || (p.roleCharges[a.id] ?? 0) > 0));
  }).length;
}

export function startDay(state: GameState, now = Date.now()): void {
  state.phase = 'DAY_DISCUSSION';
  state.dayCount += 1;
  state.timerEnd = now + state.timerConfig.discussionMs;
  state.votes = {};
  state.trialVotes = {};
  state.currentTrialTargetId = null;
  state.votingRemainingMsAtTrial = 0;
  state.mediumChanneledIds = [];
  for (const p of state.players) {
    if (p.roleId === 'WITCH') {
      p.witchSpell = null;
      p.witchSpellActorId = null;
      p.witchSpellDeadId = null;
      p.witchSpellTargetIds = [];
      p.witchSpellSetDay = 0;
    }
  }
}

export function startVoting(
  state: GameState,
  durationMs = state.timerConfig.votingMs,
  announceChanneled = true,
  now = Date.now(),
): void {
  state.phase = 'DAY_VOTING';
  state.timerEnd = now + durationMs;
  state.votes = {};
  state.votingRemainingMsAtTrial = 0;
  if (!announceChanneled) return;
  for (const playerId of state.mediumChanneledIds) {
    const player = state.players.find(p => p.id === playerId);
    if (!player || player.alive) continue;
    player.alerts = [...player.alerts, ALERTS.mediumChanneled];
    state.alertHistory.push({ day: state.dayCount, playerId, alerts: [ALERTS.mediumChanneled], globalAlerts: [] });
  }
}

export function startTrial(state: GameState, targetId: PlayerId, now = Date.now()): void {
  state.votingRemainingMsAtTrial = state.phase === 'DAY_VOTING' && state.timerEnd
    ? Math.max(0, state.timerEnd - now)
    : 0;
  state.phase = 'TRIAL_DEFENSE';
  state.currentTrialTargetId = targetId;
  state.trialVotes = {};
  state.timerEnd = now + state.timerConfig.trialDefenseMs;
  state.publicLog.push(`${state.players.find(p => p.id === targetId)?.name || 'Someone'} is on trial!`);
}

export function startTrialVote(state: GameState, now = Date.now()): void {
  state.phase = 'TRIAL_VOTE';
  state.trialVotes = {};
  state.timerEnd = now + state.timerConfig.trialVoteMs;
}

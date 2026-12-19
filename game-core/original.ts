import { ORIGINAL_ROLE_IDS, ROLE_META, toOriginalRoleId, toRuleRoleId } from "./config";
import { createRng, pickRandom } from "./random";
import { ALERTS, HYPNOTIZER_ALERTS, type RuleAlert } from "./rules/alerts";
import { getDeathDisplayRole } from "./rules/display";
import { resolveNight } from "./rules/resolver";
import { ROLE_REGISTRY, isMafiaRole } from "./rules/roles";
import {
  createGameState,
  createPlayer,
  drawAndAssignRole,
  finalizeRoleAssignments,
  startDay,
  startNight,
  startVoting,
} from "./rules/setup";
import { hasNightAbility } from "./rules/targeting";
import { checkWinConditions, computeWinnerIds } from "./rules/win";
import type { Ability } from "./rules/types";
import type { OriginalAbility, OriginalAbilityInput, PlayerId, RoomState, Winner } from "./types";

export function startOriginalGame(room: RoomState): void {
  const state = createGameState(room.code, room.hostId);
  const rng = createRng(room.seed);
  state.rolePool = ORIGINAL_ROLE_IDS.flatMap((id) =>
    Array.from({ length: room.config.roleCounts[id] ?? 0 }, () => toRuleRoleId(id)),
  );

  state.players = room.players.map((seat) => createPlayer(seat.id, seat.name, seat.wantsSimpleRole));
  for (const player of state.players) drawAndAssignRole(state, player, rng);

  finalizeRoleAssignments(state.players, rng);
  state.rolePool = [];
  room.seed = rng.state;
  room.original = state;
  syncOriginalPlayers(room);
}

function syncOriginalPlayers(room: RoomState) {
  for (const player of room.original?.players ?? []) {
    const seat = room.players.find((candidate) => candidate.id === player.id);
    if (!seat || !player.roleId) continue;
    seat.roleId = toOriginalRoleId(player.roleId);
    seat.faction = ROLE_META[seat.roleId].faction;
    seat.alive = player.alive;
    room.vigilanteShots[player.id] = player.roleCharges.shoot ?? 0;
    if (player.executionerTargetId) {
      room.executionerTargets[player.id] = player.executionerTargetId;
    }
  }
}

export function enterOriginalPhase(room: RoomState, now: number): void {
  const state = room.original;
  if (!state) return;
  if (room.phase === "night") startNight(state, now);
  if (room.phase === "dayDiscussion") startDay(state, now);
  if (room.phase === "voting" && state.phase === "DAY_DISCUSSION") startVoting(state, room.config.phaseDurations.voting, true, now);
}

function slot(ids: PlayerId[], min = 1, max = min): OriginalAbility["slots"][number] {
  return { ids, min, max };
}

export function originalAbilityOptions(room: RoomState, playerId: PlayerId): OriginalAbility[] {
  const state = room.original;
  const player = state?.players.find((candidate) => candidate.id === playerId);
  if (!state || !player?.roleId) return [];

  const living = state.players.filter((target) => target.alive);
  const others = living.filter((target) => target.id !== player.id).map((target) => target.id);
  const livingIds = living.map((target) => target.id);
  const dead = state.players.filter((target) => !target.alive && target.roleId);
  const channelable = dead.filter((target) => target.roleId && hasNightAbility(target.roleId)).map((target) => target.id);
  const options: OriginalAbility[] = [];

  if (room.phase === "dayDiscussion" || room.phase === "voting") {
    if (!player.alive) return [];
    if (player.roleId === "MEDIUM" && room.phase === "dayDiscussion") {
      options.push({ id: "channel", slots: [slot(dead.map((target) => target.id), 0, 2)] });
    }
    if (player.roleId === "RETRIBUTIONIST") {
      options.push({ id: "revive", slots: [slot(channelable, 0, 1)] });
    }
    if (player.roleId === "WITCH") {
      options.push(
        { id: "mindControl", slots: [slot(others)] },
        { id: "necromancy", slots: [slot(channelable), slot(livingIds, 1, 3)] },
        { id: "rejuvenation", slots: [] },
      );
    }
    return options.filter((option) => option.slots.every((group) => group.ids.length >= group.min));
  }

  if (room.phase !== "night") return [];
  const revived = state.players.some((actor) =>
    actor.alive && actor.roleId === "RETRIBUTIONIST" && actor.retributionistTarget === player.id,
  );
  const deadJester = !player.alive && player.roleId === "JESTER" && player.jesterExecuted;
  if (!player.alive && !revived && !deadJester) return [];
  if (player.roleId === "VIGILANTE" && (state.nightCount <= 1 || player.vigilanteKilledTown)) return [];
  if (deadJester && player.jesterHauntTarget) return [];

  function slotsFor(ability: Ability): OriginalAbility["slots"] {
    switch (ability.targetType) {
      case "YES_NO":
        return [];
      case "MAFIA_MEMBER_AND_TARGET":
        return [slot(living.filter((target) => target.roleId && isMafiaRole(target.roleId)).map((target) => target.id)), slot(livingIds)];
      case "TWO_PLAYERS":
        return [slot(livingIds, 2)];
      case "TWO_PLAYERS_EXCLUDING_SELF":
        return [slot(others, 2)];
      case "ALERT_CHOICE":
        return [slot(others, 1, 2)];
      default:
        return [slot(others)];
    }
  }

  for (const ability of ROLE_REGISTRY[player.roleId].abilities) {
    if (!ability.nightAbility || (ability.charges !== undefined && (player.roleCharges[ability.id] ?? 0) <= 0)) continue;
    if (ability.id === "cast") {
      if (player.witchSpell !== "MIND_CONTROL") continue;
      const controlled = state.players.find((target) => target.id === player.witchSpellActorId);
      const power = controlled?.roleId && ROLE_REGISTRY[controlled.roleId].abilities.find((candidate) => candidate.nightAbility);
      if (power) {
        const groups = slotsFor(power);
        options.push({ id: "cast", slots: groups.length ? groups : [] });
      }
      continue;
    }
    let slots = slotsFor(ability);
    if (ability.id === "haunt") {
      if (!deadJester) continue;
      slots = [slot(others.filter((id) => player.jesterGuiltyVoterIds.includes(id)))];
    } else if (ability.id === "distract" && player.roleId === "ESCORT") {
      slots = [slot(others.filter((id) => id !== player.escortLastTarget))];
    } else if (ability.id === "trap") {
      slots = [slot(livingIds.filter((id) => id !== state.trapState?.targetId))];
    }
    options.push({
      id: ability.id,
      slots,
      ...(ability.id === "hypnotize" ? { alertKeys: [...new Set(HYPNOTIZER_ALERTS.map((alert) => alert.key))] } : {}),
    });
  }
  return options.filter((option) => option.slots.every((group) => group.ids.length >= group.min));
}

export function originalAbilitySelection(room: RoomState, playerId: PlayerId): OriginalAbilityInput | undefined {
  const state = room.original;
  const actor = state?.players.find((player) => player.id === playerId);
  if (!state || !actor) return;
  if (room.phase === "night") {
    const action = state.nightActions.find((entry) => entry.actorId === playerId);
    if (!action) return;
    return {
      abilityId: action.abilityId,
      groups: action.abilityId === "order" || (action.abilityId === "cast" && action.mafiaMemberId)
        ? [[action.mafiaMemberId!], action.targets]
        : action.abilityId === "alert" || (action.abilityId === "cast" && action.targets.length === 0)
          ? []
          : [action.targets],
      ...(action.alertKey ? { alertKey: action.alertKey } : {}),
    };
  }
  if (actor.roleId === "MEDIUM") return { abilityId: "channel", groups: [state.mediumChanneledIds] };
  if (actor.roleId === "RETRIBUTIONIST") {
    return { abilityId: "revive", groups: [actor.retributionistTarget ? [actor.retributionistTarget] : []] };
  }
  if (actor.witchSpell === "MIND_CONTROL" && actor.witchSpellActorId) {
    return { abilityId: "mindControl", groups: [[actor.witchSpellActorId]] };
  }
  if (actor.witchSpell === "NECROMANCY" && actor.witchSpellDeadId) {
    return { abilityId: "necromancy", groups: [[actor.witchSpellDeadId], actor.witchSpellTargetIds] };
  }
  if (actor.witchSpell === "REJUVENATION") return { abilityId: "rejuvenation", groups: [] };
}

export function submitOriginalAbility(room: RoomState, playerId: PlayerId, input: OriginalAbilityInput): boolean {
  const state = room.original;
  const player = state?.players.find((actor) => actor.id === playerId);
  const option = originalAbilityOptions(room, playerId).find((candidate) => candidate.id === input.abilityId);
  if (!state || !player || !option || option.slots.length !== input.groups.length) return false;
  if (input.alertKey && !option.alertKeys?.includes(input.alertKey)) return false;
  if (!option.slots.every((group, index) => {
    const ids = input.groups[index];
    return ids.length >= group.min && ids.length <= group.max
      && new Set(ids).size === ids.length && ids.every((id) => group.ids.includes(id));
  })) return false;

  const [first = [], second = []] = input.groups;
  switch (input.abilityId) {
    case "channel":
      state.mediumChanneledIds = first;
      return true;
    case "revive":
      player.retributionistTarget = first[0] ?? null;
      return true;
    case "mindControl":
    case "necromancy":
    case "rejuvenation":
      player.witchSpell = input.abilityId === "mindControl" ? "MIND_CONTROL"
        : input.abilityId === "necromancy" ? "NECROMANCY" : "REJUVENATION";
      player.witchSpellActorId = input.abilityId === "mindControl" ? first[0] : null;
      player.witchSpellDeadId = input.abilityId === "necromancy" ? first[0] : null;
      player.witchSpellTargetIds = second;
      player.witchSpellSetDay = state.dayCount;
      return true;
  }

  const order = input.abilityId === "order" || (input.abilityId === "cast" && input.groups.length === 2);
  if (input.abilityId === "haunt") {
    player.jesterHauntTarget = first[0];
    player.roleCharges.haunt -= 1;
  }
  if (input.abilityId === "order") {
    player.godfatherOrderedMemberId = first[0];
    const member = state.players.find((candidate) => candidate.id === first[0]);
    if (member) player.alerts.push(ALERTS.godfatherChosen(member.name));
  }
  const action = {
    actorId: playerId,
    abilityId: input.abilityId,
    targets: order ? second : first,
    locked: true,
    ...(input.alertKey ? { alertKey: input.alertKey } : {}),
    ...(order ? { mafiaMemberId: first[0] } : {}),
  };
  state.nightActions = [...state.nightActions.filter((entry) => entry.actorId !== playerId), action];
  if (!room.readyIds.includes(playerId)) room.readyIds.push(playerId);
  return true;
}

export function clearOriginalAbility(room: RoomState, playerId: PlayerId): void {
  const state = room.original;
  if (!state || room.phase !== "night") return;
  const action = state.nightActions.find((entry) => entry.actorId === playerId);
  if (action?.abilityId === "haunt") {
    const player = state.players.find((entry) => entry.id === playerId);
    if (player) {
      player.jesterHauntTarget = null;
      player.roleCharges.haunt += 1;
    }
  }
  state.nightActions = state.nightActions.filter((entry) => entry.actorId !== playerId);
}

export function originalNightReady(room: RoomState): boolean {
  const players = room.original?.players ?? [];
  const ready = new Set(room.readyIds);
  return players.every((player) => ready.has(player.id) || originalAbilityOptions(room, player.id).length === 0);
}

export function resolveOriginalNight(room: RoomState) {
  const state = room.original!;
  const rng = createRng(room.seed);
  const result = resolveNight(state, rng);
  room.seed = rng.state;
  state.players = result.players;
  state.daysWithNoDeaths = result.deaths.length ? 0 : state.daysWithNoDeaths + 1;
  state.lastDeaths = result.deaths;
  state.graveyard.push(...result.deaths);
  syncOriginalPlayers(room);
  return result;
}

export function recordOriginalExecution(room: RoomState, accusedId: PlayerId, guiltyIds: PlayerId[]): void {
  const state = room.original!;
  const accused = state.players.find((candidate) => candidate.id === accusedId);
  if (!accused?.roleId) return;

  accused.alive = false;
  state.daysWithNoDeaths = 0;
  state.graveyard.push({
    playerId: accused.id, roleId: accused.roleId,
    displayRoleId: getDeathDisplayRole(accused), cause: "Executed",
  });
  for (const player of state.players) {
    if (player.roleId === "EXECUTIONER" && player.executionerTargetId === accusedId) {
      player.executionerTargetExecuted = true;
    }
  }
  if (accused.roleId === "JESTER" || accused.isJesterNow) {
    accused.jesterExecuted = true;
    accused.jesterGuiltyVoterIds = guiltyIds;
    accused.roleCharges.haunt = 1;
  }
  if (accused.roleId === "GODFATHER") {
    const rng = createRng(room.seed);
    const candidates = state.players.filter((player) => player.alive && player.roleId && isMafiaRole(player.roleId));
    const successor = pickRandom(rng, candidates);
    if (successor) {
      drawAndAssignRole({ ...state, rolePool: ["GODFATHER"] }, successor, rng);
      successor.alerts.push({ key: "godfatherPromoted" });
    }
    accused.godfatherIsCurrent = false;
    room.seed = rng.state;
  }
  syncOriginalPlayers(room);
}

export function originalWinner(room: RoomState): Winner | null {
  const state = room.original!;
  const result = checkWinConditions(state);
  if (!result.gameOver) return null;
  const playerIds = computeWinnerIds(state, result.winnerFaction);
  if (result.winnerFaction === "MAFIA") return { faction: "mafia", playerIds };
  if (result.winnerFaction === "TOWN") return { faction: "town", playerIds };
  return { faction: "draw", playerIds };
}

export function originalAlertParams(alert: RuleAlert): Record<string, string> | undefined {
  if (!alert.params) return;
  return Object.fromEntries(Object.entries(alert.params).map(([key, value]) => [
    key, key.endsWith("RoleId") || key === "roleId" ? value.toLowerCase() : value,
  ]));
}

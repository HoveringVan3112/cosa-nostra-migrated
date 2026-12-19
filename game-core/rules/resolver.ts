import { GameState, Player, PlayerId, RoleId, DeathEvent } from './types';
import { ROLE_REGISTRY, isTownRole, isMafiaRole } from './roles';
import { getApparentRoleId, getDeathDisplayRole } from './display';
import { ALERTS, HYPNOTIZER_ALERTS, ruleAlert, spyCopy, type RuleAlert } from './alerts';
import { createRng, createSeed, nextRandom, shuffle, type Rng } from '../random';
import {
  isAttackImmune, isRoleblockImmune, consumeAttackImmunity,
} from './immunity';

function findPlayer(players: Player[], id: PlayerId): Player | undefined { return players.find(p => p.id === id); }
function hasNightAbility(roleId: RoleId): boolean { return ROLE_REGISTRY[roleId].abilities.some(a => a.nightAbility); }

export interface ResolveNightResult {
  players: Player[];
  deaths: DeathEvent[];
  alerts: Map<PlayerId, RuleAlert[]>;
  witchControlledRole: RoleId | null;
  spyMafiaVisits: string[];
  lookoutResults: { [playerId: string]: string[] };
  sheriffResults: { [playerId: string]: string };
  peResults: { [playerId: string]: string[] };
  stalkResults: { [playerId: string]: string };
  spyCopiedAlerts: { [playerId: string]: RuleAlert[] };
}

export function resolveNight(state: GameState, rng: Rng = createRng(createSeed())): ResolveNightResult {
  const players = structuredClone(state.players);
  const deaths: DeathEvent[] = [];
  const alerts = new Map<PlayerId, RuleAlert[]>();
  const nightActions = state.nightActions.map(a => ({ ...a, targets: [...a.targets] }));
  const witchRoleResult = new Map<PlayerId, RoleId>();
  const mafiaVisitIds: PlayerId[] = [];
  const retribRevivedIds = new Set<PlayerId>();
  const necroRevivedIds = new Set<PlayerId>();
  const suppressedActorIds = new Set<PlayerId>();
  const protectedIds = new Set<PlayerId>();
  const bonusImmuneIds = new Set<PlayerId>();
  const doctorByTarget = new Map<PlayerId, PlayerId[]>();
  const jailedBy = new Map<PlayerId, PlayerId>();
  const bodyguardPairs: { guardId: PlayerId; targetIds: PlayerId[] }[] = [];
  const bodyguardBlocks = new Map<string, PlayerId>();
  const bodyguardSelfImmune = new Set<PlayerId>();
  const attackEvents: { attackerId: PlayerId; targetId: PlayerId }[] = [];
  const killedIds = new Set<PlayerId>();
  const lookoutResults: { [playerId: string]: string[] } = {};
  const sheriffResults: { [playerId: string]: string } = {};
  const peResults: { [playerId: string]: string[] } = {};
  const stalkResults: { [playerId: string]: string } = {};
  const spyCopiedAlerts: { [playerId: string]: RuleAlert[] } = {};
  let witchControlledRole: RoleId | null = null;

  function rand<T>(values: readonly T[]): T {
    return values[Math.floor(nextRandom(rng) * values.length)];
  }

  function addAlert(pid: PlayerId, alert: RuleAlert) {
    const playerAlerts = alerts.get(pid) ?? [];
    const key = JSON.stringify(alert);
    if (!playerAlerts.some(entry => JSON.stringify(entry) === key)) playerAlerts.push(alert);
    alerts.set(pid, playerAlerts);
  }

  function addVisit(actorId: PlayerId, targetId: PlayerId) {
    const actor = findPlayer(players, actorId);
    const target = findPlayer(players, targetId);
    if (!actor || !target) return;
    actor.visitedTarget = targetId;
    if (!target.visitedBy.includes(actorId)) target.visitedBy.push(actorId);
  }

  function isActive(actor: Player | undefined): boolean {
    if (!actor || !actor.roleId) return false;
    if (actor.alive) return true;
    if (retribRevivedIds.has(actor.id) || necroRevivedIds.has(actor.id)) return true;
    return actor.roleId === 'JESTER' && actor.jesterExecuted;
  }

  function isAttackAction(action: { actorId: PlayerId; abilityId: string; targets: PlayerId[]; mafiaMemberId?: PlayerId }, attackerId: PlayerId, targetId: PlayerId): boolean {
    if (action.actorId === attackerId && action.targets.includes(targetId) && ['shoot', 'poison', 'haunt'].includes(action.abilityId)) return true;
    if (action.abilityId === 'order' && action.mafiaMemberId === attackerId && action.targets[0] === targetId) return true;
    return false;
  }

  // =========================================================
  // STEP 1: WITCH SPELLS
  // =========================================================
  for (const witch of players.filter(p => p.roleId === 'WITCH' && p.alive)) {
    if (!witch.witchSpell) continue;
    const castAction = nightActions.find(a => a.actorId === witch.id && a.abilityId === 'cast');

    if (witch.witchSpell === 'MIND_CONTROL') {
      const actor = findPlayer(players, witch.witchSpellActorId || '');
      if (!actor || !actor.alive || !actor.roleId) continue;
      const ability = ROLE_REGISTRY[actor.roleId].abilities.find(a => a.nightAbility);
      if (!ability) continue;
      witchControlledRole = actor.roleId;
      witchRoleResult.set(witch.id, actor.roleId);
      addAlert(witch.id, ruleAlert('witchControlledRole', { roleId: actor.roleId }));
      addAlert(actor.id, ALERTS.witchMindControlled);
      const targets = castAction?.targets ?? [];
      if (!castAction) continue;
      const idx = nightActions.findIndex(a => a.actorId === actor.id);
      const controlled = {
        actorId: actor.id, abilityId: ability.id, targets: [...targets], locked: true,
        ...(castAction.mafiaMemberId ? { mafiaMemberId: castAction.mafiaMemberId } : {}),
      };
      if (idx >= 0) nightActions[idx] = controlled;
      else nightActions.push(controlled);
    } else if (witch.witchSpell === 'NECROMANCY') {
      const dead = findPlayer(players, witch.witchSpellDeadId || '');
      if (!dead || dead.alive || !dead.roleId || !hasNightAbility(dead.roleId)) continue;
      dead.alive = true;
      necroRevivedIds.add(dead.id);
      const ability = ROLE_REGISTRY[dead.roleId].abilities.find(a => a.nightAbility);
      if (!ability) continue;
      const validTargets = witch.witchSpellTargetIds.filter(id => {
        const t = findPlayer(players, id);
        return !!t && t.alive && t.id !== dead.id;
      });
      const living = players.filter(p => p.alive && p.id !== dead.id);
      const targetId = validTargets.length > 0 ? rand(validTargets) : (living.length > 0 ? rand(living).id : null);
      if (!targetId) continue;
      nightActions.push({ actorId: dead.id, abilityId: ability.id, targets: [targetId], locked: true });
    } else if (witch.witchSpell === 'REJUVENATION') {
      witch.witchRejuvenationCasts += 1;
      if (witch.witchRejuvenationCasts % 2 === 0) {
        witch.witchExtraImmunities += 1;
        addAlert(witch.id, ruleAlert('witchRejuvenation'));
      }
    }
  }

  function resolveRoleblock(action: GameState['nightActions'][number]) {
    const actor = findPlayer(players, action.actorId);
    if (!isActive(actor) || !actor || !actor.roleId) return;
    if (actor.roleblocked || actor.jailorImprisoned) return;
    if (actor.roleId !== 'ESCORT' && actor.roleId !== 'CONSORT') return;
    if (action.targets.length === 0) return;
    const targetId = action.targets[0];
    const target = findPlayer(players, targetId);
    if (!target || !target.alive || targetId === actor.id) return;
    if (actor.roleId === 'ESCORT' && actor.escortLastTarget === targetId) return;

    addVisit(actor.id, targetId);
    if (isMafiaRole(actor.roleId)) mafiaVisitIds.push(targetId);
    if (actor.roleId === 'ESCORT') actor.escortLastTarget = targetId;

    if (isRoleblockImmune(state, targetId, players, nightActions)) {
      addAlert(targetId, ALERTS.roleblockImmune);
      addAlert(actor.id, actor.roleId === 'ESCORT' ? ALERTS.escortImmune : ALERTS.consortImmune);
      return;
    }

    target.roleblocked = true;
    target.roleblockedBy = actor.id;
    addAlert(targetId, ALERTS.roleblocked);
    addAlert(actor.id, ALERTS.escortSuccess);
  }

  // Resolve ordinary roleblocks before checking if a channel is interrupted.
  for (const action of nightActions) resolveRoleblock(action);

  // =========================================================
  // STEP 2.5: DISGUISER / FRAMER
  // =========================================================
  for (const action of nightActions) {
    const actor = findPlayer(players, action.actorId);
    if (!isActive(actor) || !actor || !actor.roleId) continue;
    if (actor.roleblocked || actor.jailorImprisoned || suppressedActorIds.has(actor.id)) continue;
    if (action.targets.length === 0) continue;
    const target = findPlayer(players, action.targets[0]);
    if (!target || !target.alive) continue;

    if (actor.roleId === 'DISGUISER' && action.abilityId === 'disguise') {
      addVisit(actor.id, target.id);
      mafiaVisitIds.push(target.id);
      actor.disguisedRoleId = target.roleId;
      addAlert(actor.id, ALERTS.disguiserNewDisguise);
    }

    if (actor.roleId === 'FRAMER' && action.abilityId === 'frame') {
      addVisit(actor.id, target.id);
      mafiaVisitIds.push(target.id);
      if (target.roleId && isTownRole(target.roleId)) {
        target.framed = true;
        target.framedFaction = 'MAFIA';
      } else if (target.roleId && isMafiaRole(target.roleId)) {
        target.framed = true;
        target.framedFaction = 'TOWN';
      } else {
        addAlert(actor.id, ALERTS.framerImmune);
      }
    }
  }

  // =========================================================
  // STEP 3: JAILOR
  // =========================================================
  const jailorAction = nightActions.find(a => {
    const actor = findPlayer(players, a.actorId);
    return isActive(actor) && actor?.roleId === 'JAILOR' && !actor.roleblocked && !actor.jailorImprisoned && a.targets.length > 0;
  });
  if (jailorAction) {
    const jailedId = jailorAction.targets[0];
    const jailed = findPlayer(players, jailedId);
    if (jailed && jailed.alive && jailedId !== jailorAction.actorId) {
      jailed.jailorImprisoned = true;
      jailed.roleblocked = true;
      jailed.roleblockedBy = jailorAction.actorId;
      jailedBy.set(jailedId, jailorAction.actorId);
      addAlert(jailedId, ALERTS.jailorJailed);
      addAlert(jailorAction.actorId, ruleAlert('jailedPlayer', { player: jailed.name }));
      addVisit(jailorAction.actorId, jailedId);
    }
  }

  // =========================================================
  // STEP 4: TRANSPORTER
  // =========================================================
  const transporterAction = nightActions.find(a => {
    const actor = findPlayer(players, a.actorId);
    return isActive(actor) && actor?.roleId === 'TRANSPORTER' && !actor.roleblocked && !actor.jailorImprisoned && a.targets.length >= 2;
  });
  if (transporterAction) {
    const transporter = findPlayer(players, transporterAction.actorId);
    if (transporter) {
      const [swapA, swapB] = transporterAction.targets;
      for (const action of nightActions) {
        if (action.actorId === transporter.id) continue;
        action.targets = action.targets.map(t => t === swapA ? swapB : t === swapB ? swapA : t);
      }
      const pA = findPlayer(players, swapA);
      const pB = findPlayer(players, swapB);
      if (pA && pB) {
        const tempVisitors = pA.visitedBy;
        pA.visitedBy = pB.visitedBy;
        pB.visitedBy = tempVisitors;
      }
      addAlert(transporter.id, ruleAlert('transported', { firstPlayer: pA?.name ?? '', secondPlayer: pB?.name ?? '' }));
      addVisit(transporter.id, swapA);
    }
  }

  // =========================================================
  // STEP 5: RETRIBUTIONIST CHANNEL
  // =========================================================
  for (const retrib of players.filter(p => p.roleId === 'RETRIBUTIONIST' && p.alive)) {
    const target = findPlayer(players, retrib.retributionistTarget || '');
    if (!target || target.alive || !target.roleId || !hasNightAbility(target.roleId)) continue;
    if (retrib.roleblocked || retrib.jailorImprisoned) {
      addAlert(retrib.id, ALERTS.retributionistInterrupted);
      addAlert(target.id, ALERTS.retributionistTargetInterrupted);
      suppressedActorIds.add(target.id);
      continue;
    }
    retribRevivedIds.add(target.id);
    addAlert(target.id, ALERTS.retributionistChannel);
  }
  for (const action of nightActions) {
    if (retribRevivedIds.has(action.actorId) && !suppressedActorIds.has(action.actorId)) {
      resolveRoleblock(action);
    }
  }

  // =========================================================
  // STEP 6: PROTECTION / BODYGUARD / VETERAN
  // =========================================================
  for (const action of nightActions) {
    const actor = findPlayer(players, action.actorId);
    if (!isActive(actor) || !actor || !actor.roleId) continue;
    if (actor.roleblocked || actor.jailorImprisoned || suppressedActorIds.has(actor.id)) continue;

    if (actor.roleId === 'DOCTOR' && action.abilityId === 'heal' && action.targets.length > 0) {
      const targetId = action.targets[0];
      const target = findPlayer(players, targetId);
      if (!target || !target.alive || targetId === actor.id) continue;
      protectedIds.add(targetId);
      target.poisoned = false;
      target.poisonedNight = null;
      if (!doctorByTarget.has(targetId)) doctorByTarget.set(targetId, []);
      doctorByTarget.get(targetId)!.push(actor.id);
      addVisit(actor.id, targetId);
    }

    if (actor.roleId === 'BODYGUARD' && action.abilityId === 'protect' && action.targets.length === 2) {
      const [a, b] = action.targets;
      const targetA = findPlayer(players, a);
      const targetB = findPlayer(players, b);
      if (!targetA || !targetB || !targetA.alive || !targetB.alive || a === b) continue;
      bodyguardPairs.push({ guardId: actor.id, targetIds: [a, b] });
      addVisit(actor.id, a);
      addVisit(actor.id, b);
      if (a === actor.id || b === actor.id) bodyguardSelfImmune.add(actor.id);
    }

    if (actor.roleId === 'VETERAN' && action.abilityId === 'alert' && action.targets[0] === actor.id && (actor.roleCharges['alert'] ?? 0) > 0) {
      actor.veteranOnAlert = true;
      actor.roleCharges['alert'] = (actor.roleCharges['alert'] ?? 0) - 1;
      addAlert(actor.id, ruleAlert('veteranAlert'));
    }
  }

  for (const bg of bodyguardPairs) {
    const [a, b] = bg.targetIds;
    for (const action of nightActions) {
      if (isAttackAction(action, a, b)) {
        bodyguardBlocks.set(`${a}->${b}`, bg.guardId);
        bonusImmuneIds.add(b);
      }
      if (isAttackAction(action, b, a)) {
        bodyguardBlocks.set(`${b}->${a}`, bg.guardId);
        bonusImmuneIds.add(a);
      }
    }
  }
  for (const id of bodyguardSelfImmune) bonusImmuneIds.add(id);

  const previousTrap = state.trapState;
  const trapTarget = previousTrap && previousTrap.placedNight < state.nightCount
    ? findPlayer(players, previousTrap.targetId)
    : undefined;
  const trappedPlayer = trapTarget?.alive ? trapTarget : undefined;
  if (previousTrap && previousTrap.placedNight < state.nightCount && !trappedPlayer) {
    state.trapState = null;
  }

  // =========================================================
  // STEP 8: ATTACKS
  // =========================================================
  function recordAttack(attackerId: PlayerId, targetId: PlayerId) {
    if (!attackEvents.some(e => e.attackerId === attackerId && e.targetId === targetId)) {
      attackEvents.push({ attackerId, targetId });
    }
  }

  function tryAttack(
    attackerId: PlayerId,
    targetId: PlayerId,
    cause: string,
    opts: { unstoppable?: boolean; mafia?: boolean; ignoreBodyguard?: boolean } = {},
  ): 'killed' | 'saved' | 'immune' | 'jailed' | 'blocked' | 'dead' {
    const target = findPlayer(players, targetId);
    if (!target || !target.alive) return 'dead';

    const blockKey = `${attackerId}->${targetId}`;
    if (!opts.unstoppable && !opts.ignoreBodyguard && bodyguardBlocks.has(blockKey)) {
      const guardId = bodyguardBlocks.get(blockKey)!;
      bonusImmuneIds.add(targetId);
      const guard = findPlayer(players, guardId);
      if (guard && guard.alive) {
        const result = tryAttack(guardId, attackerId, 'Killed by Bodyguard', { ignoreBodyguard: true });
        if (result === 'killed') {
          addAlert(guardId, ALERTS.bodyguardSuccess);
          addAlert(attackerId, ALERTS.bodyguardVictim);
        } else {
          addAlert(guardId, ALERTS.bodyguardFail);
          addAlert(attackerId, ALERTS.attacked);
        }
      }
      return 'blocked';
    }

    const jailorId = jailedBy.get(targetId);
    if (!opts.unstoppable && jailorId) {
      addAlert(jailorId, ALERTS.jailorPrisonerAttacked);
      return 'jailed';
    }

    if (!opts.unstoppable && protectedIds.has(targetId)) {
      if (!opts.mafia) addAlert(targetId, ALERTS.attacked);
      for (const doctorId of doctorByTarget.get(targetId) ?? []) addAlert(doctorId, ALERTS.doctorSaved);
      recordAttack(attackerId, targetId);
      return 'saved';
    }

    if (!opts.unstoppable && bonusImmuneIds.has(targetId)) {
      if (!opts.mafia) addAlert(targetId, ALERTS.attacked);
      recordAttack(attackerId, targetId);
      return 'immune';
    }

    if (!opts.unstoppable && isAttackImmune(state, target, targetId, players, nightActions)) {
      consumeAttackImmunity(target);
      if (!opts.mafia) addAlert(targetId, ALERTS.attacked);
      recordAttack(attackerId, targetId);
      return 'immune';
    }

    target.alive = false;
    killedIds.add(targetId);
    if (!necroRevivedIds.has(targetId)) {
      deaths.push({ playerId: targetId, roleId: target.roleId!, displayRoleId: getDeathDisplayRole(target), cause });
    }
    recordAttack(attackerId, targetId);
    return 'killed';
  }

  // Godfather / mafia kill
  const gfAction = nightActions.find(a => {
    const actor = findPlayer(players, a.actorId);
    return isActive(actor) && (actor?.roleId === 'GODFATHER' || actor?.godfatherIsCurrent) && a.abilityId === 'order' && a.targets.length > 0;
  });
  if (gfAction) {
    const gf = findPlayer(players, gfAction.actorId);
    const targetId = gfAction.targets[0];
    const memberId = gfAction.mafiaMemberId || gf?.id || '';
    const member = findPlayer(players, memberId);
    const target = findPlayer(players, targetId);
    if (gf && member && target && gf.alive && member.alive) {
      const memberBlocked = member.roleblocked || member.jailorImprisoned;
      if (!memberBlocked) {
        addVisit(member.id, targetId);
        mafiaVisitIds.push(targetId);
        const result = tryAttack(member.id, targetId, 'Killed by the Mafia', { mafia: true });
        if (result === 'killed') {
          addAlert(gf.id, ALERTS.godfatherSuccess);
          if (member.id !== gf.id) addAlert(member.id, ALERTS.godfatherSuccess);
          addAlert(targetId, ALERTS.godfatherVictim);
        } else {
          addAlert(gf.id, ALERTS.godfatherFail);
          if (member.id !== gf.id) addAlert(member.id, ALERTS.godfatherFail);
          addAlert(targetId, ALERTS.godfatherVictim);
        }
      } else {
        addAlert(gf.id, ALERTS.godfatherFail);
      }
    }
  }

  // Resolve existing guilt before shots can create new guilt for the next night.
  for (const actor of players) {
    if (!actor.alive || actor.roleId !== 'VIGILANTE' || !actor.vigilanteKilledTown) continue;
    if (actor.roleblocked || actor.jailorImprisoned || state.nightCount <= 1) continue;
    if ((actor.roleCharges.shoot ?? 0) <= 0) continue;
    actor.roleCharges.shoot -= 1;
    actor.alive = false;
    killedIds.add(actor.id);
    if (!necroRevivedIds.has(actor.id)) {
      deaths.push({ playerId: actor.id, roleId: actor.roleId, displayRoleId: getDeathDisplayRole(actor), cause: 'Suicide (guilt)' });
    }
    addAlert(actor.id, ruleAlert('vigilanteSuicide'));
  }

  // Vigilante
  for (const action of nightActions) {
    const actor = findPlayer(players, action.actorId);
    if (!isActive(actor) || !actor || actor.roleId !== 'VIGILANTE') continue;
    if (actor.roleblocked || actor.jailorImprisoned || suppressedActorIds.has(actor.id)) continue;
    if (state.nightCount <= 1 || actor.vigilanteKilledTown) continue;
    if ((actor.roleCharges['shoot'] ?? 0) <= 0) continue;
    actor.roleCharges['shoot'] = (actor.roleCharges['shoot'] ?? 0) - 1;

    const targetId = action.targets[0];
    if (!targetId) continue;
    const target = findPlayer(players, targetId);
    if (!target || !target.alive) continue;
    addVisit(actor.id, targetId);
    const result = tryAttack(actor.id, targetId, 'Shot by a Vigilante');
    if (result === 'killed') {
      addAlert(actor.id, ALERTS.vigilanteSuccess);
      addAlert(targetId, ALERTS.vigilanteVictim);
      const apparentRoleId = getApparentRoleId(target);
      if (apparentRoleId && isTownRole(apparentRoleId)) {
        actor.vigilanteKilledTown = true;
        addAlert(actor.id, ruleAlert('vigilanteGuilt'));
      }
    } else {
      addAlert(actor.id, ALERTS.vigilanteFail);
      if (result === 'immune' || result === 'saved') addAlert(targetId, ALERTS.attacked);
    }
  }

  // Veteran counterattacks
  for (const veteran of players.filter(p => p.roleId === 'VETERAN' && p.alive && p.veteranOnAlert)) {
    const visitors = [...veteran.visitedBy].filter(id => id !== veteran.id);
    for (const visitorId of visitors) {
      const result = tryAttack(veteran.id, visitorId, 'Shot by a Veteran');
      if (result === 'killed') {
        addAlert(veteran.id, ALERTS.veteranSuccess);
        addAlert(visitorId, ALERTS.veteranVictim);
      } else if (result === 'immune' || result === 'saved') {
        addAlert(veteran.id, ALERTS.veteranFail);
        addAlert(visitorId, ALERTS.attacked);
      }
    }
  }

  // Poison application
  for (const action of nightActions) {
    const actor = findPlayer(players, action.actorId);
    if (!isActive(actor) || !actor || actor.roleId !== 'POISONER') continue;
    if (actor.roleblocked || actor.jailorImprisoned || suppressedActorIds.has(actor.id)) continue;
    const targetId = action.targets[0];
    const target = findPlayer(players, targetId);
    if (!target || !target.alive) continue;
    addVisit(actor.id, targetId);
    mafiaVisitIds.push(targetId);
    const blockKey = `${actor.id}->${targetId}`;
    if (jailedBy.has(targetId) || bodyguardBlocks.has(blockKey)) {
      if (bodyguardBlocks.has(blockKey)) {
        const guardId = bodyguardBlocks.get(blockKey)!;
        bonusImmuneIds.add(targetId);
        const guard = findPlayer(players, guardId);
        if (guard && guard.alive) {
          const result = tryAttack(guardId, actor.id, 'Killed by Bodyguard', { ignoreBodyguard: true });
          if (result === 'killed') {
            addAlert(guardId, ALERTS.bodyguardSuccess);
            addAlert(actor.id, ALERTS.bodyguardVictim);
          } else {
            addAlert(guardId, ALERTS.bodyguardFail);
          }
        }
      }
      addAlert(actor.id, ALERTS.poisonerFail);
      continue;
    }
    if (target.poisoned || protectedIds.has(targetId) || bonusImmuneIds.has(targetId)
      || isAttackImmune(state, target, targetId, players, nightActions)) {
      addAlert(actor.id, ALERTS.poisonerFail);
      continue;
    }
    target.poisoned = true;
    target.poisonedNight = state.nightCount;
    addAlert(actor.id, ALERTS.poisonerSuccess);
    addAlert(targetId, ALERTS.poisonVictim);
  }

  // Delayed poison death
  for (const p of players) {
    if (!p.poisoned || !p.alive || p.poisonedNight === null || p.poisonedNight >= state.nightCount) continue;
    const result = tryAttack('', p.id, 'Poisoned');
    p.poisoned = false;
    p.poisonedNight = null;
    if (result === 'saved' || result === 'immune') addAlert(p.id, ruleAlert('poisonCured'));
  }

  // Jester haunt
  for (const action of nightActions) {
    const actor = findPlayer(players, action.actorId);
    if (!actor || actor.roleId !== 'JESTER' || actor.alive || !actor.jesterExecuted) continue;
    const targetId = action.targets[0] || actor.jesterHauntTarget;
    if (!targetId || !actor.jesterGuiltyVoterIds.includes(targetId)) {
      actor.jesterHauntTarget = null;
      continue;
    }
    const result = tryAttack(actor.id, targetId, 'Haunted by Jester', { unstoppable: true });
    if (result === 'killed') addAlert(targetId, ALERTS.jesterHauntVictim);
    actor.jesterHauntTarget = null;
  }

  // Keep the old trap until all visits resolve. The new placement starts next night.
  const trapperAction = nightActions.find(a => {
    const actor = findPlayer(players, a.actorId);
    return isActive(actor) && actor?.roleId === 'TRAPPER' && !actor.roleblocked && !actor.jailorImprisoned && a.targets.length > 0;
  });
  if (trapperAction) {
    const targetId = trapperAction.targets[0];
    const target = findPlayer(players, targetId);
    if (target && target.alive) {
      addVisit(trapperAction.actorId, targetId);
      mafiaVisitIds.push(targetId);
      state.trapState = { ownerId: trapperAction.actorId, targetId, active: false, placedNight: state.nightCount };
    }
  }

  function applyDeathConsequences(resolvedDeaths: DeathEvent[]) {
    // Executioner becomes a Jester when the target dies by any non-execution means.
    for (const p of players) {
      if (!p.alive || p.roleId !== 'EXECUTIONER' || !p.executionerTargetId || p.executionerTargetExecuted) continue;
      const target = findPlayer(players, p.executionerTargetId);
      if (target && !target.alive) {
        p.roleId = 'JESTER';
        p.isJesterNow = true;
        p.roleCharges['haunt'] = 1;
        addAlert(p.id, ALERTS.executionerTargetDied);
      }
    }

    // Godfather succession
    for (const d of resolvedDeaths) {
      if (d.roleId !== 'GODFATHER') continue;
      const oldGf = findPlayer(players, d.playerId);
      if (oldGf) oldGf.godfatherIsCurrent = false;
      const candidates = players.filter(p => p.alive && p.roleId && isMafiaRole(p.roleId) && p.roleId !== 'GODFATHER' && !p.godfatherIsCurrent);
      if (candidates.length > 0) {
        const chosen = rand(candidates);
        chosen.roleId = 'GODFATHER';
        chosen.godfatherIsCurrent = true;
        chosen.roleCharges = {};
        addAlert(chosen.id, ruleAlert('godfatherPromoted'));
      }
    }
  }

  applyDeathConsequences(deaths);

  // =========================================================
  // STEP 9: PRE-INVESTIGATION ALERTS
  // =========================================================
  const hypnoAction = nightActions.find(a => {
    const actor = findPlayer(players, a.actorId);
    return isActive(actor) && actor?.roleId === 'HYPNOTIZER' && !actor.roleblocked && !actor.jailorImprisoned && a.targets.length > 0;
  });
  if (hypnoAction) {
    const hypno = findPlayer(players, hypnoAction.actorId);
    const hypnotizedAlert = HYPNOTIZER_ALERTS.find(alert => alert.key === hypnoAction.alertKey)
      ?? rand(HYPNOTIZER_ALERTS);
    for (const tid of hypnoAction.targets.slice(0, 2)) {
      const target = findPlayer(players, tid);
      if (!target || !target.alive || !hypno || tid === hypno.id) continue;
      addAlert(tid, hypnotizedAlert);
      addVisit(hypno.id, tid);
      mafiaVisitIds.push(tid);
    }
  }

  // =========================================================
  // STEP 10: INVESTIGATIONS
  // =========================================================
  for (const action of nightActions) {
    const actor = findPlayer(players, action.actorId);
    if (!isActive(actor) || !actor || actor.roleId !== 'SPY') continue;
    if (actor.roleblocked || actor.jailorImprisoned || suppressedActorIds.has(actor.id)) continue;
    if (action.abilityId !== 'bug' || action.targets.length === 0) continue;
    addVisit(actor.id, action.targets[0]);
  }

  for (const action of nightActions) {
    const actor = findPlayer(players, action.actorId);
    if (!isActive(actor) || !actor || !actor.roleId) continue;
    if (actor.roleblocked || actor.jailorImprisoned || suppressedActorIds.has(actor.id)) continue;
    if (action.targets.length === 0) continue;
    const targetId = action.targets[0];
    const target = findPlayer(players, targetId);
    if (!target) continue;

    if (actor.roleId === 'LOOKOUT' && action.abilityId === 'watch') {
      const names = target.visitedBy
        .filter(id => id !== actor.id)
        .map(id => findPlayer(players, id)?.name)
        .filter((name): name is string => !!name);
      const message = names.length > 0
        ? ruleAlert('lookoutVisitors', { players: names.join(', ') })
        : ALERTS.noVisitors;
      lookoutResults[actor.id] = names;
      addAlert(actor.id, message);
      addVisit(actor.id, targetId);
    }

    if (actor.roleId === 'SHERIFF' && action.abilityId === 'interrogate' && action.targets.length >= 2) {
      const [t1, t2] = action.targets;
      let suspicious = false;
      for (const id of [t1, t2]) {
        const p = findPlayer(players, id);
        if (!p || !p.roleId) continue;
        const apparent = p.framedFaction ?? ROLE_REGISTRY[p.roleId].faction;
        if (apparent === 'MAFIA') suspicious = true;
      }
      const result = suspicious ? 'SUSPICIOUS' : 'INNOCENT';
      sheriffResults[actor.id] = result;
      addAlert(actor.id, suspicious ? ALERTS.sheriffSuspicious : ALERTS.sheriffInnocent);
      addVisit(actor.id, t1);
    }

    if (actor.roleId === 'PRIVATE_EYE') {
      if (action.abilityId === 'stalk') {
        const name = findPlayer(players, target.visitedTarget || '')?.name;
        stalkResults[actor.id] = name ?? 'No one';
        addAlert(actor.id, name ? ruleAlert('privateEyeStalk', { player: name }) : ruleAlert('privateEyeNoVisit'));
        addVisit(actor.id, targetId);
      } else if (action.abilityId === 'investigate' && target.roleId) {
        const actual = target.roleId;
        const apparent = getApparentRoleId(target) ?? actual;
        const townRoles = (Object.keys(ROLE_REGISTRY) as RoleId[]).filter(r => ROLE_REGISTRY[r].faction === 'TOWN');
        const evilRoles = (Object.keys(ROLE_REGISTRY) as RoleId[]).filter(r => ROLE_REGISTRY[r].faction !== 'TOWN');
        let correct = apparent;

        if (target.framedFaction === 'TOWN' && isMafiaRole(actual)) {
          correct = rand(townRoles);
        } else if (target.framedFaction === 'MAFIA' && isTownRole(actual)) {
          correct = rand(evilRoles);
        }

        let result: RoleId[];
        if (isTownRole(correct)) {
          const otherTown = rand(townRoles.filter(r => r !== correct));
          result = [correct, otherTown, rand(evilRoles)];
        } else {
          const good = shuffle(rng, townRoles.filter(r => r !== correct)).slice(0, 2);
          result = [...good, correct];
        }
        result = shuffle(rng, result);
        peResults[actor.id] = result.map(r => ROLE_REGISTRY[r].name);
        addAlert(actor.id, ruleAlert('privateEyeRoles', { firstRoleId: result[0], secondRoleId: result[1], thirdRoleId: result[2] }));
        addVisit(actor.id, targetId);
      }
    }
  }

  // Select among all recorded visitors, including Spy and investigations.
  if (previousTrap && trappedPlayer) {
    const visitors = trappedPlayer.visitedBy
      .map(id => findPlayer(players, id))
      .filter((player): player is Player => !!player?.alive && !!player.roleId
        && !isMafiaRole(player.roleId) && !player.roleblocked
        && !player.jailorImprisoned && player.id !== previousTrap.ownerId);
    if (visitors.length > 0) {
      const victim = rand(visitors);
      if (state.trapState === previousTrap) state.trapState = null;
      const previousDeathCount = deaths.length;
      const result = tryAttack(previousTrap.ownerId, victim.id, 'Trapped');
      if (result === 'killed') {
        addAlert(previousTrap.ownerId, ALERTS.trapperTriggered);
        applyDeathConsequences(deaths.slice(previousDeathCount));
      }
    }
  }

  // Spy copies all alerts generated this night, after investigations finish.
  for (const action of nightActions) {
    const actor = findPlayer(players, action.actorId);
    if (!isActive(actor) || !actor || actor.roleId !== 'SPY') continue;
    if (actor.roleblocked || actor.jailorImprisoned || suppressedActorIds.has(actor.id)) continue;
    if (action.abilityId !== 'bug' || action.targets.length === 0) continue;
    const targetId = action.targets[0];
    const target = findPlayer(players, targetId);
    if (!target) continue;
    const copied = [...(alerts.get(targetId) ?? [])].map(spyCopy);
    spyCopiedAlerts[actor.id] = copied;
    for (const msg of copied) addAlert(actor.id, msg);
    const names = mafiaVisitIds
      .map(id => findPlayer(players, id)?.name)
      .filter((name): name is string => !!name);
    const mafiaMessage = names.length > 0
      ? ruleAlert('spyMafiaVisits', { players: [...new Set(names)].join(', ') })
      : ruleAlert('spyNoMafiaVisits');
    addAlert(actor.id, mafiaMessage);
  }

  // =========================================================
  // STEP 11: RESET PER-NIGHT STATE
  // =========================================================
  for (const p of players) {
    p.visitedBy = [];
    p.roleblocked = false;
    p.roleblockedBy = null;
    p.jailorImprisoned = false;
    p.veteranOnAlert = false;
    p.framed = false;
    p.framedFaction = null;
    p.hypnotizedAlert = null;
    if (p.poisoned && !p.alive) {
      p.poisoned = false;
      p.poisonedNight = null;
    }
  }

  for (const id of necroRevivedIds) {
    const p = findPlayer(players, id);
    if (p) p.alive = false;
  }

  return {
    players,
    deaths,
    alerts,
    witchControlledRole,
    spyMafiaVisits: [...new Set(mafiaVisitIds.map(id => findPlayer(players, id)?.name).filter((n): n is string => !!n))],
    lookoutResults,
    sheriffResults,
    peResults,
    stalkResults,
    spyCopiedAlerts,
  };
}

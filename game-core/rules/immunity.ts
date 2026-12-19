import { GameState, NightAction, Player, PlayerId } from './types';
import { getApparentRoleDefinition } from './display';

function isVeteranAlerting(actions: NightAction[], players: Player[], playerId: PlayerId): boolean {
  return actions.some(action => {
    if (action.actorId !== playerId || action.abilityId !== 'alert') return false;
    const player = players.find(p => p.id === playerId);
    return !!player && ((player.roleCharges['alert'] ?? 0) > 0 || player.veteranOnAlert);
  });
}

export function isGodfatherPersonallyAttacking(actions: NightAction[], playerId: PlayerId): boolean {
  return actions.some(action =>
    action.actorId === playerId &&
    action.abilityId === 'order' &&
    action.mafiaMemberId === playerId
  );
}

export function noOneIsDead(players: Player[]): boolean {
  return players.every(p => p.alive);
}

export function isRoleblockImmune(
  state: GameState,
  playerId: PlayerId,
  players: Player[] = state.players,
  actions: NightAction[] = state.nightActions,
): boolean {
  const player = players.find(p => p.id === playerId);
  if (!player || !player.roleId) return false;
  if (player.roleId === 'VETERAN' && isVeteranAlerting(actions, players, playerId)) return true;
  if (player.roleId === 'GODFATHER' && !isGodfatherPersonallyAttacking(actions, playerId)) return true;
  const def = getApparentRoleDefinition(player);
  return !!def?.roleblockImmune;
}

export function isAttackImmune(
  state: GameState,
  player: Player,
  playerId: PlayerId,
  players: Player[] = state.players,
  actions: NightAction[] = state.nightActions,
): boolean {
  if (!player.roleId) return false;
  if (player.roleId === 'VETERAN' && isVeteranAlerting(actions, players, playerId)) return true;
  if (player.roleId === 'GODFATHER' && !isGodfatherPersonallyAttacking(actions, playerId)) return true;
  if ((player.roleId === 'MEDIUM' || player.roleId === 'RETRIBUTIONIST') && noOneIsDead(players)) return true;
  if (player.witchExtraImmunities > 0) return true;
  const def = getApparentRoleDefinition(player);
  if (!def) return false;
  if (def.attackImmuneAlways) return true;
  if (def.attackImmuneFirst && !player.hasAttackedImmunityUsed) return true;
  return false;
}

export function consumeAttackImmunity(player: Player): void {
  if (player.witchExtraImmunities > 0) {
    player.witchExtraImmunities -= 1;
    return;
  }
  const def = getApparentRoleDefinition(player);
  if (def?.attackImmuneFirst && !player.hasAttackedImmunityUsed) {
    player.hasAttackedImmunityUsed = true;
  }
}

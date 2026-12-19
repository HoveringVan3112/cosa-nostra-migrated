import { GameState, Player, PlayerId, RoleId } from './types';
import { ROLE_REGISTRY, isMafiaRole } from './roles';

export function livingPlayers(state: GameState, excludeId?: PlayerId): Player[] {
  return state.players.filter(p => p.alive && p.id !== excludeId);
}

export function mafiaMembers(state: GameState): Player[] {
  return state.players.filter(p => p.alive && p.roleId && isMafiaRole(p.roleId));
}

export function deadPlayersWithNightAbility(state: GameState): Player[] {
  return state.players.filter(p => {
    if (p.alive || !p.roleId) return false;
    return ROLE_REGISTRY[p.roleId].abilities.some(a => a.nightAbility);
  });
}

export function deadPlayers(state: GameState): Player[] {
  return state.players.filter(p => !p.alive && p.roleId);
}

export function jesterHauntTargets(state: GameState, jesterId: PlayerId): Player[] {
  const jester = state.players.find(p => p.id === jesterId);
  if (!jester) return [];
  return state.players.filter(p => p.alive && jester.jesterGuiltyVoterIds.includes(p.id));
}

export function hasNightAbility(roleId: RoleId): boolean {
  return ROLE_REGISTRY[roleId].abilities.some(a => a.nightAbility);
}

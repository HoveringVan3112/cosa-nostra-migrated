import { GameState, Faction, PlayerId, TOWN_ROLES, MAFIA_ROLES } from './types';
import { ROLE_REGISTRY } from './roles';

export function checkWinConditions(state: GameState): { gameOver: boolean; winnerFaction: Faction | null; winnerLabel: string } {
  const alive = state.players.filter(p => p.alive);
  const townAlive = alive.filter(p => p.roleId && TOWN_ROLES.includes(p.roleId)).length;
  const mafiaAlive = alive.filter(p => p.roleId && MAFIA_ROLES.includes(p.roleId)).length;

  if (mafiaAlive === 0 && townAlive > 0) {
    return { gameOver: true, winnerFaction: 'TOWN', winnerLabel: 'Town wins!' };
  }
  if (townAlive === 0 && mafiaAlive > 0) {
    return { gameOver: true, winnerFaction: 'MAFIA', winnerLabel: 'Mafia wins!' };
  }
  if (townAlive === 0 && mafiaAlive === 0) {
    return { gameOver: true, winnerFaction: null, winnerLabel: 'Draw - no factions remain!' };
  }
  if (state.daysWithNoDeaths >= 3) {
    return { gameOver: true, winnerFaction: null, winnerLabel: 'Draw - 3 days with no deaths!' };
  }
  return { gameOver: false, winnerFaction: null, winnerLabel: '' };
}

/**
 * Everyone who shares the winning faction, plus neutral roles that met their
 * personal win condition. Used by the game-over screen.
 */
export function computeWinnerIds(state: GameState, winnerFaction: Faction | null): PlayerId[] {
  const winners = new Set<PlayerId>();

  if (winnerFaction) {
    for (const player of state.players) {
      if (!player.roleId) continue;
      const faction = ROLE_REGISTRY[player.roleId]?.faction;
      if (faction === winnerFaction) winners.add(player.id);
    }
  }

  for (const player of state.players) {
    if (!player.roleId) continue;

    if (player.roleId === 'JESTER' && player.jesterExecuted) {
      winners.add(player.id);
    }
    if (player.isJesterNow && player.jesterExecuted) {
      winners.add(player.id);
    }
    if (player.roleId === 'EXECUTIONER' && player.executionerTargetExecuted) {
      winners.add(player.id);
    }
    if (player.roleId === 'WITCH' && winnerFaction === 'MAFIA') {
      winners.add(player.id);
    }
  }

  return [...winners];
}

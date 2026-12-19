import { GameState, Player, PlayerId, RoleId } from '../types';
import { createGameState, createPlayer, assignRolesFixed } from '../setup';

export function makeState(assignments: Record<PlayerId, RoleId>): GameState {
  const ids = Object.keys(assignments);
  const state = createGameState('test-room', ids[0] ?? 'p1');
  state.players = ids.map((id, i) => createPlayer(id, `Player ${i + 1}`));
  assignRolesFixed(state.players, assignments);
  state.phase = 'NIGHT';
  state.nightCount = 2;
  return state;
}

export function getPlayer(source: GameState | Player[], id: PlayerId): Player {
  const players = Array.isArray(source) ? source : source.players;
  const player = players.find(p => p.id === id);
  if (!player) throw new Error(`Missing player ${id}`);
  return player;
}

import { Player, RoleDefinition, RoleId } from './types';
import { ROLE_REGISTRY } from './roles';

export function getApparentRoleId(player: Player): RoleId | null {
  return player.disguisedRoleId ?? player.roleId;
}

export function getApparentRoleDefinition(player: Player): RoleDefinition | null {
  const roleId = getApparentRoleId(player);
  return roleId ? ROLE_REGISTRY[roleId] : null;
}

export function getApparentRoleName(player: Player): string {
  const roleId = getApparentRoleId(player);
  return roleId ? ROLE_REGISTRY[roleId].name : 'Unknown';
}

export function getDeathDisplayRole(player: Player): RoleId {
  return getApparentRoleId(player) ?? player.roleId ?? 'JESTER';
}

export function getDeadChatSenderLabel(player: Player): string {
  if (player.roleId === 'MEDIUM') return `${player.name} (Medium)`;
  if (!player.alive) return 'Spirit';
  return player.name;
}

export function formatDeathAlert(playerName: string, roleName: string, cause: string): string {
  if (cause === 'Poisoned') return `${playerName} (${roleName}) died due to poison.`;
  if (cause === 'Suicide (guilt)') {
    return `${playerName} (${roleName}) couldn't live with their mistake...`;
  }
  return `${playerName} (${roleName}) was ${cause}.`;
}

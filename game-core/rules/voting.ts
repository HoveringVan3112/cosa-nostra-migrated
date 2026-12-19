import { GameState, PlayerId } from './types';

export function hasLivingMedium(state: GameState): boolean {
  return state.players.some(p => p.alive && p.roleId === 'MEDIUM');
}

export function isChanneledVoter(state: GameState, playerId: PlayerId): boolean {
  return hasLivingMedium(state) && state.mediumChanneledIds.includes(playerId);
}

export function getEligibleVoters(state: GameState): PlayerId[] {
  const mediumAlive = hasLivingMedium(state);
  return state.players
    .filter(p => p.alive || (mediumAlive && state.mediumChanneledIds.includes(p.id)))
    .map(p => p.id);
}

export function getTrialEligibleVoters(state: GameState): PlayerId[] {
  return getEligibleVoters(state).filter(id => id !== state.currentTrialTargetId);
}

export function getVoteWeight(state: GameState, playerId: PlayerId): number {
  const p = state.players.find(x => x.id === playerId);
  if (!p) return 0;
  if (!p.alive && !isChanneledVoter(state, playerId)) return 0;
  let w = p.baseVoteWeight;
  if (state.mayorRevealed && p.roleId === 'MAYOR') w = 3;
  return w;
}

export function getTotalVoteWeight(state: GameState): number {
  return getEligibleVoters(state).reduce((sum, pid) => sum + getVoteWeight(state, pid), 0);
}

export function countVotesForCandidate(state: GameState, candidateId: PlayerId): number {
  let total = 0;
  for (const [voterId, targetId] of Object.entries(state.votes)) {
    if (targetId === candidateId) {
      total += getVoteWeight(state, voterId);
    }
  }
  return total;
}

export function getLeadingCandidate(state: GameState): { candidateId: PlayerId; votes: number } | null {
  const aliveCandidates = state.players.filter(p => p.alive).map(p => p.id);
  let best: { candidateId: PlayerId; votes: number } | null = null;
  for (const cid of aliveCandidates) {
    const votes = countVotesForCandidate(state, cid);
    if (votes > 0 && (!best || votes > best.votes)) {
      best = { candidateId: cid, votes };
    }
  }
  if (best) {
    const total = getTotalVoteWeight(state);
    if (best.votes > total / 2) return best;
  }
  return null;
}

export function hasMajorityForTrial(state: GameState, candidateId: PlayerId): boolean {
  const total = getTotalVoteWeight(state);
  if (total === 0) return false;
  return countVotesForCandidate(state, candidateId) > total / 2;
}

export function trialGuiltyVsInnocent(state: GameState): { guilty: number; innocent: number; abstain: number } {
  let guilty = 0, innocent = 0, abstain = 0;
  for (const [voterId, verdict] of Object.entries(state.trialVotes)) {
    if (voterId === state.currentTrialTargetId) continue;
    const w = getVoteWeight(state, voterId);
    if (verdict === 'guilty') guilty += w;
    else if (verdict === 'innocent') innocent += w;
    else abstain += w;
  }
  return { guilty, innocent, abstain };
}

export type TrialOutcome = 'execute' | 'spare' | 'tie';

export function getTrialOutcome(state: GameState): TrialOutcome {
  const t = trialGuiltyVsInnocent(state);
  if (t.guilty > t.innocent) return 'execute';
  if (t.innocent > t.guilty) return 'spare';
  return 'tie';
}

export function shouldExecuteTrial(state: GameState): boolean {
  return getTrialOutcome(state) === 'execute';
}

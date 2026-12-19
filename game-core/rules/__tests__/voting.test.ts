import { describe, expect, it } from 'vitest';
import { createGameState, createPlayer } from '../setup';
import {
  getEligibleVoters,
  getLeadingCandidate,
  getTrialEligibleVoters,
  getTrialOutcome,
  getVoteWeight,
  shouldExecuteTrial,
} from '../voting';

function makeVotingState() {
  const state = createGameState('vote-room', 'mayor');
  state.players = [
    createPlayer('mayor', 'Mayor'),
    createPlayer('doctor', 'Doctor'),
    createPlayer('medium', 'Medium'),
    createPlayer('dead', 'Dead'),
    createPlayer('voter', 'Voter'),
  ];
  state.players[0].roleId = 'MAYOR';
  state.players[1].roleId = 'DOCTOR';
  state.players[2].roleId = 'MEDIUM';
  state.players[3].roleId = 'DOCTOR';
  state.players[3].alive = false;
  state.players[4].roleId = 'VIGILANTE';
  state.phase = 'DAY_VOTING';
  return state;
}

describe('voting', () => {
  it('weights a revealed Mayor at three votes', () => {
    const state = makeVotingState();
    expect(getVoteWeight(state, 'mayor')).toBe(1);

    state.mayorRevealed = true;
    expect(getVoteWeight(state, 'mayor')).toBe(3);
  });

  it('only includes channeled dead players while a Medium is alive', () => {
    const state = makeVotingState();
    state.mediumChanneledIds = ['dead'];
    expect(getEligibleVoters(state)).toContain('dead');
    expect(getVoteWeight(state, 'dead')).toBe(1);

    state.players[2].alive = false;
    expect(getEligibleVoters(state)).not.toContain('dead');
    expect(getVoteWeight(state, 'dead')).toBe(0);
  });

  it('requires strict majority for a trial and for execution', () => {
    const state = makeVotingState();
    state.votes = { mayor: 'doctor', voter: 'doctor' };
    expect(getLeadingCandidate(state)).toBeNull();

    state.votes.doctor = 'doctor';
    expect(getLeadingCandidate(state)).toEqual({ candidateId: 'doctor', votes: 3 });

    state.trialVotes = { mayor: 'guilty', voter: 'guilty', doctor: 'innocent' };
    expect(shouldExecuteTrial(state)).toBe(true);

    state.trialVotes = { mayor: 'guilty', voter: 'innocent', doctor: 'innocent' };
    expect(shouldExecuteTrial(state)).toBe(false);
  });

  it('distinguishes tied and innocent trial verdicts', () => {
    const state = makeVotingState();

    state.trialVotes = { mayor: 'guilty', voter: 'innocent' };
    expect(getTrialOutcome(state)).toBe('tie');

    state.trialVotes = { mayor: 'innocent', voter: 'innocent', doctor: 'guilty' };
    expect(getTrialOutcome(state)).toBe('spare');

    state.trialVotes = { mayor: 'guilty', voter: 'guilty', doctor: 'innocent' };
    expect(getTrialOutcome(state)).toBe('execute');
  });

  it('excludes the accused from trial voting', () => {
    const state = makeVotingState();
    state.currentTrialTargetId = 'doctor';

    expect(getTrialEligibleVoters(state)).not.toContain('doctor');

    state.trialVotes = { mayor: 'innocent', voter: 'innocent', doctor: 'guilty' };
    expect(getTrialOutcome(state)).toBe('spare');
  });
});

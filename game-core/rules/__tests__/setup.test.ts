import { describe, expect, it } from 'vitest';
import { ALERTS } from '../alerts';
import {
  assignRolesFixed,
  createGameState,
  createPlayer,
  startNight,
  startTrial,
  startVoting,
} from '../setup';

describe('setup', () => {
  it('never assigns an Executioner target who is the Mayor or themselves', () => {
    const players = [
      createPlayer('executioner', 'Executioner'),
      createPlayer('mayor', 'Mayor'),
      createPlayer('doctor', 'Doctor'),
    ];

    assignRolesFixed(players, {
      executioner: 'EXECUTIONER',
      mayor: 'MAYOR',
      doctor: 'DOCTOR',
    });

    const executioner = players.find(p => p.id === 'executioner')!;
    expect(executioner.executionerTargetId).toBe('doctor');
    expect(executioner.alerts).toContainEqual(ALERTS.executionerTarget('Doctor'));
  });

  it('leaves an Executioner without a target when only the Mayor is eligible', () => {
    const players = [
      createPlayer('executioner', 'Executioner'),
      createPlayer('mayor', 'Mayor'),
      createPlayer('godfather', 'Godfather'),
    ];

    assignRolesFixed(players, {
      executioner: 'EXECUTIONER',
      mayor: 'MAYOR',
      godfather: 'GODFATHER',
    });

    expect(players.find(p => p.id === 'executioner')!.executionerTargetId).toBeNull();
  });

  it('counts a dead executed Jester as a night actor while they still have a haunt', () => {
    const state = createGameState('setup-room', 'jester');
    state.players = [
      createPlayer('jester', 'Jester'),
      createPlayer('doctor', 'Doctor'),
    ];
    assignRolesFixed(state.players, {
      jester: 'JESTER',
      doctor: 'DOCTOR',
    });

    const jester = state.players.find(p => p.id === 'jester')!;
    jester.alive = false;
    jester.jesterExecuted = true;
    jester.roleCharges.haunt = 1;

    startNight(state);

    expect(state.phase).toBe('NIGHT');
    expect(state.nightCount).toBe(1);
    expect(state.nightTotalNeeded).toBe(2);
  });

  it('does not count a Vigilante as a Night 0 actor', () => {
    const state = createGameState('setup-room', 'vigilante');
    state.players = [
      createPlayer('vigilante', 'Vigilante'),
      createPlayer('doctor', 'Doctor'),
    ];
    assignRolesFixed(state.players, {
      vigilante: 'VIGILANTE',
      doctor: 'DOCTOR',
    });

    startNight(state);

    expect(state.nightCount).toBe(1);
    expect(state.nightTotalNeeded).toBe(1);
  });

  it('captures the remaining voting time when a trial starts', () => {
    const state = createGameState('setup-room', 'doctor');
    state.players = [
      createPlayer('doctor', 'Doctor'),
      createPlayer('target', 'Target'),
    ];
    assignRolesFixed(state.players, {
      doctor: 'DOCTOR',
      target: 'VIGILANTE',
    });
    state.phase = 'DAY_VOTING';
    state.timerEnd = Date.now() + 12_000;

    startTrial(state, 'target');

    expect(state.votingRemainingMsAtTrial).toBeGreaterThan(10_000);
    expect(state.votingRemainingMsAtTrial).toBeLessThanOrEqual(12_000);
  });

  it('does not repeat Medium channel alerts when voting resumes', () => {
    const state = createGameState('setup-room', 'medium');
    state.players = [
      createPlayer('medium', 'Medium'),
      createPlayer('dead', 'Dead'),
    ];
    assignRolesFixed(state.players, {
      medium: 'MEDIUM',
      dead: 'DOCTOR',
    });
    const dead = state.players.find(p => p.id === 'dead')!;
    dead.alive = false;
    state.dayCount = 1;
    state.mediumChanneledIds = ['dead'];

    startVoting(state);
    startVoting(state, 15_000, false);

    expect(dead.alerts.filter(a => a.key === 'mediumChanneled')).toHaveLength(1);
    expect(state.alertHistory).toHaveLength(1);
  });
});

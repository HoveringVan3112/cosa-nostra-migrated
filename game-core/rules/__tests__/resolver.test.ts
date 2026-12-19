import { describe, expect, it } from 'vitest';
import { ROLE_REGISTRY } from '../roles';
import { ALERTS, SPY_ALERT_PREFIX } from '../alerts';
import { resolveNight } from '../resolver';
import { makeState, getPlayer } from './helpers';

describe('resolveNight', () => {
  it.each([
    ['SPY', 'bug'],
    ['LOOKOUT', 'watch'],
    ['PRIVATE_EYE', 'investigate'],
  ] as const)('triggers an existing trap on a late %s visit', (role, abilityId) => {
    const state = makeState({ trapper: 'TRAPPER', target: 'DOCTOR', visitor: role });
    state.nightCount = 2;
    state.trapState = { ownerId: 'trapper', targetId: 'target', active: false, placedNight: 1 };
    state.nightActions = [{ actorId: 'visitor', abilityId, targets: ['target'], locked: true }];

    const result = resolveNight(state);
    expect(result.deaths).toMatchObject([{ playerId: 'visitor', cause: 'Trapped' }]);
    expect(state.trapState).toBeNull();
  });

  it('lets a channeled Escort block a Vigilante shot', () => {
    const state = makeState({
      retributionist: 'RETRIBUTIONIST',
      escort: 'ESCORT',
      vigilante: 'VIGILANTE',
      doctor: 'DOCTOR',
    });
    state.nightCount = 2;
    getPlayer(state, 'retributionist').retributionistTarget = 'escort';
    getPlayer(state, 'escort').alive = false;
    state.nightActions = [
      { actorId: 'escort', abilityId: 'distract', targets: ['vigilante'], locked: true },
      { actorId: 'vigilante', abilityId: 'shoot', targets: ['doctor'], locked: true },
    ];

    const result = resolveNight(state);
    expect(getPlayer(result.players, 'doctor').alive).toBe(true);
    expect(getPlayer(result.players, 'escort').alive).toBe(false);
    expect(result.alerts.get('vigilante')).toContain(ALERTS.roleblocked);
  });

  it.each([0, 1])('resolves Vigilante guilt without a submission when they have %i shots', (shots) => {
    const state = makeState({ vigilante: 'VIGILANTE', doctor: 'DOCTOR' });
    state.nightCount = 2;
    const vigilante = getPlayer(state, 'vigilante');
    vigilante.vigilanteKilledTown = true;
    vigilante.roleCharges.shoot = shots;

    const result = resolveNight(state);
    const resolved = getPlayer(result.players, 'vigilante');
    expect(resolved.alive).toBe(shots === 0);
    expect(resolved.roleCharges.shoot).toBe(0);
    expect(result.deaths.map(death => death.playerId)).toEqual(shots ? ['vigilante'] : []);
  });

  it('ignores a Vigilante shot on Night 0 without consuming ammo', () => {
    const state = makeState({
      vigilante: 'VIGILANTE',
      target: 'DOCTOR',
    });
    state.nightCount = 1;
    state.nightActions = [
      { actorId: 'vigilante', abilityId: 'shoot', targets: ['target'], locked: true },
    ];

    const result = resolveNight(state);

    expect(getPlayer(result.players, 'target').alive).toBe(true);
    expect(getPlayer(result.players, 'vigilante').roleCharges.shoot).toBe(3);
  });

  it('lets a Vigilante shoot from Night 1 onward', () => {
    const state = makeState({
      vigilante: 'VIGILANTE',
      target: 'DOCTOR',
    });
    state.nightActions = [
      { actorId: 'vigilante', abilityId: 'shoot', targets: ['target'], locked: true },
    ];

    const result = resolveNight(state);

    expect(getPlayer(result.players, 'target').alive).toBe(false);
    expect(getPlayer(result.players, 'vigilante').roleCharges.shoot).toBe(2);
  });

  it('does not recurse when a bodyguard protects themselves and their attacker', () => {
    const state = makeState({
      guard: 'BODYGUARD',
      vigilante: 'VIGILANTE',
      doctor: 'DOCTOR',
    });
    state.nightActions = [
      { actorId: 'guard', abilityId: 'protect', targets: ['guard', 'vigilante'], locked: true },
      { actorId: 'vigilante', abilityId: 'shoot', targets: ['guard'], locked: true },
    ];

    const result = resolveNight(state);

    expect(getPlayer(result.players, 'guard').alive).toBe(true);
    expect(getPlayer(result.players, 'vigilante').alive).toBe(false);
    expect(result.deaths.some(d => d.playerId === 'guard')).toBe(false);
    expect(result.deaths.some(d => d.playerId === 'vigilante')).toBe(true);
  });

  it('makes framed town members look evil to a Private Eye', () => {
    const state = makeState({
      investigator: 'PRIVATE_EYE',
      doctor: 'DOCTOR',
    });
    const doctor = getPlayer(state, 'doctor');
    doctor.framed = true;
    doctor.framedFaction = 'MAFIA';
    state.nightActions = [
      { actorId: 'investigator', abilityId: 'investigate', targets: ['doctor'], locked: true },
    ];

    const result = resolveNight(state);
    const investigation = result.peResults.investigator;
    const roleIds = Object.keys(ROLE_REGISTRY) as Array<keyof typeof ROLE_REGISTRY>;
    const evilResults = investigation.filter(name => {
      const roleId = roleIds.find(id => ROLE_REGISTRY[id].name === name);
      return roleId ? ROLE_REGISTRY[roleId].faction !== 'TOWN' : false;
    });

    expect(investigation).toHaveLength(3);
    expect(evilResults).toHaveLength(1);
  });

  it('lets a Spy copy alerts and see mafia visits after investigations', () => {
    const state = makeState({
      godfather: 'GODFATHER',
      spy: 'SPY',
      doctor: 'DOCTOR',
      victim: 'MAYOR',
    });
    state.nightActions = [
      { actorId: 'godfather', abilityId: 'order', targets: ['victim'], mafiaMemberId: 'godfather', locked: true },
      { actorId: 'doctor', abilityId: 'heal', targets: ['victim'], locked: true },
      { actorId: 'spy', abilityId: 'bug', targets: ['doctor'], locked: true },
    ];

    const result = resolveNight(state);
    const copied = result.spyCopiedAlerts.spy ?? [];
    const spyAlerts = result.alerts.get('spy') ?? [];

    expect(result.spyMafiaVisits).toContain(getPlayer(result.players, 'victim').name);
    expect(copied).toContain(`${SPY_ALERT_PREFIX}${ALERTS.doctorSaved}`);
    expect(spyAlerts.some(alert => alert.includes('The mafia visited'))).toBe(true);
  });

  it('lets an unstoppable Jester haunt kill a jailed target', () => {
    const state = makeState({
      jester: 'JESTER',
      jailor: 'JAILOR',
      target: 'DOCTOR',
    });
    const jester = getPlayer(state, 'jester');
    jester.alive = false;
    jester.jesterExecuted = true;
    jester.jesterGuiltyVoterIds = ['target'];
    jester.roleCharges.haunt = 1;
    state.nightActions = [
      { actorId: 'jailor', abilityId: 'jail', targets: ['target'], locked: true },
      { actorId: 'jester', abilityId: 'haunt', targets: ['target'], locked: true },
    ];

    const result = resolveNight(state);

    expect(getPlayer(result.players, 'target').alive).toBe(false);
    expect(result.deaths.some(d => d.playerId === 'target' && d.cause === 'Haunted by Jester')).toBe(true);
  });

  it('stops poison from affecting a jailed target', () => {
    const state = makeState({
      poisoner: 'POISONER',
      jailor: 'JAILOR',
      target: 'DOCTOR',
    });
    state.nightActions = [
      { actorId: 'jailor', abilityId: 'jail', targets: ['target'], locked: true },
      { actorId: 'poisoner', abilityId: 'poison', targets: ['target'], locked: true },
    ];

    const result = resolveNight(state);

    expect(getPlayer(result.players, 'target').poisoned).toBe(false);
  });

  it('lets a bodyguard intercept poison and counterattack the Poisoner', () => {
    const state = makeState({
      poisoner: 'POISONER',
      guard: 'BODYGUARD',
      target: 'DOCTOR',
    });
    state.nightActions = [
      { actorId: 'guard', abilityId: 'protect', targets: ['poisoner', 'target'], locked: true },
      { actorId: 'poisoner', abilityId: 'poison', targets: ['target'], locked: true },
    ];

    const result = resolveNight(state);

    expect(getPlayer(result.players, 'target').poisoned).toBe(false);
    expect(getPlayer(result.players, 'poisoner').alive).toBe(false);
  });

  it('keeps an untriggered trap in place for a later night', () => {
    const state = makeState({
      trapper: 'TRAPPER',
      target: 'DOCTOR',
    });
    state.trapState = { ownerId: 'trapper', targetId: 'target', active: false, placedNight: 1 };
    state.nightActions = [];

    resolveNight(state);

    expect(state.trapState).not.toBeNull();
    expect(state.trapState?.targetId).toBe('target');
  });

  it('triggers a trap on the first eligible visitor', () => {
    const state = makeState({
      trapper: 'TRAPPER',
      target: 'DOCTOR',
      healer: 'DOCTOR',
    });
    state.trapState = { ownerId: 'trapper', targetId: 'target', active: false, placedNight: 1 };
    state.nightActions = [
      { actorId: 'healer', abilityId: 'heal', targets: ['target'], locked: true },
    ];

    const result = resolveNight(state);

    expect(state.trapState).toBeNull();
    expect(getPlayer(result.players, 'healer').alive).toBe(false);
    expect(result.deaths.some(d => d.playerId === 'healer' && d.cause === 'Trapped')).toBe(true);
  });

  it('converts an Executioner whose target dies at night', () => {
    const state = makeState({
      executioner: 'EXECUTIONER',
      vigilante: 'VIGILANTE',
      target: 'DOCTOR',
    });
    const executioner = getPlayer(state, 'executioner');
    executioner.executionerTargetId = 'target';
    state.nightActions = [
      { actorId: 'vigilante', abilityId: 'shoot', targets: ['target'], locked: true },
    ];

    const result = resolveNight(state);
    const converted = getPlayer(result.players, 'executioner');

    expect(getPlayer(result.players, 'target').alive).toBe(false);
    expect(converted.roleId).toBe('JESTER');
    expect(converted.isJesterNow).toBe(true);
    expect(converted.roleCharges.haunt).toBe(1);
  });

  it('promotes a living mafia member when the Godfather dies at night', () => {
    const state = makeState({
      godfather: 'GODFATHER',
      consort: 'CONSORT',
      jester: 'JESTER',
    });
    const jester = getPlayer(state, 'jester');
    jester.alive = false;
    jester.jesterExecuted = true;
    jester.jesterGuiltyVoterIds = ['godfather'];
    jester.roleCharges.haunt = 1;
    state.nightActions = [
      { actorId: 'jester', abilityId: 'haunt', targets: ['godfather'], locked: true },
    ];

    const result = resolveNight(state);
    const promoted = getPlayer(result.players, 'consort');

    expect(getPlayer(result.players, 'godfather').alive).toBe(false);
    expect(promoted.roleId).toBe('GODFATHER');
    expect(promoted.godfatherIsCurrent).toBe(true);
  });

  it('gives a Veteran attack immunity and a counterattack while on alert', () => {
    const state = makeState({
      veteran: 'VETERAN',
      godfather: 'GODFATHER',
    });
    state.nightActions = [
      { actorId: 'veteran', abilityId: 'alert', targets: ['veteran'], locked: true },
      { actorId: 'godfather', abilityId: 'order', targets: ['veteran'], mafiaMemberId: 'godfather', locked: true },
    ];

    const result = resolveNight(state);

    expect(getPlayer(result.players, 'veteran').alive).toBe(true);
    expect(getPlayer(result.players, 'godfather').alive).toBe(false);
  });

  it('does not send the Doctor a generic heal alert', () => {
    const state = makeState({
      doctor: 'DOCTOR',
      target: 'MAYOR',
    });
    state.nightActions = [
      { actorId: 'doctor', abilityId: 'heal', targets: ['target'], locked: true },
    ];

    const result = resolveNight(state);
    const alerts = result.alerts.get('doctor') ?? [];

    expect(alerts.some(alert => alert.includes('You healed'))).toBe(false);
  });

  it('sends the mafia victim one specific attack alert', () => {
    const state = makeState({
      godfather: 'GODFATHER',
      doctor: 'DOCTOR',
      victim: 'MAYOR',
    });
    state.nightActions = [
      { actorId: 'godfather', abilityId: 'order', targets: ['victim'], mafiaMemberId: 'godfather', locked: true },
      { actorId: 'doctor', abilityId: 'heal', targets: ['victim'], locked: true },
    ];

    const result = resolveNight(state);
    const alerts = result.alerts.get('victim') ?? [];

    expect(alerts).toContain(ALERTS.godfatherVictim);
    expect(alerts).not.toContain(ALERTS.attacked);
  });

  it('alerts a Disguiser and makes a Vigilante feel guilty for shooting the disguise', () => {
    const state = makeState({
      disguiser: 'DISGUISER',
      vigilante: 'VIGILANTE',
      doctor: 'DOCTOR',
    });
    state.nightActions = [
      { actorId: 'disguiser', abilityId: 'disguise', targets: ['doctor'], locked: true },
      { actorId: 'vigilante', abilityId: 'shoot', targets: ['disguiser'], locked: true },
    ];

    const result = resolveNight(state);
    const vigilante = getPlayer(result.players, 'vigilante');

    expect(getPlayer(result.players, 'disguiser').alive).toBe(false);
    expect(result.alerts.get('disguiser')).toContain(ALERTS.disguiserNewDisguise);
    expect(vigilante.vigilanteKilledTown).toBe(true);
  });

  it('keeps the Medium immune only while nobody has died', () => {
    const state = makeState({
      medium: 'MEDIUM',
      godfather: 'GODFATHER',
      doctor: 'DOCTOR',
    });
    state.nightActions = [
      { actorId: 'godfather', abilityId: 'order', targets: ['medium'], mafiaMemberId: 'godfather', locked: true },
    ];

    expect(getPlayer(resolveNight(state).players, 'medium').alive).toBe(true);

    const laterState = makeState({
      medium: 'MEDIUM',
      godfather: 'GODFATHER',
      doctor: 'DOCTOR',
    });
    getPlayer(laterState, 'doctor').alive = false;
    laterState.nightActions = [
      { actorId: 'godfather', abilityId: 'order', targets: ['medium'], mafiaMemberId: 'godfather', locked: true },
    ];

    expect(getPlayer(resolveNight(laterState).players, 'medium').alive).toBe(false);
  });
});

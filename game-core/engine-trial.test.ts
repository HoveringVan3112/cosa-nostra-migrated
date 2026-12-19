import { describe, expect, it } from "vitest";
import { advancePhase, DEFAULT_ROOM_CONFIG, DEFAULT_TRIAL_DURATIONS, project, reduce, tick } from "./index";
import { livingPlayers, NOW, player, run, startedRoom, toVoting } from "./test-helpers";

function votingRoom() {
  return toVoting(startedRoom(8, {
    config: {
      ...DEFAULT_ROOM_CONFIG,
      phaseDurations: { ...DEFAULT_ROOM_CONFIG.phaseDurations, ...DEFAULT_TRIAL_DURATIONS },
    },
  }));
}

function bringToTrial() {
  let state = votingRoom();
  const accused = livingPlayers(state).find((candidate) => candidate.faction === "mafia")!;
  const voters = livingPlayers(state).filter((candidate) => candidate.id !== accused.id);
  const nominationEndsAt = state.phaseEndsAt!;
  const nominatedAt = NOW + 1000;
  for (const voter of voters.slice(0, 4)) {
    state = run(state, voter.id, { type: "castVote", targetId: accused.id }, nominatedAt);
  }
  expect(state.phase).toBe("voting");

  state = run(state, voters[4].id, { type: "castVote", targetId: accused.id }, nominatedAt);
  expect(state.phase).toBe("trialDefense");
  expect(state.phaseEndsAt).toBe(nominatedAt + DEFAULT_TRIAL_DURATIONS.trialDefense);
  expect(state.trial?.accusedId).toBe(accused.id);
  expect(project(state, voters[0].id).trial).toMatchObject({ canVote: false });
  return { state, accused, voters, nominationEndsAt, nominatedAt };
}

describe("trial voting", () => {
  it("allows nomination changes and clears while preserving the original deadline", () => {
    let state = votingRoom();
    const [voter, first, second] = livingPlayers(state);
    const deadline = state.phaseEndsAt;
    state = run(state, voter.id, { type: "castVote", targetId: first.id });
    state = run(state, voter.id, { type: "castVote", targetId: second.id });
    expect(project(state, first.id).voteTally).toEqual({ [second.id]: 1 });
    state = run(state, voter.id, { type: "castVote", targetId: null });
    expect(project(state, first.id).voteTally).toEqual({});
    expect(state.phaseEndsAt).toBe(deadline);
  });

  it("resumes nomination with the leftover time plus 15 seconds on a tied verdict", () => {
    const { state, accused, voters, nominationEndsAt, nominatedAt } = bringToTrial();
    let trial = tick(state, state.phaseEndsAt!);
    expect(trial.phase).toBe("trialVote");
    const deadline = trial.phaseEndsAt!;

    expect(reduce(trial, accused.id, { type: "castTrialVote", verdict: "guilty" }, deadline - 100))
      .toMatchObject({ ok: false, error: { code: "NOT_YOUR_TURN" } });
    trial = run(trial, voters[0].id, { type: "castTrialVote", verdict: "guilty" }, deadline - 100);
    trial = run(trial, voters[1].id, { type: "castTrialVote", verdict: "innocent" }, deadline - 100);
    expect(project(trial, voters[0].id).trial?.yourVerdict).toBe("guilty");
    expect(project(trial, voters[2].id).trial?.yourVerdict).toBeNull();

    const resumed = tick(trial, deadline);
    expect(resumed.phase).toBe("voting");
    expect(resumed.phaseEndsAt).toBe(deadline + nominationEndsAt - nominatedAt + 15_000);
    expect(resumed.votes).toEqual({});
    expect(player(resumed, accused.id).alive).toBe(true);
    expect(project(resumed, voters[0].id).trial).toBeUndefined();
  });

  it("executes a guilty accused and enters night when all eligible voters submit", () => {
    const { state, accused, voters } = bringToTrial();
    let trial = tick(state, state.phaseEndsAt!);
    for (const voter of voters) {
      trial = run(trial, voter.id, { type: "castTrialVote", verdict: "guilty" }, state.phaseEndsAt! + 1);
    }
    expect(trial.phase).toBe("night");
    expect(trial.round).toBe(state.round + 1);
    expect(player(trial, accused.id).alive).toBe(false);
  });

  it("ends nomination without execution when the timer runs out", () => {
    const state = votingRoom();
    const [voter, target] = livingPlayers(state);
    const nominated = run(state, voter.id, { type: "castVote", targetId: target.id });
    const night = advancePhase(nominated, nominated.phaseEndsAt!);
    expect(night.phase).toBe("night");
    expect(player(night, target.id).alive).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import {
  DEFAULT_ROOM_CONFIG,
  DEFAULT_TRIAL_DURATIONS,
  ORIGINAL_ROLE_IDS,
  advancePhase,
  addPlayer,
  parseServerFrame,
  project,
  reduce,
  resolveRoleCounts,
  createFullRolePool,
  validateConfig,
} from "./index";
import type { RoomConfig } from "./types";
import { makeRoom, NOW, playerWithRole, run, startedRoom } from "./test-helpers";

function originalConfig(counts: Partial<RoomConfig["roleCounts"]>, seats: number): RoomConfig {
  return {
    ...DEFAULT_ROOM_CONFIG,
    ruleset: "original",
    rolePreset: "custom",
    minPlayers: seats,
    maxPlayers: seats,
    phaseDurations: { ...DEFAULT_ROOM_CONFIG.phaseDurations, ...DEFAULT_TRIAL_DURATIONS },
    roleCounts: {
      ...DEFAULT_ROOM_CONFIG.roleCounts,
      doctor: 0,
      detective: 0,
      ...counts,
    },
  };
}

describe("original live engine", () => {
  it("uses only the 24 original roles and preserves role uniqueness through the room wizard", () => {
    expect(ORIGINAL_ROLE_IDS).toHaveLength(24);
    const { roleCounts } = resolveRoleCounts({
      seats: { mafia: 7, town: 7, neutral: 2 },
      pool: createFullRolePool(true),
      original: true,
      allowDuplicates: true,
      random: () => 0,
    });
    const config = originalConfig(roleCounts, 16);
    expect(validateConfig(config, { stage: "start", playerCount: 16 })).toBeNull();
    expect(roleCounts.villager).toBe(0);
    expect(roleCounts.godfather).toBe(1);
    expect(roleCounts.consort).toBe(1);
    expect(validateConfig(originalConfig({ godfather: 1, jailor: 2 }, 3), {
      stage: "create", playerCount: 1,
    })).toMatchObject({ params: { reason: "uniqueRole", role: "jailor" } });
  });

  it("resolves an original Godfather order and Doctor heal through the reducer and projection", () => {
    const config = originalConfig({ godfather: 1, doctor: 1, sheriff: 1, vigilante: 1 }, 4);
    let room = advancePhase(startedRoom(4, { config }), NOW + 1000);
    const godfather = playerWithRole(room, "godfather");
    const doctor = playerWithRole(room, "doctor");
    const sheriff = playerWithRole(room, "sheriff");
    const vigilante = playerWithRole(room, "vigilante");
    expect(project(room, vigilante.id).abilities).toEqual([]);
    expect(project(room, vigilante.id).yourShotsLeft).toBe(3);
    const invalid = reduce(room, godfather.id, {
      type: "submitAbility", abilityId: "order", groups: [[doctor.id], [sheriff.id]],
    }, NOW + 1001);
    expect(invalid).toMatchObject({ ok: false });
    room = run(room, godfather.id, {
      type: "submitAbility", abilityId: "order", groups: [[godfather.id], [sheriff.id]],
    }, NOW + 1002);
    room = run(room, doctor.id, { type: "submitAbility", abilityId: "heal", groups: [[sheriff.id]] }, NOW + 1003);
    room = run(room, sheriff.id, {
      type: "submitAbility", abilityId: "interrogate", groups: [[godfather.id, doctor.id]],
    }, NOW + 1004);

    expect(room.phase).toBe("nightReport");
    expect(playerWithRole(room, "sheriff").alive).toBe(true);
    const view = project(room, doctor.id);
    expect(view.nightReport?.deaths).toEqual([]);
    expect(view.alerts.map((alert) => alert.detailKey)).toContain("RuleAlerts.doctorSaved");
    expect(parseServerFrame({ type: "sync", version: room.version, serverNow: NOW, view })).toMatchObject({
      view: { config: { ruleset: "original" } },
    });
  });

  it("fills a lobby vacancy and honors a simple-role selection at assignment", () => {
    const config = originalConfig({ godfather: 1, doctor: 1, witch: 1 }, 3);
    let room = makeRoom(3, { config });
    room = run(room, "p2", { type: "leaveRoom" });
    const added = addPlayer(room, {
      id: "replacement", name: "Replacement", tokenHash: "replacement", now: NOW + 1,
      wantsSimpleRole: true,
    });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    room = run(added.state, "p1", { type: "startGame" });
    expect(room.original?.players.find((seat) => seat.id === "replacement")?.wantsSimpleRole).toBe(true);
    expect(room.players.every((seat) => ORIGINAL_ROLE_IDS.includes(seat.roleId as never))).toBe(true);
    expect(room.original?.rolePool).toEqual([]);
  });

  it("keeps a Jester's personal win while allowing the game to continue", () => {
    let room = startedRoom(4, {
      config: originalConfig({ godfather: 1, doctor: 1, sheriff: 1, jester: 1 }, 4),
    });
    for (let index = 0; index < 4; index += 1) room = advancePhase(room, NOW + index);
    const accused = playerWithRole(room, "jester");
    const jurors = room.players.filter((seat) => seat.id !== accused.id);
    for (const seat of jurors) room = run(room, seat.id, { type: "castVote", targetId: accused.id });
    room = advancePhase(room, NOW + 100);
    for (const seat of jurors) room = run(room, seat.id, { type: "castTrialVote", verdict: "guilty" });
    expect(room.phase).toBe("night");
    expect(room.winner).toBeNull();
    const view = project(room, accused.id);
    expect(view.abilities).toEqual([{ id: "haunt", slots: [{ ids: jurors.map(({ id }) => id), min: 1, max: 1 }] }]);
  });
});

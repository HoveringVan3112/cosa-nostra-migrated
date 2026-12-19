import { afterEach, describe, expect, it } from "vitest";
import { advancePhase, reduce } from "../../game-core";
import {
  connectSocket,
  createRoom,
  createTestServer,
  joinRoom,
  type TestServer,
} from "./helpers";

describe("persistence and reconnect", () => {
  let test: TestServer | null = null;

  afterEach(async () => {
    if (test) await test.cleanup();
    test = null;
  });

  it("reclaims a seat after the socket closes", async () => {
    test = await createTestServer();
    const host = await createRoom(test, "Alessia");
    const player = await joinRoom(test, host.code, "Marco");

    const first = await connectSocket(test, host.code, player.token);
    const firstView = first.frames.find((frame) => frame.type === "sync");
    expect(firstView?.type).toBe("sync");
    await first.close();

    const second = await connectSocket(test, host.code, player.token);
    const secondView = second.frames.find((frame) => frame.type === "sync");
    expect(secondView?.type).toBe("sync");
    if (secondView?.type !== "sync") throw new Error("missing sync");
    expect(secondView.view.you.id).toBe(player.playerId);
    await second.close();
  });

  it("restores rooms and seats after a restart", async () => {
    test = await createTestServer();
    const host = await createRoom(test, "Alessia");
    await joinRoom(test, host.code, "Marco");

    const socket = await connectSocket(test, host.code, host.token);
    await socket.close();

    const dataDir = test.dataDir;
    await test.running.close();
    test = await createTestServer(dataDir);

    const restored = await connectSocket(test, host.code, host.token);
    const sync = restored.frames.find((frame) => frame.type === "sync");
    if (sync?.type !== "sync") throw new Error("missing sync");

    expect(sync.view.code).toBe(host.code);
    expect(sync.view.players).toHaveLength(2);
    expect(sync.view.phase).toBe("lobby");

    const health = (await (
      await fetch(`${test.baseUrl}/rt/health`)
    ).json()) as { rooms: number };
    expect(health.rooms).toBe(1);

    await restored.close();
  });

  it("restores an original role and its pending night action after a restart", async () => {
    test = await createTestServer();
    const host = await createRoom(test, "Alessia", {
      ruleset: "original",
      minPlayers: 3,
      maxPlayers: 3,
      roleCounts: { godfather: 1, doctor: 1, sheriff: 1 },
    });
    const seats = [host, await joinRoom(test, host.code, "Bruno"), await joinRoom(test, host.code, "Carla")];
    const room = test.running.registry.getRoom(host.code)!;
    const started = reduce(room.state, host.playerId, { type: "startGame" }, Date.now());
    if (!started.ok) throw new Error(started.error.code);
    const night = advancePhase(started.state, Date.now());
    const doctor = night.players.find((player) => player.roleId === "doctor")!;
    const sheriff = night.players.find((player) => player.roleId === "sheriff")!;
    const action = reduce(night, doctor.id, {
      type: "submitAbility", abilityId: "heal", groups: [[sheriff.id]],
    }, Date.now());
    if (!action.ok) throw new Error(action.error.code);
    room.applyExternalState(action.state);
    await room.flush();
    const dataDir = test.dataDir;
    await test.running.close();
    const restarted = await createTestServer(dataDir);
    try {
      const doctorToken = seats.find(({ playerId }) => playerId === doctor.id)!.token;
      const socket = await connectSocket(restarted, host.code, doctorToken);
      const sync = socket.frames.find((frame) => frame.type === "sync");
      expect(sync).toMatchObject({
        view: {
          phase: "night",
          yourRole: "doctor",
          abilitySelection: { abilityId: "heal", groups: [[sheriff.id]] },
        },
      });
      await socket.close();
    } finally {
      await restarted.cleanup();
    }
  });
});

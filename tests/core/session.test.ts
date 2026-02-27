import { describe, expect, it } from "vitest";

import { InMemorySessionStore, incrementAttempt } from "../../src/core/session/index.js";

describe("session store", () => {
  it("withLock prevents reentry (nested call throws)", () => {
    const store = new InMemorySessionStore();

    expect(() =>
      store.withLock("ses-1", (state) => {
        expect(state.locked).toBe(true);

        expect(() =>
          store.withLock("ses-1", (inner) => ({ state: inner, result: null })),
        ).toThrowError();

        return { state, result: null };
      }),
    ).not.toThrow();

    expect(store.get("ses-1").locked).toBe(false);
  });

  it("incrementAttempt increments attemptIndex", () => {
    const store = new InMemorySessionStore();
    const state = store.get("ses-1");
    const next = incrementAttempt(state);

    expect(state.attemptIndex).toBe(0);
    expect(next.attemptIndex).toBe(1);
  });

  it("reset removes session and get() returns defaults", () => {
    const store = new InMemorySessionStore();

    store.update({
      sessionId: "ses-1",
      attemptIndex: 2,
      triedTargets: [
        {
          accountId: "acc-1",
          provider: "p1",
          model: "m1",
        },
      ],
      locked: true,
    });

    store.reset("ses-1");

    expect(store.get("ses-1")).toEqual({
      sessionId: "ses-1",
      attemptIndex: 0,
      triedTargets: [],
      locked: false,
    });
  });
});

import { describe, expect, it } from "vitest";
import { MatrixRouter } from "../../src/core/routing/index.js";

import type {
  AccountHealth,
  AccountNode,
  FallbackPolicy,
  SessionRetryState,
} from "../../src/core/types/index.js";

const cred = {
  kind: "apiKey" as const,
  value: "x",
  addedAt: 1,
};

const policy: FallbackPolicy = {
  maxAttempts: 3,
  cooldownMs: 1_000,
  markDeadAfter: 3,
  allowProviderSwitch: true,
};

const ctx = (
  attemptIndex: number,
  triedTargets: SessionRetryState["triedTargets"] = [],
): SessionRetryState => ({
  sessionId: "s-1",
  attemptIndex,
  triedTargets,
  locked: false,
});

describe("MatrixRouter", () => {
  it("cooldown skip: highest-priority account in cooldown chooses next with cooldown-skip reason", () => {
    const accounts: AccountNode[] = [
      {
        accountId: "acc-1",
        provider: "a",
        credential: cred,
        models: ["m2", "m1"],
        priority: 10,
      },
      {
        accountId: "acc-2",
        provider: "a",
        credential: cred,
        models: ["m1"],
        priority: 9,
      },
    ];

    const healthSnapshot = new Map<string, AccountHealth>([
      ["acc-1", { state: "cooldown", failures: 1, cooldownUntil: 999 }],
      ["acc-2", { state: "healthy", failures: 0 }],
    ]);

    const router = new MatrixRouter();
    const decision = router.decide(accounts, healthSnapshot, ctx(0), policy);

    expect(decision?.target.accountId).toBe("acc-2");
    expect(decision?.target.model).toBe("m1");
    expect(decision?.reason).toBe("cooldown-skip");
  });

  it("dead skip: dead account is skipped", () => {
    const accounts: AccountNode[] = [
      {
        accountId: "acc-1",
        provider: "a",
        credential: cred,
        models: ["m1"],
        priority: 10,
      },
      {
        accountId: "acc-2",
        provider: "a",
        credential: cred,
        models: ["m1"],
        priority: 9,
      },
    ];

    const healthSnapshot = new Map<string, AccountHealth>([
      ["acc-1", { state: "dead", failures: 99 }],
      ["acc-2", { state: "healthy", failures: 0 }],
    ]);

    const router = new MatrixRouter();
    const decision = router.decide(accounts, healthSnapshot, ctx(0), policy);

    expect(decision?.target.accountId).toBe("acc-2");
  });

  it("maxAttempts: returns null when attemptIndex >= maxAttempts", () => {
    const accounts: AccountNode[] = [
      {
        accountId: "acc-1",
        provider: "a",
        credential: cred,
        models: ["m1"],
        priority: 1,
      },
    ];

    const router = new MatrixRouter();
    const decision = router.decide(accounts, new Map(), ctx(3), policy);
    expect(decision).toBeNull();
  });

  it("no repeat: already-tried (accountId, provider) is not selected again", () => {
    const accounts: AccountNode[] = [
      {
        accountId: "acc-1",
        provider: "a",
        credential: cred,
        models: ["m1"],
        priority: 10,
      },
      {
        accountId: "acc-2",
        provider: "a",
        credential: cred,
        models: ["m1"],
        priority: 9,
      },
    ];

    const router = new MatrixRouter();
    const decision = router.decide(
      accounts,
      new Map(),
      ctx(1, [{ accountId: "acc-1", provider: "a", model: "m-does-not-matter" }]),
      policy,
    );

    expect(decision?.target.accountId).toBe("acc-2");
    expect(decision?.reason).toBe("fallback");
  });
});

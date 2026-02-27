import { describe, expect, it } from "vitest";

import {
  CoreRetryOrchestrator,
} from "../../src/core/orchestrator/index.js";
import { InMemoryHealthRegistry } from "../../src/core/health/index.js";
import { MatrixRouter } from "../../src/core/routing/index.js";
import { InMemorySessionStore } from "../../src/core/session/index.js";

import type { AccountNode, FallbackPolicy } from "../../src/core/types/index.js";

const cred = {
  kind: "apiKey" as const,
  value: "x",
  addedAt: 1,
};

const accounts: AccountNode[] = [
  {
    accountId: "acc-1",
    provider: "a",
    credential: cred,
    models: ["m1"],
    priority: 30,
  },
  {
    accountId: "acc-2",
    provider: "a",
    credential: cred,
    models: ["m1"],
    priority: 20,
  },
  {
    accountId: "acc-3",
    provider: "a",
    credential: cred,
    models: ["m1"],
    priority: 10,
  },
];

describe("CoreRetryOrchestrator", () => {
  it("fallback sequence: acc-1 then acc-2 then acc-3 (with cooldown skip)", () => {
    const clock = () => 0;
    const policy: FallbackPolicy = {
      maxAttempts: 10,
      cooldownMs: 30_000,
      markDeadAfter: 99,
      allowProviderSwitch: true,
    };

    const orch = new CoreRetryOrchestrator(
      new MatrixRouter(),
      new InMemoryHealthRegistry(clock),
      new InMemorySessionStore(),
      policy,
    );

    const d1 = orch.onFailure("ses-1", "E_RATE_LIMIT", accounts);
    expect(d1?.target.accountId).toBe("acc-1");

    const d2 = orch.onFailure("ses-1", "E_RATE_LIMIT", accounts);
    expect(d2?.target.accountId).toBe("acc-2");
    expect(d2?.reason).toBe("cooldown-skip");

    const d3 = orch.onFailure("ses-1", "E_RATE_LIMIT", accounts);
    expect(d3?.target.accountId).toBe("acc-3");
    expect(d3?.reason).toBe("cooldown-skip");
  });

  it("terminates at maxAttempts returning null", () => {
    const clock = () => 0;
    const policy: FallbackPolicy = {
      maxAttempts: 3,
      cooldownMs: 30_000,
      markDeadAfter: 99,
      allowProviderSwitch: true,
    };

    const orch = new CoreRetryOrchestrator(
      new MatrixRouter(),
      new InMemoryHealthRegistry(clock),
      new InMemorySessionStore(),
      policy,
    );

    expect(orch.onFailure("ses-1", "E", accounts)?.target.accountId).toBe("acc-1");
    expect(orch.onFailure("ses-1", "E", accounts)?.target.accountId).toBe("acc-2");
    expect(orch.onFailure("ses-1", "E", accounts)?.target.accountId).toBe("acc-3");
    expect(orch.onFailure("ses-1", "E", accounts)).toBeNull();
  });
});

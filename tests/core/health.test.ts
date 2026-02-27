import { describe, expect, it } from "vitest";
import { InMemoryHealthRegistry } from "../../src/core/health/index.js";

describe("health registry", () => {
  it("transitions cooldown to healthy on get() after expiry", () => {
    let now = 1_000;
    const clock = () => now;
    const registry = new InMemoryHealthRegistry(clock);

    registry.markFailure("acc-1", "rate limited");
    registry.markCooldown("acc-1", 500);

    expect(registry.get("acc-1").state).toBe("cooldown");

    now += 500;
    const after = registry.get("acc-1");
    expect(after.state).toBe("healthy");
    expect(after.failures).toBe(1);
  });

  it("markFailure increments failures and stores reason/lastFailureAt", () => {
    let now = 42;
    const registry = new InMemoryHealthRegistry(() => now);

    registry.markFailure("acc-1", "oops");
    const first = registry.get("acc-1");
    expect(first.state).toBe("suspect");
    expect(first.failures).toBe(1);
    expect(first.reason).toBe("oops");
    expect(first.lastFailureAt).toBe(42);

    now = 100;
    registry.markFailure("acc-1", "still oops");
    const second = registry.get("acc-1");
    expect(second.failures).toBe(2);
    expect(second.reason).toBe("still oops");
    expect(second.lastFailureAt).toBe(100);
  });
});

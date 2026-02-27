import { describe, expect, it } from "vitest";
import {
  defaultFallbackPolicy,
  PolicyError,
  validateFallbackPolicy,
} from "../../src/core/policy/index.js";

describe("fallback policy", () => {
  it("validates the conservative default policy", () => {
    expect(() => validateFallbackPolicy(defaultFallbackPolicy)).not.toThrow();
  });

  it("rejects invalid maxAttempts values", () => {
    expect(() =>
      validateFallbackPolicy({
        ...defaultFallbackPolicy,
        maxAttempts: 0,
      }),
    ).toThrow(PolicyError);
  });

  it("rejects negative cooldownMs", () => {
    expect(() =>
      validateFallbackPolicy({
        ...defaultFallbackPolicy,
        cooldownMs: -1,
      }),
    ).toThrow(PolicyError);
  });

  it("rejects non-boolean allowProviderSwitch", () => {
    expect(() =>
      validateFallbackPolicy({
        ...defaultFallbackPolicy,
        allowProviderSwitch: ("yes" as unknown) as boolean,
      }),
    ).toThrow(PolicyError);
  });

  it("does not mutate the provided policy object", () => {
    const policy = { ...defaultFallbackPolicy };
    const snapshot = { ...policy };

    validateFallbackPolicy(policy);

    expect(policy).toEqual(snapshot);
  });
});

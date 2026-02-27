import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { FsCredentialVault, VaultCorruptError } from "../../src/core/vault/index.js";
import type { AccountNode } from "../../src/core/types/index.js";

async function withTempDir<T>(fn: (dir: string) => Promise<T>): Promise<T> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "opencode-vault-"));
  try {
    return await fn(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

describe("vault (fs)", () => {
  it("load throws VaultCorruptError for invalid JSON", async () => {
    await withTempDir(async (dir) => {
      await fs.writeFile(path.join(dir, "multi-fallback.json"), "{not-json", "utf8");
      const vault = new FsCredentialVault({ baseDir: dir });
      await expect(vault.load()).rejects.toBeInstanceOf(VaultCorruptError);
    });
  });

  it("upsert replaces duplicates by accountId", async () => {
    await withTempDir(async (dir) => {
      const vault = new FsCredentialVault({ baseDir: dir });

      const base: Omit<AccountNode, "credential"> = {
        accountId: "acc-1",
        provider: "p1",
        models: ["m1"],
      };

      await vault.upsertAccount({
        ...base,
        credential: { kind: "apiKey", value: "v1", addedAt: Date.now() },
      });
      await vault.upsertAccount({
        ...base,
        credential: { kind: "apiKey", value: "v2", addedAt: Date.now() },
      });

      const list = await vault.listAccounts();
      expect(list).toHaveLength(1);
      expect(list[0]?.credential.value).toBe("v2");

      const got = await vault.getAccount("acc-1");
      expect(got?.credential.value).toBe("v2");
    });
  });

  it("save writes 0600 on POSIX (best effort)", async () => {
    if (process.platform === "win32") {
      return;
    }

    await withTempDir(async (dir) => {
      const vault = new FsCredentialVault({ baseDir: dir });
      await vault.save({ version: 1, accounts: [] });
      const st = await fs.stat(path.join(dir, "multi-fallback.json"));
      expect(st.mode & 0o777).toBe(0o600);
    });
  });

  it("save rejects unsupported schema version", async () => {
    await withTempDir(async (dir) => {
      const vault = new FsCredentialVault({ baseDir: dir });
      await expect(vault.save({ version: 2, accounts: [] } as any)).rejects.toBeInstanceOf(VaultCorruptError);
    });
  });

  it("save rejects duplicate accountId", async () => {
    await withTempDir(async (dir) => {
      const vault = new FsCredentialVault({ baseDir: dir });
      await expect(
        vault.save({ version: 1, accounts: [{ accountId: "a" }, { accountId: "a" }] } as any),
      ).rejects.toBeInstanceOf(VaultCorruptError);
    });
  });
});

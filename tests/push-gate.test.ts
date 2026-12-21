import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const hooks = resolve(".githooks");
const gitLocalEnv = execFileSync("git", ["rev-parse", "--local-env-vars"], {
  encoding: "utf8",
})
  .trim()
  .split("\n");
const checks = "run lint\nrun typecheck\nrun format:check\ntest\n";

let root: string;
let repo: string;
let remote: string;
let log: string;
let env: NodeJS.ProcessEnv;

function run(command: string, args: string[]) {
  return spawnSync(command, args, { cwd: repo, env, encoding: "utf8" });
}

function git(...args: string[]) {
  const result = run("git", args);
  if (result.status !== 0)
    throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
  return result.stdout.trim();
}

function commit(path: string, contents: string) {
  writeFileSync(join(repo, path), contents);
  git("add", path);
  git("commit", "-qm", `Update ${path}`);
  return git("rev-parse", "HEAD");
}

function verify() {
  return run("sh", [".githooks/verify-push"]);
}

function push() {
  return run("git", ["push", "--quiet", remote, "HEAD:refs/heads/main"]);
}

function remoteHead() {
  return git("--git-dir", remote, "rev-parse", "refs/heads/main");
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "crono-push-gate-"));
  repo = join(root, "work");
  remote = join(root, "remote");
  log = join(root, "checks.log");
  const bin = join(root, "bin");
  mkdirSync(repo);
  mkdirSync(bin);
  writeFileSync(log, "");
  env = { ...process.env };
  // A hook in a linked worktree may export GIT_DIR for its own repository.
  for (const key of gitLocalEnv) delete env[key];
  Object.assign(env, {
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
    PATH: `${bin}:${process.env.PATH}`,
    CHECK_LOG: log,
  });
  writeFileSync(
    join(bin, "npm"),
    '#!/bin/sh\nprintf "%s\\n" "$*" >> "$CHECK_LOG"\n[ "$*" != "${FAIL_CHECK:-}" ]\n',
    { mode: 0o755 },
  );
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Push gate test");
  git("config", "user.email", "gate@example.test");
  git("init", "-q", "--bare", remote);
  cpSync(hooks, join(repo, ".githooks"), { recursive: true });
  git("add", ".githooks");
  commit("app.ts", "export const value = 1;\n");
  // Set up the initial remote tip before installing the project's hook.
  git("push", "--quiet", remote, "HEAD:refs/heads/main");
  git("config", "core.hooksPath", ".githooks");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("local push verification", () => {
  it("reuses passing checks after the transport fails and rejects a different commit", () => {
    const previous = remoteHead();
    const tested = commit("app.ts", "export const value = 2;\n");
    const receiver = join(remote, "hooks", "pre-receive");
    writeFileSync(
      receiver,
      '#!/bin/sh\necho "simulated transport failure" >&2\nexit 1\n',
      {
        mode: 0o755,
      },
    );

    const verified = verify();
    expect(verified.status).toBe(0);
    expect(verified.stdout).toContain(tested);
    expect(verified.stderr).toBe("");
    const failed = push();
    expect(failed.status).toBe(1);
    expect(failed.stdout).toBe("");
    expect(failed.stderr).toContain("simulated transport failure");
    expect(remoteHead()).toBe(previous);
    expect(readFileSync(log, "utf8")).toBe(checks);

    rmSync(receiver);
    const retried = push();
    expect(retried.status).toBe(0);
    expect(retried.stdout).toBe("");
    expect(retried.stderr).toBe("");
    expect(remoteHead()).toBe(tested);
    expect(readFileSync(log, "utf8")).toBe(checks);

    const untested = commit("app.ts", "export const value = 3;\n");
    const rejected = push();
    expect(rejected.status).toBe(1);
    expect(rejected.stdout).toBe("");
    expect(rejected.stderr).toContain(untested);
    expect(rejected.stderr).toContain("npm run verify:push");
    expect(remoteHead()).toBe(tested);
    expect(readFileSync(log, "utf8")).toBe(checks);
  });

  it("invalidates a previous receipt when re-verification fails", () => {
    const previous = remoteHead();
    const tested = commit("app.ts", "export const value = 2;\n");
    const verified = verify();
    expect(verified.status).toBe(0);
    expect(verified.stdout).toContain(tested);
    expect(verified.stderr).toBe("");

    env.FAIL_CHECK = "run typecheck";
    const failed = verify();
    expect(failed.status).toBe(1);
    expect(failed.stdout).toBe("");
    expect(failed.stderr).toBe("");
    expect(readFileSync(log, "utf8")).toBe(
      checks + "run lint\nrun typecheck\n",
    );

    const rejected = push();
    expect(rejected.status).toBe(1);
    expect(rejected.stdout).toBe("");
    expect(rejected.stderr).toContain(tested);
    expect(rejected.stderr).toContain("npm run verify:push");
    expect(remoteHead()).toBe(previous);
  });

  it("does not verify a dirty checkout or register a failed check", () => {
    const previous = remoteHead();
    commit("app.ts", "export const value = 2;\n");
    writeFileSync(join(repo, "draft.ts"), "export const draft = true;\n");
    const dirty = verify();
    expect(dirty.status).toBe(1);
    expect(dirty.stdout).toBe("");
    expect(dirty.stderr).toContain("clean worktree");
    expect(readFileSync(log, "utf8")).toBe("");
    rmSync(join(repo, "draft.ts"));

    env.FAIL_CHECK = "run typecheck";
    const failed = verify();
    expect(failed.status).toBe(1);
    expect(failed.stdout).toBe("");
    expect(failed.stderr).toBe("");
    const rejected = push();
    expect(rejected.status).toBe(1);
    expect(rejected.stdout).toBe("");
    expect(rejected.stderr).toContain("npm run verify:push");
    expect(remoteHead()).toBe(previous);
    expect(readFileSync(log, "utf8")).toBe("run lint\nrun typecheck\n");
  });

  it("rejects hidden tracked changes instead of certifying the committed bytes", () => {
    const previous = remoteHead();
    const tested = commit("app.ts", "export const value = 2;\n");
    writeFileSync(
      join(root, "bin", "npm"),
      '#!/bin/sh\nif [ "$*" = test ]; then grep -Fxq "export const value = 1;" app.ts; fi\n',
      { mode: 0o755 },
    );
    expect(verify().status).toBe(1);
    git("update-index", "--assume-unchanged", "app.ts");
    writeFileSync(join(repo, "app.ts"), "export const value = 1;\n");
    expect(git("status", "--porcelain")).toBe("");
    const hidden = verify();
    expect(hidden.status).toBe(1);
    expect(hidden.stdout).toBe("");
    expect(hidden.stderr).toContain("hidden tracked files");

    git("update-index", "--no-assume-unchanged", "app.ts");
    git("checkout", "--", "app.ts");
    const rejected = push();
    expect(rejected.status).toBe(1);
    expect(rejected.stdout).toBe("");
    expect(rejected.stderr).toContain(`${tested} has no local verification`);
    expect(remoteHead()).toBe(previous);
  });

  it.each(["name", "url"])(
    "keeps the format-only check for a new Markdown branch pushed to origin by %s",
    (destination) => {
      const previous = remoteHead();
      git("remote", "add", "origin", remote);
      git("update-ref", "refs/remotes/origin/main", previous);
      const doc = commit("GUIDE.md", "# Crono\n");
      const result = run("git", [
        "push",
        "--quiet",
        destination === "name" ? "origin" : remote,
        "HEAD:refs/heads/docs-only",
      ]);
      expect(result.status).toBe(0);
      expect(result.stdout.trim()).toBe(
        "pre-push: solo documentos; se revisa el formato y nada más.",
      );
      expect(result.stderr).toBe("");
      expect(readFileSync(log, "utf8")).toBe("run format:check\n");
      expect(
        git("--git-dir", remote, "rev-parse", "refs/heads/docs-only"),
      ).toBe(doc);
      expect(remoteHead()).toBe(previous);
    },
  );

  describe("npm run verify", () => {
    const fullChecks =
      "run lint\nrun typecheck\nrun format:check\nrun knip\nrun docs:check\nrun test:coverage\nrun build\naudit --omit=dev\n";

    function fullVerify() {
      return run("node", ["scripts/verify-local.mjs"]);
    }

    function hasMergeReceipt(sha: string) {
      return existsSync(join(repo, ".git", "merge-verification", sha));
    }

    beforeEach(() => {
      mkdirSync(join(repo, "scripts"));
      cpSync(
        resolve("scripts/verify-local.mjs"),
        join(repo, "scripts", "verify-local.mjs"),
      );
      git("add", "scripts");
      git("commit", "-qm", "Add verify script");
    });

    it("leaves the push receipt so the same commit is not tested twice", () => {
      const tested = commit("app.ts", "export const value = 2;\n");
      const verified = fullVerify();
      expect(verified.status).toBe(0);
      expect(verified.stdout).toContain(`verify:push: verified ${tested}`);
      const pushed = push();
      expect(pushed.status).toBe(0);
      expect(pushed.stderr).toBe("");
      expect(remoteHead()).toBe(tested);
      expect(readFileSync(log, "utf8")).toBe(fullChecks);
    });

    it("leaves a merge receipt that every worktree sees", () => {
      const tested = commit("app.ts", "export const value = 2;\n");
      const worktree = join(root, "linked");
      git("worktree", "add", "-q", "--detach", worktree);
      const verified = spawnSync("node", ["scripts/verify-local.mjs"], {
        cwd: worktree,
        env,
        encoding: "utf8",
      });
      expect(verified.status).toBe(0);
      expect(hasMergeReceipt(tested)).toBe(true);
    });

    it("leaves no merge receipt from the shorter push check", () => {
      const tested = commit("app.ts", "export const value = 2;\n");
      expect(verify().status).toBe(0);
      expect(hasMergeReceipt(tested)).toBe(false);
    });

    it("removes an earlier merge receipt when it fails", () => {
      const tested = commit("app.ts", "export const value = 2;\n");
      expect(fullVerify().status).toBe(0);
      expect(hasMergeReceipt(tested)).toBe(true);
      env.FAIL_CHECK = "run build";
      expect(fullVerify().status).toBe(1);
      expect(hasMergeReceipt(tested)).toBe(false);
    });

    it("removes an earlier receipt when it fails", () => {
      const previous = remoteHead();
      commit("app.ts", "export const value = 2;\n");
      expect(verify().status).toBe(0);
      env.FAIL_CHECK = "run build";
      const failed = fullVerify();
      expect(failed.status).toBe(1);
      expect(failed.stdout).not.toContain("verify:push: verified");
      const rejected = push();
      expect(rejected.status).toBe(1);
      expect(rejected.stderr).toContain("npm run verify:push");
      expect(remoteHead()).toBe(previous);
    });

    it("leaves no receipt for a dirty checkout", () => {
      const previous = remoteHead();
      commit("app.ts", "export const value = 2;\n");
      writeFileSync(join(repo, "draft.ts"), "export const draft = true;\n");
      const dirty = fullVerify();
      expect(dirty.status).toBe(1);
      expect(dirty.stdout).not.toContain("verify:push: verified");
      rmSync(join(repo, "draft.ts"));
      expect(push().status).toBe(1);
      expect(remoteHead()).toBe(previous);
    });
  });

  it("keeps the format-only check for a Markdown update to an existing ref", () => {
    const doc = commit("README.md", "# Crono\n");
    const result = push();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("solo documentos");
    expect(result.stderr).toBe("");
    expect(remoteHead()).toBe(doc);
    expect(readFileSync(log, "utf8")).toBe("run format:check\n");
  });
});

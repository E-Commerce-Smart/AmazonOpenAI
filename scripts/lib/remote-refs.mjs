// Owner: wadea — keeps the remote-tracking branches of a clone healthy, so `npm run sync` never fails on them.
//
// The problem it solves (Windows and macOS have a case-insensitive disk): if GitHub once had a branch `Taimaa` and
// now has `taimaa/products-fix`, git cannot store both (`origin/Taimaa` is a file, `origin/taimaa/` must be a folder),
// and every `git fetch` fails with "unable to create directory for .git/logs/refs/remotes/origin/...".
// Git's own `remote prune` does not always remove the old one, so we delete the stale refs ourselves.
import { rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const REMOTE_PREFIX = 'refs/remotes/origin/';
const HEAD_REF = `${REMOTE_PREFIX}HEAD`;

/** The local `refs/remotes/origin/...` refs whose branch no longer exists on the remote. */
export function findStaleRefs(localRefs, remoteBranches) {
  const existing = new Set(remoteBranches);
  return localRefs.filter((ref) => ref !== HEAD_REF && ref.startsWith(REMOTE_PREFIX) && !existing.has(ref.slice(REMOTE_PREFIX.length)));
}

/** Pairs like ['Taimaa', 'taimaa/fix']: a branch named exactly like the folder part of another one, except for upper/lower case. */
export function findCaseClashes(remoteBranches) {
  const clashes = [];
  for (const name of remoteBranches) {
    for (const other of remoteBranches) {
      if (other !== name && other.toLowerCase().startsWith(`${name.toLowerCase()}/`)) clashes.push([name, other]);
    }
  }
  return clashes;
}

const lines = (text) => text.split('\n').map((line) => line.trim()).filter(Boolean);

/** Deletes stale remote-tracking refs (and their logs). Returns what it did; does nothing when offline. */
export function healRemoteRefs({ tryGit, root }) {
  const remoteOutput = tryGit('ls-remote', '--heads', 'origin');
  if (!remoteOutput) return { removed: [], clashes: [], skipped: true };

  const remoteBranches = lines(remoteOutput).map((line) => line.split(/\s+/)[1]).filter((ref) => ref?.startsWith('refs/heads/')).map((ref) => ref.slice('refs/heads/'.length));
  const localRefs = lines(tryGit('for-each-ref', '--format=%(refname)', 'refs/remotes/origin'));
  const stale = findStaleRefs(localRefs, remoteBranches);

  const gitDir = resolve(root, tryGit('rev-parse', '--git-common-dir') || '.git');
  for (const ref of stale) {
    tryGit('update-ref', '-d', ref);
    rmSync(join(gitDir, 'logs', ref), { force: true });
  }
  return { removed: stale, clashes: findCaseClashes(remoteBranches), skipped: false };
}

/** Prints what healRemoteRefs found, in plain words. */
export function reportHeal(result) {
  for (const ref of result.removed) console.log(`   cleaned old remote branch reference: ${ref.slice(REMOTE_PREFIX.length)}`);
  for (const [name, other] of result.clashes) {
    console.error(`\n⚠ GitHub has the branch "${name}" AND "${other}". Windows/macOS cannot store both (they differ only by upper/lower case).`);
    console.error(`  Ask Wadea to delete the branch "${name}" on GitHub, then run this command again.`);
  }
}

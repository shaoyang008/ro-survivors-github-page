// PostgreSQL JSONB may reorder object properties. Array order is progress.
export async function progressDigest(data) {
  const json = JSON.stringify(data, (_, value) => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]));
  });
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(json));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}

export function sameProgress(left, right) {
  return left.size === right.size && [...left].every(([key, value]) => right.get(key) === value);
}

// Only an acknowledged snapshot from this lease can supply the omitted
// account block. lastLocal also tracks attempted writes, so it is not a base.
export function runCheckpoint(confirmed, {owner, lease, revision, entries, save}) {
  if (!owner || !lease || !revision || confirmed?.owner !== owner || confirmed.lease !== lease ||
      confirmed.revision !== revision) return null;
  const account = "ro-survivors.account.v1";
  if (!entries.has(account) || !save.data[account] || !Array.isArray(save.data["ro-survivors.characters.v1"]) ||
      save.data["ro-survivors.characters.v1"].some(hero =>
        ["inventory", "kafra", "dust", "cards", "materials", "jewels", "unlocks"].some(key => Object.hasOwn(hero, key)))) {
    return null;
  }
  // A removed run can be a settlement. Keep that whole transaction intact.
  for (const key of confirmed.entries.keys()) if (!entries.has(key)) return null;
  let changedRun = false;
  for (const [key, value] of entries) {
    if (value === confirmed.entries.get(key)) continue;
    if (!key.startsWith("ro-survivors.run.v1.")) return null;
    changedRun = true;
  }
  if (!changedRun) return null;
  const data = {...save.data};
  delete data[account];
  // Never send a truncated v1 save, even to an older server after rollback.
  return {format: "ro-survivors-run-v1", body: {...save, data}};
}

// Allow a short burst of sales, upgrades or drops. Sustained play uses 30
// writes/minute, leaving room under the 48/minute limit for handoff and exit.
export function createCheckpointBudget() {
  const interval = 2000;
  const capacity = 8 * interval;
  // Drops and level-ups inside a run are only a resumable snapshot until it is
  // settled. Each upload carries all pending drops, so they wait for each other.
  const runInterval = 10000;
  let credit = capacity, updated = 0, lastSent = -Infinity;
  function refill(now) {
    credit = Math.min(capacity, credit + Math.max(0, now - updated));
    updated = now;
  }
  return {
    delay(now) {
      refill(now);
      return Math.max(0, interval - credit);
    },
    runDelay(now) {
      return Math.max(0, lastSent + runInterval - now);
    },
    sent(now) {
      refill(now);
      credit = Math.max(0, credit - interval);
      lastSent = now;
    },
  };
}

// Not bound to the play lease: a phone that was away past its expiry gets a
// new one, and must still recognise the save it uploaded just before.
export function uploadReceipt({owner, revision, uploadId, digest}) {
  return progressDigest([owner, revision ?? null, uploadId, digest]);
}

// Only a fresh read of an exact attempted write can establish a new base. An
// unanswered upload can still arrive after the next one was sent, so every
// attempt since the last confirmed version counts.
// A history restore replays a complete save, upload ID included, under a new
// revision. copies() lists the history revisions that hold the upload ID.
export async function recoverUpload({owner, base, receipts, cloud, copies}) {
  if (!receipts.length || !cloud?.uploadId || !cloud.revision || !cloud.digest ||
      cloud.revision === base?.revision || (base && base.owner !== owner)) return null;
  const {revision, uploadId, digest} = cloud;
  if (!receipts.includes(await uploadReceipt({owner, revision: base?.revision, uploadId, digest}))) return null;
  // A device handoff also files the current revision in history. Any other
  // revision holding this upload means the cloud was rolled back to it.
  const replayed = (await copies(uploadId)).some(copy => copy.revision !== revision);
  return replayed ? null : {owner, revision, digest};
}

export function reconcileProgress({owner, base, local, cloud, hasLocal, legacy = false}) {
  if (!cloud) {
    if (!hasLocal) return "idle";
    // An existing account whose last cloud save disappeared is not a first upload.
    return base ? "missing" : "upload";
  }
  if (local === cloud.digest) return "adopt";
  // Only an unchanged, verified cloud version can accept local changes.
  // The old shared slot could also have been edited by a guest.
  if (hasLocal && !legacy && base?.owner === owner &&
      base.revision === cloud.revision && base.digest === cloud.digest) return "upload";
  return "restore";
}

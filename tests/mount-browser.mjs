import assert from "node:assert/strict";

// Knights and Crusaders ride their Peco once they take the first talent of
// their first tree (騎乘術 / 神聖大嘴鳥), and the riding sprites load.
export async function verifyMount(page) {
  const report = await page.evaluate(async () => {
    const t = window.__roTest, check = (ok, message) => { if (!ok) throw Error(message); };
    const out = {};
    for (const job of ["knight", "crusader"]) {
      const id = `${job}.0.p0`;
      check(t.It[id], `${id} is missing from the talent tree`);
      const plain = t.make(job, `mount-plain-${job}`);
      check(t.Cn(plain) === job, `A ${job} without ${id} rides a Peco`);
      const rider = t.make(job, `mount-${job}`);
      rider.talents[id] = 1; t.io(rider);
      const saved = t.st(`mount-${job}`);
      check(t.Cn(saved) === `${job}_peco`, `Taking ${id} does not put the ${job} on a Peco`);
      const sheets = await t.Ta(t.Cn(saved), saved.look, t.Qs(saved));
      check(sheets.body?.actions?.idle, `The ${job} riding sprite does not load`);
      out[job] = t.Cn(saved);
    }
    return out;
  });
  assert.deepEqual(report, { knight: "knight_peco", crusader: "crusader_peco" });
  report.shield = await page.evaluate(async () => {
    const t = window.__roTest, check = (ok, message) => { if (!ok) throw Error(message); };
    const look = { gender: "m", hair: 1, hairColor: 0, cloth: 0 }, equip = { shield: 2101 };
    const shieldAt = (sheets, dir) => {
      const layer = t.RE(sheets, "ready", dir, 0, 0).layers.find(l => l.role.startsWith("shield"));
      return layer && [layer.x, layer.y];
    };
    const out = {};
    for (const job of ["knight", "crusader"]) {
      const plain = await t.Ta(job, look, equip), ride = await t.Ta(`${job}_peco`, look, equip);
      check(!plain.shieldBase, `A ${job} on foot moves its shield`);
      check(ride.shieldBase, `A ${job} on a Peco does not know where its borrowed shield sat`);
      out[job] = [0, 3].map(dir => {
        check(String(shieldAt(plain, dir)) === "0,0", `A ${job} on foot draws its shield away from the body`);
        return shieldAt(ride, dir);
      });
    }
    return out;
  });
  // A Peco rider borrows the shield drawn for the job on foot. It moves with
  // the rider, by how far the rider's anchor sits from the body on foot.
  assert.deepEqual(report.shield, { knight: [[2, -21], [8, -21]], crusader: [[11, -25], [13, -19]] });
  return report;
}

// The friend code: makeCode() from index.html, run against a small stand-in for Firestore.
//   node --test tests/code.test.mjs        PAGE=<old index.html> to see it fail on the old page
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const page = fs.readFileSync(process.env.PAGE || new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const src = page.match(/ {4}function makeCode\(F, db, uid\) \{\n[\s\S]*?\n {4}\}\n/)[0];
const LETTERS = page.match(/var LETTERS = '([A-Z]+)'/)[1];

// docs: 'profiles/u1' -> data. The rules that matter here: a code never changes once set, and a taken code is refused.
function world({ twice = 0, taken = 0 } = {}) {
  const docs = { 'profiles/u1': { name: 'Sam' } }, sent = [];
  const refuse = () => { const e = new Error('Missing or insufficient permissions.'); e.code = 'permission-denied'; return e; };
  const apply = ops => {
    for (const [k, v] of ops) {
      if (k.startsWith('profiles/') && docs[k].code) throw refuse();
      if (k.startsWith('codes/') && docs[k]) throw refuse();
    }
    for (const [k, v] of ops) docs[k] = { ...docs[k], ...v };
  };
  const F = {
    doc: (db, a, b) => a + '/' + b,
    serverTimestamp: () => 1,
    getDoc: async k => ({ exists: () => !!docs[k], data: () => docs[k] }),
    writeBatch: () => {
      const ops = [];
      return {
        update: (k, v) => ops.push([k, v]), set: (k, v) => ops.push([k, v]),
        commit: async () => {
          sent.push(ops);
          if (taken-- > 0) throw refuse();
          apply(ops);
          if (twice-- > 0) apply(ops); // the same request again: the page only hears the second answer
        },
      };
    },
  };
  const fr = { me: {} };
  const makeCode = new Function('LETTERS', 'fr', src + '\nreturn makeCode;')(LETTERS, fr);
  return { docs, sent, fr, run: () => makeCode(F, {}, 'u1') };
}
const codes = w => Object.keys(w.docs).filter(k => k.startsWith('codes/')).map(k => k.slice(6));

test('a new code is made once', async () => {
  const w = world(), c = await w.run();
  assert.match(c, /^[A-HJ-NP-Z]{6}$/);
  assert.deepEqual(codes(w), [c]);
  assert.equal(w.sent.length, 1);
});
test('the write lands but Safari sends it twice and the second is refused: the code that landed is used', async () => {
  const w = world({ twice: 1 }), c = await w.run();
  assert.equal(c, w.docs['profiles/u1'].code);
  assert.equal(w.fr.me.code, c);
  assert.deepEqual(codes(w), [c]);
});
test('a taken code: another one is picked', async () => {
  const w = world({ taken: 2 }), c = await w.run();
  assert.equal(w.sent.length, 3);
  assert.equal(c, w.docs['profiles/u1'].code);
});
test('refused every time: gives up after 5', async () => {
  const w = world({ taken: 99 });
  await assert.rejects(w.run(), /permissions/);
  assert.equal(w.sent.length, 5);
});

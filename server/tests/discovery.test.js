// Guard: Node's test runner auto-runs any file named *-test.js / *_test.js / test-*.js / test.js,
// wherever it lives. A helper script with such a name once got executed by `npm test` (and failed
// without a running server). This test fails if that ever happens again.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const AUTO = /(\.test|-test|_test)\.(c|m)?js$|^test-.*\.(c|m)?js$|^test\.(c|m)?js$/;

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const full = path.join(dir, e.name);
    e.isDirectory() ? walk(full, out) : out.push(full);
  }
  return out;
}

test("only files inside tests/ can be auto-discovered as tests", () => {
  const root = path.join(__dirname, "..");
  const stray = walk(root)
    .filter((f) => AUTO.test(path.basename(f)))
    .filter((f) => !path.relative(root, f).startsWith("tests" + path.sep));
  assert.deepEqual(stray.map((f) => path.relative(root, f)), [], "rename these so `npm test` doesn't run them");
});

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ledger = fileURLToPath(new URL('./claude-ledger.mjs', import.meta.url));
const start = Date.parse('2020-01-01T00:00:00Z');

function report(t, transcripts, ...args) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-ledger-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const project = path.join(dir, 'fixture');
  fs.mkdirSync(project);
  for (const [session, title, calls] of transcripts) {
    const entries = [{ type: 'custom-title', customTitle: title }];
    for (const [minutes, usage, model = 'claude-opus-5-5'] of calls) {
      entries.push({
        type: 'assistant',
        timestamp: new Date(start + minutes * 60_000).toISOString(),
        sessionId: session,
        cwd: '/fixture',
        requestId: `${session}-${minutes}`,
        message: { model, usage },
      });
    }
    fs.writeFileSync(path.join(project, `${session}.jsonl`), entries.map((entry) => JSON.stringify(entry)).join('\n'));
  }
  return execFileSync(process.execPath, [ledger, '--dir', dir, '--since', '2020-01-01', ...args], { encoding: 'utf8' });
}

const cached = { cache_read_input_tokens: 100_000 };
const cold = { cache_creation: { ephemeral_1h_input_tokens: 100_000 }, input_tokens: 50_000, output_tokens: 1_000 };

test('ranks cold resumes by cache-write spend, not total call cost', (t) => {
  const text = report(t, [
    ['a', 'Repeated cold resumes', [[0, cold], [61, cold], [122, cold], [183, cached], [184, cold]]],
    ['b', 'Expensive output', [[0, cached], [61, { cache_creation: { ephemeral_1h_input_tokens: 50_000 }, output_tokens: 100_000 }]]],
    ['c', 'Unpriced model', [[0, cached], [61, cold, 'unknown-model']]],
  ], '--top', '1');
  assert.match(text, /Cold resumes after a >1h gap\s+\$2\.00 cache writes\s+\$4\.44 total \(4 calls\)/);
  const [, table] = text.split('Cold-resume sessions by priced cache-write spend\n');
  const rows = table.split('\n\n')[0];
  assert.match(rows, /\$1\.60\s+\$2\.04\s+2\s+2\s+150,000\s+fixture\s+Repeated cold resumes/);
  assert.doesNotMatch(rows, /Expensive output/);
  assert.match(text, /Cold-resume costs exclude unpriced calls \(1\)/);
});

test('counts a resume as cold when it writes more than it reads from the cache', (t) => {
  // 48k tokens: a system prompt and tool definitions that another session kept cached.
  const prefixCached = { cache_read_input_tokens: 48_000, cache_creation: { ephemeral_1h_input_tokens: 150_000 } };
  // A long gap with the conversation still cached, plus a small new turn.
  const stillWarm = { cache_read_input_tokens: 150_000, cache_creation: { ephemeral_1h_input_tokens: 10_000 } };
  const text = report(t, [
    ['resumed', 'Resumed with a cached prefix', [[0, cached], [90, prefixCached]]],
    ['warm', 'Long gap, cache still warm', [[0, cached], [90, stillWarm]]],
  ]);
  assert.match(text, /\$1\.20 cache writes\s+\$1\.21 total \(1 calls\)/);
  assert.match(text, /Resumed with a cached prefix/);
  const [, table] = text.split('Cold-resume sessions by priced cache-write spend\n');
  assert.doesNotMatch(table.split('\n\n')[0], /Long gap, cache still warm/);
});

test('omits the table when no cold resume crosses the idle threshold', (t) => {
  const text = report(t, [['warm', 'No qualifying resume', [[0, cold], [60, cold], [121, cached]]]]);
  assert.match(text, /\$0\.00 cache writes\s+\$0\.00 total \(0 calls\)/);
  assert.doesNotMatch(text, /Cold-resume sessions by priced cache-write spend/);
});

#!/usr/bin/env node
// Builds a ledger of Claude Code API calls from local transcripts and reports where the spend goes.
// One row is one API request to the model. Nothing leaves this machine.
//
//   node agents/claude/scripts/claude-ledger.mjs [--days 7] [--since 2026-12-01] [--budget 300] [--csv out.csv] [--top 10]
//   node agents/claude/scripts/claude-ledger.mjs --period [--summary file.json]
//
// --top N limits the rows of both the cold-resume table and the top-sessions table (default 10).
// --period reports the current budget period from claude-ledger-budget.json. With --summary it writes
// only a small JSON summary for the status line, and prints nothing.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = parseArgs(process.argv.slice(2));
process.stdout.on('error', (e) => process.exit(e.code === 'EPIPE' ? 0 : 1)); // allow piping into head
const projectsDir = args.dir ?? path.join(os.homedir(), '.claude', 'projects');
const rates = JSON.parse(fs.readFileSync(new URL('./claude-ledger-rates.json', import.meta.url), 'utf8'));
const budgetConfig = readJson(new URL('./claude-ledger-budget.json', import.meta.url)) ?? {};
const now = Date.now();
const periodDays = 7; // budget periods are weekly
const since = args.period
  ? periodStart(now, budgetConfig.periodStartWeekday ?? 1)
  : args.since ? Date.parse(args.since) : now - Number(args.days ?? 7) * 86400e3;
const budget = Number(args.budget ?? budgetConfig.budgetUSD ?? 0) || null;
const DEEP_CALL = 50;
const BIG_CONTEXT = 200_000;

// A forked or resumed session copies its parent's history into a new transcript, so one API call
// can appear in several files. Count each request once, in the first transcript that holds it.
const counted = new Set();
const rows = [];
for (const file of transcripts(projectsDir, since)) {
  for (const r of readTranscript(file, since)) {
    if (counted.has(r.key)) continue;
    counted.add(r.key);
    rows.push(r);
  }
}
rows.sort((a, b) => a.ts - b.ts);

if (args.summary) {
  writeSummary(args.summary, rows);
} else {
  if (args.csv) writeCsv(args.csv, rows);
  report(rows);
}

// Start of the current period: midnight local time on the configured weekday.
function periodStart(ms, weekday) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() - weekday + 7) % 7));
  return d.getTime();
}

function writeSummary(file, rows) {
  const spent = sum(rows, 'cost');
  // Unpriced calls make spend a lower bound, so budget usage and pace would be misleading.
  const unpricedCalls = rows.filter((row) => !row.priced).length;
  const elapsed = Math.min(1, (now - since) / (periodDays * 86400e3));
  const summary = {
    updatedAt: new Date(now).toISOString(),
    periodStart: new Date(since).toISOString(),
    periodDays,
    elapsed,
    spent,
    unpricedCalls,
    budget,
    used: budget && !unpricedCalls ? spent / budget : null,
    // Pace compares spend with a straight line from zero to the budget. Early in a period it is noise.
    pace: budget && !unpricedCalls && elapsed >= 0.07 ? spent / budget / elapsed : null,
  };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(temp, JSON.stringify(summary) + '\n');
    fs.renameSync(temp, file);
  } finally {
    fs.rmSync(temp, { force: true });
  }
}

// ---------------------------------------------------------------- reading

function* transcripts(dir, minMtime) {
  for (const project of safeReaddir(dir)) {
    const projectDir = path.join(dir, project);
    for (const entry of safeReaddir(projectDir)) {
      const full = path.join(projectDir, entry);
      if (entry.endsWith('.jsonl') && fs.statSync(full).mtimeMs >= minMtime) yield { file: full, kind: 'main' };
      const subDir = path.join(full, 'subagents');
      if (!entry.endsWith('.jsonl') && fs.existsSync(subDir)) {
        for (const sub of safeReaddir(subDir)) {
          const subFile = path.join(subDir, sub);
          if (sub.endsWith('.jsonl') && fs.statSync(subFile).mtimeMs >= minMtime) yield { file: subFile, kind: 'subagent' };
        }
      }
    }
  }
}

function readTranscript({ file, kind }, minTs) {
  const meta = kind === 'subagent' ? readJson(file.replace(/\.jsonl$/, '.meta.json')) : null;
  const seen = new Set();
  const out = [];
  let title = '';
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line) continue;
    let e;
    try { e = JSON.parse(line); } catch { continue; }
    if (e.type === 'custom-title') title = e.customTitle ?? title;
    if (e.type !== 'assistant' || !e.message?.usage || e.message.model === '<synthetic>') continue;
    const key = e.requestId ?? e.message.id;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ key, ...toRow(e, kind, meta) });
  }
  // Call index and idle gap are properties of the transcript, so compute them before the time filter.
  out.sort((a, b) => a.ts - b.ts);
  out.forEach((r, i) => {
    r.callIndex = i + 1;
    r.gapMin = i ? (r.ts - out[i - 1].ts) / 60e3 : 0;
    // A resumed call rarely reads zero: the system prompt and tool definitions are shared with other
    // sessions and often stay cached. Writing more than it reads means the conversation was rewritten.
    r.cold = i > 0 && r.cacheWrite5m + r.cacheWrite1h > r.cacheRead;
    r.title = title;
  });
  return out.filter((r) => r.ts >= minTs);
}

function toRow(e, kind, meta) {
  const u = e.message.usage;
  const split = u.cache_creation ?? {};
  let w5 = split.ephemeral_5m_input_tokens ?? 0;
  let w1h = split.ephemeral_1h_input_tokens ?? 0;
  const unsplit = (u.cache_creation_input_tokens ?? 0) - w5 - w1h;
  if (unsplit > 0) (kind === 'subagent' ? (w5 += unsplit) : (w1h += unsplit));
  const row = {
    ts: Date.parse(e.timestamp),
    session: e.sessionId,
    project: projectName(e.cwd),
    branch: e.gitBranch ?? '',
    ticket: (e.gitBranch ?? '').match(/[A-Z][A-Z0-9]+-\d+/)?.[0] ?? '',
    kind,
    agentType: meta?.agentType ?? '',
    model: e.message.model,
    input: u.input_tokens ?? 0,
    output: u.output_tokens ?? 0,
    thinking: u.output_tokens_details?.thinking_tokens ?? 0,
    cacheRead: u.cache_read_input_tokens ?? 0,
    cacheWrite5m: w5,
    cacheWrite1h: w1h,
  };
  row.context = row.input + row.cacheRead + w5 + w1h;
  Object.assign(row, price(row));
  return row;
}

function price(r) {
  const p = rates[r.model];
  if (!p) return { priced: false, costInput: 0, costOutput: 0, costRead: 0, costWrite: 0, cost: 0 };
  const c = {
    costInput: (r.input * p.input) / 1e6,
    costOutput: (r.output * p.output) / 1e6,
    costRead: (r.cacheRead * p.cacheRead) / 1e6,
    costWrite: (r.cacheWrite5m * p.cacheWrite5m + r.cacheWrite1h * p.cacheWrite1h) / 1e6,
  };
  return { priced: true, ...c, cost: c.costInput + c.costOutput + c.costRead + c.costWrite };
}

// Worktree paths collapse to the repository they belong to.
function projectName(cwd = '') {
  const repo = cwd.split('/.claude/worktrees/')[0];
  return path.basename(repo) || '(unknown)';
}

// ---------------------------------------------------------------- reporting

function report(rows) {
  const total = sum(rows, 'cost');
  const days = (now - since) / 86400e3;
  const sessions = new Set(rows.map((r) => r.session));
  out(`Claude Code ledger: ${fmtDate(since)} to ${fmtDate(now)} (${days.toFixed(1)} days)`);
  out(`${rows.length} calls, ${sessions.size} sessions, ${usd(total)} total, ${usd(total / days)} per day`);

  if (budget) {
    const projected = (total / days) * periodDays;
    out(`Budget ${usd(budget)}: ${pct(total / budget)} used, projected ${usd(projected)} for the period (${(projected / budget).toFixed(2)}x)`);
  }

  section('Where the money goes', [
    ['cache reads', sum(rows, 'costRead')],
    ['cache writes', sum(rows, 'costWrite')],
    ['output (incl. thinking)', sum(rows, 'costOutput')],
    ['fresh input', sum(rows, 'costInput')],
  ].map(([k, v]) => [k, usd(v), pct(v / total)]));

  breakdown('By project', rows, (r) => r.project, total);
  breakdown('By model', rows, (r) => r.model, total);
  breakdown('Main session vs subagents', rows, (r) => r.kind, total);
  const subs = rows.filter((r) => r.kind === 'subagent');
  breakdown('Subagents by role and model', subs, (r) => `${r.agentType || '(general)'} on ${r.model}`, total);
  breakdown('By ticket', rows.filter((r) => r.ticket), (r) => r.ticket, total);

  const top = Number(args.top ?? 10);
  const resumes = rows.filter((r) => r.kind === 'main' && r.cold && r.gapMin > 60);
  habits(rows, total, resumes);
  coldResumeSessions(resumes, top);
  topSessions(rows, top);

  const unpriced = [...new Set(rows.filter((r) => !r.priced).map((r) => r.model))];
  if (unpriced.length) out(`\nUnpriced models (add them to claude-ledger-rates.json): ${unpriced.join(', ')}`);
}

function habits(rows, total, resumes) {
  const subs = rows.filter((r) => r.kind === 'subagent');
  const subOpus = subs.filter((r) => r.model.includes('opus'));
  const deep = rows.filter((r) => r.callIndex > DEEP_CALL);
  const bigSessions = new Set(rows.filter((r) => r.context > BIG_CONTEXT).map((r) => r.session));
  const output = sum(rows, 'output');

  section('Habit signals', [
    ['Subagent spend on Opus', usd(sum(subOpus, 'cost')), `${pct(sum(subOpus, 'cost') / (sum(subs, 'cost') || 1))} of subagent spend`, 'name the model or role on every dispatch'],
    ['Cold resumes after a >1h gap', `${usd(sum(resumes, 'costWrite'))} cache writes`, `${usd(sum(resumes, 'cost'))} total (${resumes.length} calls)`, 'start fresh if the history is no longer needed'],
    [`Spend after call ${DEEP_CALL}`, usd(sum(deep, 'cost')), pct(sum(deep, 'cost') / total), 'one task per session'],
    ['Sessions over 200k context', String(bigSessions.size), '', 'fresh session with a handoff'],
    ['Cache writes', usd(sum(rows, 'costWrite')), pct(sum(rows, 'costWrite') / total), 'high share: something keeps resetting the cache'],
    ['Thinking share of output', '', pct(sum(rows, 'thinking') / (output || 1)), 'lower effort for chores'],
  ]);
}

function coldResumeSessions(resumes, n) {
  if (!resumes.length) return;
  const list = [...group(resumes, (r) => r.session).values()]
    .map((calls) => ({ calls, pricedCalls: calls.filter((r) => r.priced), cacheWrites: sum(calls, 'costWrite') }))
    .filter(({ pricedCalls }) => pricedCalls.length)
    .sort((a, b) => b.cacheWrites - a.cacheWrites)
    .slice(0, n)
    .map(({ calls, pricedCalls, cacheWrites }) => {
      const first = calls[0];
      const peak = calls.reduce((max, r) => Math.max(max, r.context), 0);
      const label = first.title || first.branch;
      const id = first.session ?? '(unknown session)';
      const session = label && first.session ? `${label.slice(0, 48)} (${id.slice(0, 8)})` : label || id;
      return [usd(cacheWrites), usd(sum(pricedCalls, 'cost')), calls.length, pricedCalls.length, peak.toLocaleString('en-US'), first.project, session];
    });
  if (list.length) {
    section('Cold-resume sessions by priced cache-write spend', [
      ['Cache writes', 'Total call cost', 'Resumes', 'Priced', 'Peak context (tokens)', 'Project', 'Session'],
      ...list,
    ]);
  }
  const unpriced = resumes.filter((r) => !r.priced).length;
  if (unpriced) out(`Cold-resume costs exclude unpriced calls (${unpriced}). Sessions with no priced resumes are not ranked.`);
  out('The gap is measured between recorded calls. Cache-write spend is not estimated savings from starting fresh.');
}

function topSessions(rows, n) {
  const by = group(rows, (r) => r.session);
  const list = [...by.values()]
    .map((g) => ({ g, cost: sum(g, 'cost') }))
    .sort((a, b) => b.cost - a.cost)
    .slice(0, n)
    .map(({ g, cost }) => {
      const main = g.find((r) => r.kind === 'main') ?? g[0];
      const calls = g.filter((r) => r.kind === 'main').length;
      return [usd(cost), `${calls} main + ${g.length - calls} subagent calls`, main.project, (main.title || main.branch || main.session).slice(0, 48)];
    });
  section(`Top ${n} sessions`, list);
}

function breakdown(title, rows, keyFn, total) {
  if (!rows.length) return;
  const list = [...group(rows, keyFn)]
    .map(([k, g]) => [k, sum(g, 'cost'), g.length])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([k, c, n]) => [k, usd(c), pct(c / total), `${n} calls`]);
  section(title, list);
}

// ---------------------------------------------------------------- helpers

function section(title, lines) {
  out(`\n${title}`);
  const widths = [];
  for (const l of lines) l.forEach((c, i) => (widths[i] = Math.max(widths[i] ?? 0, String(c).length)));
  for (const l of lines) out('  ' + l.map((c, i) => String(c).padEnd(widths[i])).join('  ').trimEnd());
}

function writeCsv(file, rows) {
  const cols = ['ts', 'session', 'project', 'branch', 'ticket', 'kind', 'agentType', 'model', 'callIndex', 'gapMin',
    'cold', 'context', 'input', 'output', 'thinking', 'cacheRead', 'cacheWrite5m', 'cacheWrite1h', 'cost'];
  const esc = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const body = rows.map((r) => cols.map((c) => esc(c === 'ts' ? new Date(r.ts).toISOString() : r[c])).join(','));
  fs.writeFileSync(file, [cols.join(','), ...body].join('\n') + '\n');
  out(`Wrote ${rows.length} rows to ${file}`);
}

function parseArgs(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue;
    const next = argv[i + 1];
    a[argv[i].slice(2)] = next === undefined || next.startsWith('--') ? true : argv[++i];
  }
  return a;
}

function group(rows, keyFn) {
  const m = new Map();
  for (const r of rows) (m.get(keyFn(r)) ?? m.set(keyFn(r), []).get(keyFn(r))).push(r);
  return m;
}

function safeReaddir(dir) { try { return fs.readdirSync(dir); } catch { return []; } }
function readJson(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } }
function sum(rows, key) { return rows.reduce((s, r) => s + (r[key] ?? 0), 0); }
function usd(v) { return `$${v.toFixed(2)}`; }
function pct(v) { return `${(v * 100).toFixed(1)}%`; }
function fmtDate(ms) { return new Date(ms).toISOString().slice(0, 10); }
function out(s) { process.stdout.write(s + '\n'); }

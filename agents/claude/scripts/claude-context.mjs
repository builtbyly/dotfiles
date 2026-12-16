#!/usr/bin/env node
// Reports what Claude Code sessions carry in context before the first prompt, and how much of it is used.
// Reads only the local transcripts under ~/.claude/projects. Nothing leaves this machine.
//
//   node agents/claude/scripts/claude-context.mjs [--days 7]           short summary, 80 columns
//   node agents/claude/scripts/claude-context.mjs --full [--top 15]    every table, main sessions and subagents
//   node agents/claude/scripts/claude-context.mjs --help               what the columns mean and what to change
//
// Token counts are character counts scaled per session so that they sum to the first call's real
// input token count. Treat them as estimates; the ranking is what matters.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = parseArgs(process.argv.slice(2));
process.stdout.on('error', (e) => process.exit(e.code === 'EPIPE' ? 0 : 1));
if (args.help) {
  process.stdout.write(helpText());
  process.exit(0);
}
const projectsDir = args.dir ?? path.join(os.homedir(), '.claude', 'projects');
const rates = JSON.parse(fs.readFileSync(new URL('./claude-ledger-rates.json', import.meta.url), 'utf8'));
const since = Date.now() - Number(args.days ?? 7) * 86400e3;
const TOP = Number(args.top ?? 15);
const THRESHOLD = Number(args.threshold ?? 60000);
const HOME = os.homedir();
const AGENT_CONFIG_DIR = path.join(HOME, '.config/agents');
const GUIDE_DIR = path.join(AGENT_CONFIG_DIR, 'guidelines');
const guideDirs = new Set([
  ...[AGENT_CONFIG_DIR, realpath(AGENT_CONFIG_DIR)].flatMap((root) => (
    ['guidelines', 'agent-guidelines', 'docs/agent-guidelines'].map((dir) => path.join(root, dir))
  )),
  path.join(HOME, '.claude/agents/guidelines/guidelines'),
]);

const PROMPT = '(first prompt)'; // the user's or dispatcher's own message: measured for calibration, not setup
const sessions = [];
const subagents = [];
const used = { tools: new Set(), skills: new Set(), agents: new Set() }; // anywhere in the window
const usedBySubagents = { tools: new Set(), skills: new Set(), agents: new Set() };
const guideReads = new Map(); // guide filename -> Set(session)
const countedSetups = new Set(); // first-call request IDs already measured

for (const project of safeReaddir(projectsDir)) {
  const dir = path.join(projectsDir, project);
  for (const entry of safeReaddir(dir)) {
    const full = path.join(dir, entry);
    if (entry.endsWith('.jsonl') && mtime(full) >= since) {
      const s = readSession(full, 'main');
      if (s) sessions.push(s);
    }
    const sub = path.join(full, 'subagents');
    if (!entry.endsWith('.jsonl') && fs.existsSync(sub)) {
      for (const f of safeReaddir(sub)) {
        if (!f.endsWith('.jsonl') || mtime(path.join(sub, f)) < since) continue;
        const s = readSession(path.join(sub, f), 'subagent');
        if (s) subagents.push(s);
      }
    }
  }
}

if (!sessions.length) {
  out('No sessions with a recorded request shape in this window.');
  process.exit(0);
}
report();

// ---------------------------------------------------------------- reading

function readSession(file, kind) {
  const lines = readLines(file);
  const meta = kind === 'subagent' ? readJson(file.replace(/\.jsonl$/, '.meta.json')) : null;
  const blobs = new Map();
  let shape, firstRequest, firstCall, sessionId, cwd, startTs;
  let calls = 0;
  let coldStarts = 0;
  const seen = new Set();
  for (const e of lines) {
    if (e.type === 'api-request-blob') blobs.set(e.hash, e.message);
    else if (e.type === 'api-request-shape' && !shape) shape = e.shape;
    else if (e.type === 'api-request' && !firstRequest) firstRequest = e;
    else if (e.type === 'assistant' && e.message?.usage && e.message.model !== '<synthetic>') {
      const key = e.requestId ?? e.message.id;
      if (seen.has(key)) continue;
      seen.add(key);
      calls++;
      firstCall ??= e;
      if ((e.message.usage.cache_read_input_tokens ?? 0) === 0) coldStarts++;
      sessionId ??= e.sessionId;
      cwd ??= e.cwd;
      startTs ??= Date.parse(e.timestamp);
    }
  }
  if (!firstCall) return null;
  // A session started before the window can still contribute in-window tool and skill use.
  collectUsage(lines, sessionId, kind);
  if (!shape || startTs < since) return null;
  // A fork or resume copies the parent's history, first call included: count that setup once.
  const firstKey = firstCall.requestId ?? firstCall.message.id;
  if (countedSetups.has(firstKey)) return null;
  countedSetups.add(firstKey);

  const sections = [];
  shape.system?.forEach((b, i) => sections.push({ group: 'Claude Code system prompt', item: `system block ${i + 1}`, chars: (b.text ?? '').length }));
  for (const t of shape.tools ?? []) sections.push({ ...toolGroup(t.name), chars: JSON.stringify(t).length });
  for (const hash of firstRequest?.tail ?? []) {
    const msg = blobs.get(hash);
    if (!msg) continue;
    const blocks = typeof msg.content === 'string' ? [{ type: 'text', text: msg.content }] : msg.content ?? [];
    for (const b of blocks) {
      if (b.type !== 'text') continue;
      if (msg.role === 'user' && !b.text.trimStart().startsWith('<system-reminder>')) {
        sections.push({ group: PROMPT, item: '', chars: b.text.length });
        continue;
      }
      sections.push(...splitInjected(b.text));
    }
  }

  const u = firstCall.message.usage;
  const realTokens = (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
  const chars = sections.reduce((s, x) => s + x.chars, 0);
  const scale = chars ? Math.min(0.5, Math.max(0.15, realTokens / chars)) : 0.25;
  for (const s of sections) s.tokens = s.chars * scale;
  const setup = sections.filter((s) => s.group !== PROMPT);
  const setupTokens = setup.reduce((s, x) => s + x.tokens, 0);
  const model = firstCall.message.model;
  return {
    file, kind, sessionId, agentType: meta?.agentType || (kind === 'subagent' ? '(general)' : ''),
    project: projectName(cwd), day: new Date(startTs).toISOString().slice(0, 10), model, calls, coldStarts,
    sections: setup, setupTokens, rawScale: chars ? realTokens / chars : 0,
    costPerToken: carryCostPerToken(kind, model, u, realTokens, calls, coldStarts),
  };
}

// What one setup token costs over the transcript's life, in USD.
// A main session re-reads its setup on every call and writes it again on each cold start.
// A subagent pays its first call as recorded (part of the setup is often a cache hit on a prefix
// shared with other runs) and re-reads the setup on each later call.
function carryCostPerToken(kind, model, u, realTokens, calls, coldStarts) {
  const r = rates[model] ?? rates['claude-opus-5-5'];
  if (kind === 'main') return (calls * r.cacheRead + coldStarts * r.cacheWrite1h) / 1e6;
  const split = u.cache_creation ?? {};
  const w5 = split.ephemeral_5m_input_tokens ?? 0;
  const w1h = split.ephemeral_1h_input_tokens ?? 0;
  const unsplit = Math.max(0, (u.cache_creation_input_tokens ?? 0) - w5 - w1h);
  const first = (u.input_tokens ?? 0) * r.input + (u.cache_read_input_tokens ?? 0) * r.cacheRead
    + (w5 + unsplit) * r.cacheWrite5m + w1h * r.cacheWrite1h;
  return (realTokens ? first / realTokens : 0) / 1e6 + ((calls - 1) * r.cacheRead) / 1e6;
}

// Splits injected setup text on the fixed headers Claude Code writes before each part.
function splitInjected(text) {
  const markers = [
    [/^Contents of (\S+)/, (m) => ({ group: 'Instruction files', item: shortPath(m[1]) })],
    [/^The following skills are available/, () => ({ group: 'Skill list', item: '', list: 'skills' })],
    [/^The following deferred tools/, () => ({ group: 'Deferred tool names', item: '', list: 'deferred' })],
    [/^The following MCP servers (require|are configured|are still)/, () => ({ group: 'MCP connection notices', item: '' })],
    [/^(Available|New) agent types/, () => ({ group: 'Agent type list', item: '', list: 'agents' })],
    [/^# MCP Server Instructions/, () => ({ group: 'MCP server instructions', item: '' })],
    [/^## Bash command sandbox/, () => ({ group: 'Sandbox notes', item: '' })],
    [/^# Environment/, () => ({ group: 'Environment', item: '' })],
    [/^# userEmail|^As you answer the user's questions/, () => ({ group: 'Account context', item: '' })],
  ];
  const result = [];
  let current = { group: 'Other injected context', item: firstHeading(text) };
  let buf = [];
  const flush = () => {
    if (!buf.length) return;
    const body = buf.join('\n');
    if (current.list) result.push(...splitList(current, body));
    else if (current.group === 'MCP server instructions') result.push(...splitByHeading(body, current.group));
    else result.push({ group: current.group, item: current.item || firstHeading(body), chars: body.length });
    buf = [];
  };
  for (const line of text.split('\n')) {
    const hit = markers.find(([re]) => re.test(line));
    if (hit) {
      flush();
      current = hit[1](line.match(hit[0]));
    }
    buf.push(line);
  }
  flush();
  return result;
}

// Attributes each "- name: description" entry (and its continuation lines) to its plugin or MCP server.
function splitList(current, body) {
  const by = new Map();
  let key = '(header)';
  for (const line of body.split('\n')) {
    // "- plugin:skill: description" -> "plugin:skill"; the name ends at ": ", " (" or the end of the line.
    const entry = line.match(/^- (\S+?)(?:: | \(|$)/) ?? line.match(/^(mcp__[\w-]+)$/) ?? line.match(/^([A-Z]\w+)$/);
    if (entry) key = owner(entry[1], current.list);
    by.set(key, (by.get(key) ?? 0) + line.length + 1);
  }
  return [...by].map(([item, chars]) => ({ group: current.group, item, chars, list: current.list }));
}

function splitByHeading(body, group) {
  const parts = [];
  let name = '(header)';
  let chars = 0;
  for (const line of body.split('\n')) {
    const h = line.match(/^## (.+)/);
    if (h) {
      if (chars) parts.push({ group, item: name, chars });
      name = mcpLabel(h[1].trim());
      chars = 0;
    }
    chars += line.length + 1;
  }
  if (chars) parts.push({ group, item: name, chars });
  return parts;
}

function collectUsage(lines, sessionId, kind) {
  const targets = kind === 'subagent' ? [used, usedBySubagents] : [used];
  const add = (key, value) => targets.forEach((t) => t[key].add(value));
  for (const e of lines) {
    if (!(Date.parse(e.timestamp) >= since)) continue;
    // A slash command the user types loads a skill without a Skill tool call.
    if (e.type === 'user') {
      const text = typeof e.message?.content === 'string' ? e.message.content : JSON.stringify(e.message?.content ?? '');
      for (const m of text.matchAll(/<command-name>\/?([^<\s]+)<\/command-name>/g)) add('skills', m[1]);
    }
    if (e.type !== 'assistant' || !Array.isArray(e.message?.content)) continue;
    for (const c of e.message.content) {
      if (c.type !== 'tool_use') continue;
      add('tools', c.name);
      if (c.name === 'Skill' && c.input?.skill) add('skills', c.input.skill);
      if (c.name === 'Agent' && c.input?.subagent_type) add('agents', c.input.subagent_type);
      const filePath = c.input?.file_path;
      if (sessionId && c.name === 'Read' && typeof filePath === 'string' && filePath.endsWith('.md')) {
        const absolute = path.resolve(e.cwd ?? HOME, filePath.replace(/^~\//, `${HOME}/`));
        if (!guideDirs.has(path.dirname(absolute))) continue;
        const file = path.basename(absolute);
        (guideReads.get(file) ?? guideReads.set(file, new Set()).get(file)).add(sessionId);
      }
    }
  }
}

// ---------------------------------------------------------------- attribution

function toolGroup(name) {
  const m = name.match(/^mcp__(.+?)__/);
  if (!m) return { group: 'Tool definitions', item: 'built-in tools', tool: name };
  return { group: 'Tool definitions', item: mcpLabel(m[1]), tool: name };
}

function owner(name, list) {
  if (list === 'deferred') {
    const m = name.match(/^mcp__(.+?)__/);
    return m ? mcpLabel(m[1]) : 'built-in tools';
  }
  const i = name.indexOf(':');
  return i > 0 ? name.slice(0, i) : `${name} (standalone)`;
}

// Tool prefixes ("plugin_context7_context7") and instruction headers ("plugin:context7:context7")
// name the same server differently; both map to one label.
function mcpLabel(server) {
  const p = server.match(/^plugin_([\w-]+?)_(.+)$/) ?? server.match(/^plugin:([^:]+):(.+)$/);
  if (p) return `mcp: ${p[1]}/${p[2]}`;
  if (/^[0-9a-f]{8}-/.test(server)) return `mcp: connector ${server.slice(0, 8)}`;
  return `mcp: ${server.replace(/^plugin:/, '')}`;
}

// Was anything owned by this item called in the window, according to the given usage sets?
function isUsed(group, item, u) {
  const prefix = item.replace(/ \(standalone\)$/, '');
  if (group === 'Tool definitions' || group === 'Deferred tool names' || group === 'MCP server instructions') {
    if (item === 'built-in tools') return true;
    return [...u.tools].some((t) => t.startsWith('mcp__') && mcpLabel(t.match(/^mcp__(.+?)__/)[1]) === item);
  }
  if (group === 'Skill list') return [...u.skills].some((s) => s === prefix || s.startsWith(prefix + ':'));
  if (group === 'Agent type list') return [...u.agents].some((a) => a === prefix || a.startsWith(prefix + ':'));
  return null; // not a tool, skill or agent: usage does not apply
}

// ---------------------------------------------------------------- reporting

// Per-population analysis: main sessions or subagent runs, each judged against its own usage.
function analyze(list, usage) {
  const setups = list.map((s) => s.setupTokens).sort((a, b) => a - b);
  const groups = aggregate(list, (s) => s.group);
  const items = aggregate(list, (s) => `${s.group}\u0000${s.item}`).map((g) => {
    const [group, item] = g.key.split('\u0000');
    return { ...g, group, item, used: isUsed(group, item, usage) };
  });
  return {
    n: list.length,
    median: median(setups),
    max: setups.at(-1) ?? 0,
    cost: groups.reduce((s, g) => s + g.cost, 0),
    groups,
    items,
    unused: items.filter((i) => i.used === false).sort((a, b) => b.cost - a.cost),
  };
}

function report() {
  const main = analyze(sessions, used);
  const sub = analyze(subagents, usedBySubagents);
  const roles = aggregateRoles();
  if (args.full) fullReport(main, sub, roles);
  else briefReport(main, sub, roles);
}

// Fits in 80 columns: the numbers that matter and the few things worth cutting.
function briefReport(main, sub, roles) {
  out(`Context setup since ${new Date(since).toISOString().slice(0, 10)}. Costs cover this window.`);
  out(`  ${fit('', 15)}${pad('count', 5)}  ${pad('median tokens', 13)}  ${pad('carry cost', 10)}`);
  out(`  ${fit('Main sessions', 15)}${pad(main.n, 5)}  ${pad(k(main.median), 13)}  ${pad('~' + usd(main.cost), 10)}`);
  if (sub.n) out(`  ${fit('Subagent runs', 15)}${pad(sub.n, 5)}  ${pad(k(sub.median), 13)}  ${pad('~' + usd(sub.cost), 10)}`);

  out('\nLargest parts of a main session');
  out(`  ${fit('part', 28)} ${pad('tokens', 6)}  ${pad('share', 6)}`);
  main.groups.slice(0, 4).forEach((g) => out(`  ${fit(g.key, 28)} ${pad(k(g.avg), 6)}  ${pad(pct(g.avg / main.median), 6)}`));

  const cuts = mergeCandidates(main.unused, sub.unused).slice(0, 5);
  if (cuts.length) {
    out('\nLoaded but never called (cut candidates)');
    out(`     ${fit('tool, skill or MCP server', 34)} ${fit('unused in', 10)} ${pad('tokens', 6)}  carry cost`);
    cuts.forEach((c, i) => out(`  ${i + 1}. ${fit(c.item, 34)} ${fit(c.where, 10)} ${pad(k(c.avg), 6)}  ~${usd(c.cost)}`));
  }

  const files = new Map();
  for (const i of main.items.filter((x) => x.group === 'Instruction files')) {
    const key = briefPath(i.item);
    const f = files.get(key) ?? { key, avg: 0, sessions: 0, cost: 0 };
    f.avg = Math.max(f.avg, i.avg);
    f.sessions += i.sessions;
    f.cost += i.cost;
    files.set(key, f);
  }
  const heavy = [...files.values()].sort((a, b) => b.cost - a.cost).slice(0, 3);
  if (heavy.length) {
    out('\nCostliest instruction files');
    out(`  ${fit('file', 40)} ${pad('tokens', 6)}  ${pad('sessions', 8)}  carry cost`);
    heavy.forEach((f) => out(`  ${fit(f.key, 40)} ${pad(k(f.avg), 6)}  ${pad(f.sessions, 8)}  ~${usd(f.cost)}`));
  }

  if (roles.length) {
    out('\nSubagent setup by role');
    out(`  ${fit('subagent type', 36)} ${pad('runs', 4)}  ${pad('tokens/run', 10)}  carry cost`);
    roles.slice(0, 3).forEach((r) => out(`  ${fit(r.role, 36)} ${pad(r.runs, 4)}  ${pad(k(r.median), 10)}  ~${usd(r.cost)}`));
  }

  const trend = trendLine();
  if (trend) out(`\n${trend}`);
  const g = guideStats(main.n);
  out(`Guides: ${g.read} of ${g.total} read on demand this window.`);
  out('\n--full shows every table. --help explains the columns and what to change.');
}

function fullReport(main, sub, roles) {
  const n = main.n;
  out(`Context setup across ${n} sessions and ${sub.n} subagent runs since ${new Date(since).toISOString().slice(0, 10)}`);
  out(`Main sessions: median ${k(main.median)} tokens before the first prompt, max ${k(main.max)}, ~${usd(main.cost)} to carry`);
  if (sub.n) out(`Subagent runs: median ${k(sub.median)} tokens before the brief, max ${k(sub.max)}, ~${usd(sub.cost)} to carry`);
  const scales = [...sessions, ...subagents].map((s) => s.rawScale).sort((a, b) => a - b);
  out(`Tokens per character, from each first call: ${scales[0].toFixed(3)} to ${scales.at(-1).toFixed(3)}, median ${median(scales).toFixed(3)}`);

  section('Median main session by part', main.groups.map((g) => [g.key, k(g.avg), pct(g.avg / main.median)]));
  section('Main sessions: loaded but never called', main.unused.slice(0, TOP).map((i) =>
    [fit(i.item, 40), fit(i.group, 22), `${k(i.avg)} tok`, `${i.sessions}/${n}`, `~${usd(i.cost)}`]));
  section('Instruction files', main.items.filter((i) => i.group === 'Instruction files').sort((a, b) => b.cost - a.cost).slice(0, TOP)
    .map((i) => [fit(briefPath(i.item), 44), `${k(i.avg)} tok`, `${i.sessions}/${n}`, `~${usd(i.cost)}`]));
  section('Hook output and server instructions', main.items
    .filter((i) => i.group === 'Other injected context' || i.group === 'MCP server instructions')
    .sort((a, b) => b.avg - a.avg).slice(0, TOP)
    .map((i) => [fit(i.item, 44), `${k(i.avg)} tok`, `${i.sessions}/${n}`]));

  if (sub.n) {
    section('Subagent runs by part (median run)', sub.groups.map((g) => [g.key, k(g.avg), pct(g.avg / (sub.median || 1))]));
    section('Subagent setup by role', roles.slice(0, TOP).map((r) =>
      [fit(r.role, 40), `${r.runs} runs`, `${k(r.median)} tok`, `${r.calls} calls/run`, `~${usd(r.cost)}`]));
    section('Subagents: loaded but never called by any subagent', sub.unused.slice(0, TOP).map((i) =>
      [fit(i.item, 40), fit(i.group, 22), `${k(i.avg)} tok`, `${i.sessions}/${sub.n}`, `~${usd(i.cost)}`]));
  }

  const g = guideStats(n);
  section('Disclosed guides (loaded only when a trigger fires)', g.rows);

  const byDay = new Map();
  for (const s of sessions) (byDay.get(s.day) ?? byDay.set(s.day, []).get(s.day)).push(s.setupTokens);
  section('Main session setup by day (median)', [...byDay].sort().map(([d, v]) => [d, k(median(v.sort((a, b) => a - b))), `${v.length} sessions`]));

  const big = sessions.filter((s) => s.setupTokens > THRESHOLD);
  if (big.length) out(`\n${big.length} main sessions started above ${k(THRESHOLD)} tokens of setup.`);
  out('\nCost: main sessions re-read their setup on every call and write it again on each cold start.');
  out('Subagents pay their first call as recorded, then re-read the setup on each later call.');
}

// Average tokens per transcript that carries the item, and the estimated cost of carrying it.
function aggregate(list, keyFn) {
  const map = new Map();
  for (const s of list) {
    const perSession = new Map();
    for (const x of s.sections) perSession.set(keyFn(x), (perSession.get(keyFn(x)) ?? 0) + x.tokens);
    for (const [key, tokens] of perSession) {
      const g = map.get(key) ?? { key, total: 0, sessions: 0, cost: 0 };
      g.total += tokens;
      g.sessions++;
      g.cost += tokens * s.costPerToken;
      map.set(key, g);
    }
  }
  return [...map.values()].map((g) => ({ ...g, avg: g.total / g.sessions })).sort((a, b) => b.avg - a.avg);
}

function aggregateRoles() {
  const by = new Map();
  for (const s of subagents) (by.get(s.agentType) ?? by.set(s.agentType, []).get(s.agentType)).push(s);
  return [...by].map(([role, runs]) => ({
    role,
    runs: runs.length,
    median: median(runs.map((r) => r.setupTokens).sort((a, b) => a - b)),
    calls: Math.round(median(runs.map((r) => r.calls).sort((a, b) => a - b))),
    cost: runs.reduce((s, r) => s + r.setupTokens * r.costPerToken, 0),
  })).sort((a, b) => b.cost - a.cost);
}

// One item can be unused in main sessions, in subagents, or both; list it once with both costs
// added and say where it went unused.
function mergeCandidates(mainUnused, subUnused) {
  const by = new Map();
  for (const [list, where] of [[mainUnused, 'main'], [subUnused, 'subagents']]) {
    for (const i of list) {
      const m = by.get(i.item) ?? { item: i.item, avg: 0, cost: 0, where: [] };
      m.avg = Math.max(m.avg, i.avg);
      m.cost += i.cost;
      if (!m.where.includes(where)) m.where.push(where);
      by.set(i.item, m);
    }
  }
  return [...by.values()]
    .map((m) => ({ ...m, where: m.where.length === 2 ? 'everywhere' : m.where[0] === 'main' ? 'main only' : 'subagents' }))
    .sort((x, y) => y.cost - x.cost);
}

function trendLine() {
  const byDay = new Map();
  for (const s of sessions) (byDay.get(s.day) ?? byDay.set(s.day, []).get(s.day)).push(s.setupTokens);
  const days = [...byDay].sort();
  if (days.length < 2) return '';
  const [lastDay, last] = days.at(-1);
  const all = sessions.map((s) => s.setupTokens).sort((a, b) => a - b);
  const change = median(last.sort((a, b) => a - b)) / median(all) - 1;
  if (Math.abs(change) < 0.1) return `Setup size is steady: ${k(median(all))} median.`;
  return `Setup on ${lastDay}: ${k(median(last))} median, ${change > 0 ? '+' : ''}${(change * 100).toFixed(0)}% against the window.`;
}

function guideStats(n) {
  const all = safeReaddir(GUIDE_DIR).filter((f) => f.endsWith('.md'));
  const rows = all
    .map((g) => ({ g, reads: guideReads.get(g)?.size ?? 0 }))
    .sort((a, b) => b.reads - a.reads || a.g.localeCompare(b.g))
    .map(({ g, reads }) => [g, reads ? `read in ${reads}/${n}` : 'never read', `${k(guideTokens(g))} tok`]);
  return { rows, total: all.length, read: all.filter((g) => guideReads.has(g)).length };
}

// "~/dev/tomtom/routing-api-kaap-infra/<worktree>/AGENTS.md" -> "routing-api-kaap-infra/AGENTS.md"
function briefPath(p) {
  if (p.includes('/memory/MEMORY.md')) return 'auto-memory/MEMORY.md';
  const parts = p.replace(/^~\//, '').replace('/<worktree>', '').split('/').filter((x) => x !== 'dev' && x !== 'tomtom');
  return parts.slice(-3).join('/').replace(/^\.config\/agents\//, 'global/');
}

function realpath(file) {
  try { return fs.realpathSync(file); } catch { return file; }
}

function guideTokens(file) {
  try { return fs.readFileSync(path.join(GUIDE_DIR, file), 'utf8').length / 4; } catch { return 0; }
}

// ---------------------------------------------------------------- help

// A function declaration, so the --help check at the top can call it before this line runs.
function helpText() {
  return `Usage: claude-context.mjs [--days N] [--full] [--top N] [--help]

Reports what Claude Code loads into context before you type anything (the
"setup"), how much of it was ever used, and what carrying it costs. Reads
only the transcripts under ~/.claude/projects. Nothing leaves this machine.

  --days N   window to report on, default 7
  --full     every table, wider than 80 columns
  --top N    rows per table in --full, default 15

WHAT THE NUMBERS MEAN

  tokens      The units the model reads and the API bills. One token is
              about 4 characters of prose and fewer of JSON. Each figure is
              the item's character count, scaled so that a session's parts
              add up to the input tokens the API reported for its first
              call. Treat them as estimates: the ranking is what matters.
  carry cost  What sending these tokens cost over the window. Every API
              call resends the whole setup. A cached resend is cheap, and a
              send after the cache expires costs more.
  count       Main sessions and subagent runs that started in the window.
              Forked and resumed sessions count once.
  unused in   Where the item was loaded but never called:
                everywhere  no main session and no subagent called it
                subagents   main sessions call it, subagents never do
                main only   subagents call it, main sessions never do
  sessions    Main sessions that loaded the instruction file.
  runs        Subagent dispatches of that type (one Agent call is one run).
  tokens/run  Median setup of one run of that subagent type.

WHAT TO CHANGE

  Unused everywhere, an MCP server
    In a session: /mcp, select the server, disable it. Claude Code stores
    the choice in ~/.claude.json.
    A server from a project's .mcp.json: list its name in the setting
    "disabledMcpjsonServers": ["name"].

  Unused everywhere, a plugin (its skills, agents and MCP servers)
    claude plugin disable <plugin>@<marketplace>
    Or in settings.json: "enabledPlugins": {"<plugin>@<marketplace>": false}.
    The plugin stays installed. "claude plugin enable" brings it back.

  Unused everywhere, one skill of your own
    Settings: "skillOverrides": {"<skill>": "off"} hides it, and
    "name-only" keeps the name and drops the description. This does not
    work for plugin skills: disable the plugin instead.
    In the skill's own SKILL.md: "disable-model-invocation: true" keeps its
    description out of context, and /<skill> still runs it.

  Unused in subagents
    In an agent file you own (~/.claude/agents/*.md or a project's
    .claude/agents/*.md), add to the frontmatter:
      disallowedTools: mcp__<server>__*
    or give it an allowlist, which leaves out everything not named:
      tools: Read, Grep, Glob, Bash
    Plugin agents and the built-in general-purpose agent take no such
    change. Dispatch one of your own narrow roles in their place.

  A costly instruction file
    Its cost is size times sessions. Keep in the file only what every task
    needs, and move the rest into a separate guide that the file names with
    a trigger ("Writing scripts: read docs/scripting.md").

  A costly subagent role
    Cost grows with runs times tokens/run. A role with a tools allowlist
    loads a smaller setup. Fewer, larger dispatches pay the setup fewer
    times.

  A large tool-definitions share
    Claude Code loads MCP tools on demand by default (ENABLE_TOOL_SEARCH).
    A server listed here loaded its tools up front anyway. Two documented
    causes: "alwaysLoad": true in its MCP config, or ENABLE_TOOL_SEARCH set
    to false or auto in your environment.
`;
}

// ---------------------------------------------------------------- helpers

function readLines(file) {
  const outLines = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line) continue;
    try { outLines.push(JSON.parse(line)); } catch { /* partial line while a session is writing */ }
  }
  return outLines;
}

function firstHeading(text) {
  const h = text.match(/^#{1,3} (.+)$/m);
  return h ? h[1].slice(0, 60) : text.replace(/<\/?[\w-]+>/g, '').trim().split('\n')[0].slice(0, 60);
}

function shortPath(p) {
  return p.replace(HOME, '~').replace(/\/\.claude\/worktrees\/[^/]+/, '/<worktree>');
}

function projectName(cwd = '') {
  return path.basename(cwd.split('/.claude/worktrees/')[0]) || '(unknown)';
}

function section(title, lines) {
  if (!lines.length) return;
  out(`\n${title}`);
  const widths = [];
  for (const l of lines) l.forEach((c, i) => (widths[i] = Math.max(widths[i] ?? 0, String(c).length)));
  for (const l of lines) out('  ' + l.map((c, i) => String(c).padEnd(widths[i])).join('  ').trimEnd());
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

function fit(s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s.padEnd(n); }
function pad(s, n) { return String(s).padStart(n); }
function readJson(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } }
function median(v) { return v.length ? v[Math.floor(v.length / 2)] : 0; }
function mtime(f) { try { return fs.statSync(f).mtimeMs; } catch { return 0; } }
function safeReaddir(dir) { try { return fs.readdirSync(dir); } catch { return []; } }
function k(n) { return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${Math.round(n)}`; }
function usd(v) { return `$${v.toFixed(2)}`; }
function pct(v) { return `${(v * 100).toFixed(1)}%`; }
function out(s) { process.stdout.write(s + '\n'); }

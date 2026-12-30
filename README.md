# dotfiles

This repository tracks my local configuration, reusable coding-agent instructions, and scripts for my development workflow.

## Agent instructions

The [canonical agent instructions](agents/AGENTS.md) hold shared rules and the full index of [task guides](agents/guidelines/).

### How the workflow fits together

The `agents/` setup treats AI coding as a lightweight software factory built around human review:

    orchestrator -> atomic worktrees -> verification oracle -> review inbox

1. **Plan in reviewable chunks ([session and planning](agents/guidelines/session-and-planning.md)):** Break work into small, independently reviewable increments rather than large diffs. Default to sequential work in the main session; split into numbered parallel tasks (`T1`, `T2`, ...) only when chunks are independent.
2. **Isolate work, leave changes unstaged ([git workflow](agents/guidelines/git-workflow.md)):** Parallel workers run in separate worktrees and never commit or push on their own. Each worker writes a short handoff summary (what changed, checks run, open risks) instead of dumping raw logs.
3. **Match verification depth to risk ([changes and review](agents/guidelines/changes-and-review.md)):** Skip polish on throwaway prototypes, use differential checks against reference implementations for bindings or ports, and run full verification plus net-less-code simplification on core code.
4. **Review as an inbox ([subagents](agents/guidelines/subagents.md)):** Review worker handoffs and diffs, approve or queue follow-up tasks, run a fresh read-only `reviewer` pass on core changes, then commit incrementally.

**Role and model split:** Start the main session on a mid-tier model for everyday coding (or a frontier model when planning large multi-chunk work). The three custom roles (`investigator`, `reviewer`, `design-analyst`) are intentionally read-only so they scale context and judgment up or down without overlapping with write-capable workers.

### Harness setup

Complete the setup below and symlink each harness's global instruction file directly to `~/.config/agents/AGENTS.md`:

```sh
ln -sf ~/.config/agents/AGENTS.md ~/.claude/CLAUDE.md
ln -sf ~/.config/agents/AGENTS.md ~/.codex/AGENTS.md
ln -sf ~/.config/agents/AGENTS.md ~/.gemini/GEMINI.md
```

For other harnesses, point their global instruction file to `~/.config/agents/AGENTS.md` using a symlink or their documented import syntax.

### Native subagents

The [portable role briefs](agents/subagents/) define the prompts. Render them with each harness’s YAML settings into native files; the harnesses do not read the source YAML directly.

| Harness | Settings | Native user directory |
| --- | --- | --- |
| [Claude Code](https://code.claude.com/docs/en/sub-agents) | [`agents/claude/subagents.yml`](agents/claude/subagents.yml) | `~/.claude/agents/` (`.md`) |
| [Codex](https://developers.openai.com/codex/concepts/multi-agents) | [`agents/codex/subagents.yml`](agents/codex/subagents.yml) | `~/.codex/agents/`, or `$CODEX_HOME/agents/` if set (`.toml`) |
| [Antigravity](https://antigravity.google/docs/subagents) | [`agents/antigravity/subagents.yml`](agents/antigravity/subagents.yml) | `~/.gemini/config/agents/` (`.md`) |

Each harness discovers the files in its agent directory; no per-agent global config entry is needed. After setup, start a fresh session and ask it to use `reviewer`, `investigator`, or `design-analyst` by name. Codex model IDs need to be available in your client and account. Set `model` and `effort` in the Codex YAML; the renderer writes `effort` as `model_reasoning_effort` in the TOML.

Native definitions apply only when the launcher uses that harness's subagent system. A tool can use Codex as its backend but launch subagents itself; in that case, the Codex TOML does not control the role or model. Verify the registered role and, where reported, the effective model in the tool you actually use. A successful Codex CLI test does not verify another launcher.

From the repo root, validate the sources and install missing roles for the harnesses you use (requires Python 3.11+ and Mike Farah’s `yq` v4):

```sh
python3 agents/scripts/render-subagents.py --check
python3 agents/scripts/render-subagents.py --harness claude --install-missing
python3 agents/scripts/render-subagents.py --harness codex --install-missing
python3 agents/scripts/render-subagents.py --harness antigravity --install-missing
```

`--install-missing` leaves existing role files and symlinks alone, including Antigravity’s `agents/<name>/agent.md` layout. For Codex and Antigravity, it also skips names already declared in files under their native user directories. If an old symlink points to a removed path, move it aside before retrying. To update a role, use `--harness <harness> --role <role>` to render it to stdout, then compare and replace the installed file after backing it up. Start a fresh session to verify the native roles.

Without `--harness`, `--install-missing` still targets Claude. Run the install command explicitly for each harness you use before launching those clients.

Claude’s `default` effort is omitted so Claude supplies its default. Codex does not get a native tool allowlist from this renderer. Antigravity uses model tiers (`inherit`, `flash`, `pro`) rather than effort settings, and its definitions are subagent-only. The role prompts do not create a separate read-only sandbox.

### Claude status line

To use the tracked [status-line script](agents/claude/statusline-command.sh) instead of an older local copy, point `statusLine.command` in `~/.claude/settings.json` to `bash ~/.config/agents/claude/statusline-command.sh`. The script uses the moved ledger under `~/.config/agents/claude/scripts/`; update any `CLAUDE_LEDGER_SCRIPT` override that still points at the old location.

The [desktop status plugin](agents/claude/mods/desktop-status/) is separate from the shell status line. If your Claude settings load it from `~/.claude/mods/desktop-status`, point that symlink to `~/dev/dotfiles/agents/claude/mods/desktop-status` (adjust for your checkout path).

## Live paths

- `~/.config/agents` -> `~/dev/dotfiles/agents`
- `~/.config/git/config` -> `~/dev/dotfiles/git/config` (optional machine-local overrides in `~/.config/git/local.gitconfig`)
- `~/.config/git/ignore` -> `~/dev/dotfiles/git/ignore`
- `~/.config/nvim` -> `~/dev/dotfiles/nvim`
- `~/.ssh/config` includes `~/dev/dotfiles/ssh/config`
- `~/.zshrc` sources `~/dev/dotfiles/zsh/.zshrc` on this machine. On a new machine, you can symlink it instead.

## Prerequisites on a new machine

Install at least:

- `git`
- `zsh`
- `nvim`

Before loading the tracked Zsh config, also set up Oh My Zsh (`~/.oh-my-zsh`), Rust/Cargo (`~/.cargo/env`), Atuin (`~/.atuin/bin/env` and `atuin`), and `zoxide`. The shell config loads these at startup.

For better command-line, agent, and Neovim workflows, also install:

- `rg`
- `fd`
- `sd`
- `jq`
- `yq`
- `tree-sitter`
- `node`
- `npm`

## Setup on a new machine

Clone the repo:

```sh
mkdir -p ~/dev
git clone https://github.com/builtbyly/dotfiles ~/dev/dotfiles
git -C ~/dev/dotfiles config core.hooksPath .githooks
```

Back up any existing config you want to keep:

```sh
mv ~/.config/agents ~/.config/agents.backup
mv ~/.config/nvim ~/.config/nvim.backup
mv ~/.zshrc ~/.zshrc.backup
```

Create the symlinks:

```sh
mkdir -p ~/.config/git
ln -s ~/dev/dotfiles/agents ~/.config/agents
ln -s ~/dev/dotfiles/git/config ~/.config/git/config
ln -s ~/dev/dotfiles/git/ignore ~/.config/git/ignore
ln -s ~/dev/dotfiles/nvim ~/.config/nvim
ln -s ~/dev/dotfiles/zsh/.zshrc ~/.zshrc
```

Include the personal SSH host alias in `~/.ssh/config`:

```sshconfig
Include ~/dev/dotfiles/ssh/config
```

Add your signing key(s) to `~/.ssh/allowed_signers` (`<email> <key-type> <public-key>`) for local signature verification:

```sh
awk '{print "marko.lainovic@gmail.com", $1, $2}' ~/.ssh/id_ed25519_personal.pub >> ~/.ssh/allowed_signers
```

See the header comments in [`git/config`](git/config) and [`ssh/config`](ssh/config) for local SSH key and tool preconditions.

Verify Git and SSH config resolution, auth, and commit signing (run the Git checks in a personal repo and any repo matched by `~/.config/git/local.gitconfig`):

```sh
git config --show-origin --get-regexp '^(user\.|gpg\.|commit\.gpgsign)'
git log -1 --show-signature
ssh -G github-personal | grep -E '^(hostname|user|identityfile|identitiesonly) '
ssh -T git@github-personal
```

Reload zsh:

```sh
source ~/.zshrc
```

Launch Neovim:

```sh
nvim
```

On first launch, LazyVim/plugins should install automatically.

# dotfiles

This repository tracks my local configuration, reusable coding-agent instructions, and scripts for my development workflow.

## Agent instructions

The root [`AGENTS.md`](AGENTS.md) points to the [canonical agent instructions](agents/AGENTS.md). The canonical file holds shared rules and links to guides under [`agents/docs/agent-guidelines/`](agents/docs/agent-guidelines/). Load each guide only when its task trigger applies.

### Harness setup

For use outside this checkout, complete the setup below and configure your harness to load `~/.config/agents/AGENTS.md`.

If the harness requires an adapter, point it to that canonical file rather than duplicating its contents. Check the harness documentation for its current adapter location, import syntax, and format.

### Native subagents

Symlink the individual agent files into the harness's user directory. Keep any existing agents in place and check for filename and agent-name collisions before linking.

| Harness | Repo source | User directory |
| --- | --- | --- |
| [Claude Code](https://code.claude.com/docs/en/sub-agents) | [`claude/agents/`](claude/agents/) (`.md`) | `~/.claude/agents/` |
| [Codex](https://developers.openai.com/codex/concepts/multi-agents) | [`codex/agents/`](codex/agents/) (`.toml`) | `~/.codex/agents/`, or `$CODEX_HOME/agents/` if set |

Each harness discovers the files in its agent directory; no per-agent global config entry is needed. After linking, start a fresh session and ask it to use `reviewer`, `investigator`, or `design-analyst` by name. Codex model IDs need to be available in your client and account; adjust the `model` and `model_reasoning_effort` fields if needed.

Native definitions apply only when the launcher uses that harness's subagent system. A tool can use Codex as its backend but launch subagents itself; in that case, the Codex TOML does not control the role or model. Verify the registered role and, where reported, the effective model in the tool you actually use. A successful Codex CLI test does not verify another launcher.

The native prompts are self-contained. When changing a role, update its [portable brief](agents/docs/agent-guidelines/subagents/) and both native prompts together. The roles are instructed to leave project files unchanged; this does not create a separate read-only sandbox.

### Validate subagent definitions

After changing a brief or definition, run `python3 scripts/validate-subagents.py` from the repo root. It requires Python 3.11+ (for `tomllib`) and Mike Farah's `yq` v4 (for YAML). It checks both formats against this repo's expected fields and flags missing roles or drift from the portable prompts. If you intentionally adopt a new vendor field, update the validator's field list along with the definition.

After upgrading Claude Code or Codex, start a fresh session in that harness and launch each named role for a small read-only task. Confirm that the role is discoverable and check its actual model if the harness reports it. The static check cannot verify vendor discovery, model access, or runtime behavior.

## Live paths

- `~/.config/agents` -> `~/dev/dotfiles/agents`
- `~/.config/nvim` -> `~/dev/dotfiles/nvim`
- `~/.zshrc` -> `~/dev/dotfiles/zshrc/.zshrc`

## Prerequisites on a new machine

Install at least:

- `git`
- `zsh`
- `nvim`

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
```

Back up any existing config you want to keep:

```sh
mv ~/.config/agents ~/.config/agents.backup
mv ~/.config/nvim ~/.config/nvim.backup
mv ~/.zshrc ~/.zshrc.backup
```

Create the symlinks:

```sh
mkdir -p ~/.config
ln -s ~/dev/dotfiles/agents ~/.config/agents
ln -s ~/dev/dotfiles/nvim ~/.config/nvim
ln -s ~/dev/dotfiles/zshrc/.zshrc ~/.zshrc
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

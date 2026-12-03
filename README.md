# dotfiles

This repository tracks configuration and reusable agent instructions for:

- `agents/`
- `nvim/`
- `zshrc/`

## Agent instructions

The root [`AGENTS.md`](AGENTS.md) points to the [canonical agent instructions](agents/AGENTS.md). The canonical file holds shared rules and links to guides under [`agents/docs/agent-guidelines/`](agents/docs/agent-guidelines/). Load each guide only when its task trigger applies.

### Harness setup

For use outside this checkout, complete the setup below and configure your harness to load `~/.config/agents/AGENTS.md`.

If the harness requires an adapter, point it to that canonical file rather than duplicating its contents. Check the harness documentation for its current adapter location, import syntax, and format.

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

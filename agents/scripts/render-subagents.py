#!/usr/bin/env python3
"""Render and validate native subagent definitions.

Keep in Python: uses the standard-library TOML parser (`tomllib`) to verify Codex output.
"""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import tomllib


AGENTS = Path(__file__).resolve().parents[1]
BRIEFS = AGENTS / "subagents"
HARNESSES = ("claude", "codex", "antigravity")
ANTIGRAVITY_MODELS = {"inherit", "flash", "pro"}
ANTIGRAVITY_TOOLS = {"read_file", "run_command", "send_message"}
CODEX_EFFORTS = {"minimal", "low", "medium", "high", "xhigh"}
TOOL_NAMES = {tool.lower(): tool for tool in ("Read", "Grep", "Glob", "Bash")}
EFFORTS = {"default", "low", "medium", "high", "xhigh", "max"}


def unique_fields(pairs):
    fields = {}
    for key, value in pairs:
        if key in fields:
            raise ValueError(f"duplicate YAML key: {key}")
        fields[key] = value
    return fields


def read_brief(brief):
    parts = brief.read_text(encoding="utf-8").strip().split("\n\n", 2)
    if len(parts) != 3 or not parts[0].startswith("# ") or not parts[2].startswith("**Inputs:**"):
        raise ValueError(f"{brief.name}: expected a title, description, and instructions starting with Inputs")
    title, description, body = parts
    return description, f"You are the {title[2:].lower()}.\n\n{body}"


def render_antigravity(role, description, prompt, settings):
    if not isinstance(settings, dict) or settings.keys() != {"model", "tools"}:
        raise ValueError(f"{role}: expected model and tools")
    model, tools = settings["model"], settings["tools"]
    if not isinstance(model, str) or model not in ANTIGRAVITY_MODELS:
        raise ValueError(f"{role}: expected an Antigravity model tier: inherit, flash, or pro")
    if not isinstance(tools, list) or not all(
        isinstance(tool, str) and tool in ANTIGRAVITY_TOOLS for tool in tools
    ) or len(set(tools)) != len(tools) or "send_message" not in tools:
        raise ValueError(f"{role}: expected distinct Antigravity tools including send_message")
    fields = [
        f"name: {json.dumps(role)}",
        f"description: {json.dumps(description, ensure_ascii=False)}",
        f"model: {model}",
        "subagent: true",
        "mainAgent: false",
        "commandExecutionPolicy: sandbox",
        "tools:",
        *(f"  - {tool}" for tool in tools),
    ]
    return "\n".join(["---", *fields, "---", "", prompt, ""])


def render(harness, role, description, prompt, settings):
    if harness == "antigravity":
        return render_antigravity(role, description, prompt, settings)
    if not isinstance(settings, dict) or settings.keys() != {"model", "effort", "tools"}:
        raise ValueError(f"{role}: expected model, effort, and tools")
    model, effort, tools = (settings[key] for key in ("model", "effort", "tools"))
    if not isinstance(model, str) or not model.strip():
        raise ValueError(f"{role}: model must be a non-empty string")
    allowed_efforts = CODEX_EFFORTS if harness == "codex" else EFFORTS
    if not isinstance(effort, str) or effort not in allowed_efforts:
        raise ValueError(f"{role}: invalid effort {effort!r}")
    if not isinstance(tools, list) or not tools or not all(
        isinstance(tool, str) and tool in TOOL_NAMES for tool in tools
    ) or len(set(tools)) != len(tools):
        raise ValueError(f"{role}: tools must be a non-empty list of distinct names from {', '.join(TOOL_NAMES)}")
    scalars = {"name": role, "description": description, "model": model}
    if harness == "codex":
        scalars.update(model_reasoning_effort=effort, developer_instructions=prompt)
        output = "".join(f"{key} = {json.dumps(value, ensure_ascii=False)}\n" for key, value in scalars.items())
        if tomllib.loads(output) != scalars:
            raise ValueError(f"{role}: could not round-trip Codex TOML")
        return output
    fields = [f"{key}: {json.dumps(value, ensure_ascii=False)}" for key, value in scalars.items()]
    if effort != "default":
        fields.append(f"effort: {effort}")
    fields.append("tools: " + ", ".join(TOOL_NAMES[tool] for tool in tools))
    return "\n".join(["---", *fields, "---", "", prompt, ""])


def render_harness(harness, briefs):
    source = AGENTS / harness / "subagents.yml"
    try:
        result = subprocess.run(
            ["yq", "-p=yaml", "-o=json", ".", str(source)], text=True, capture_output=True, check=True,
        )
        settings = json.loads(result.stdout, object_pairs_hook=unique_fields)
        if not isinstance(settings, dict) or settings.keys() != briefs.keys():
            raise ValueError("expected exactly one entry for each portable role brief")
        return {role: render(harness, role, *brief, settings[role]) for role, brief in briefs.items()}
    except subprocess.CalledProcessError as error:
        raise ValueError(f"{harness}/subagents.yml: {error.stderr.strip()}") from error
    except ValueError as error:
        raise ValueError(f"{harness}/subagents.yml: {error}") from error


def existing_roles(harness, directory):
    if harness == "codex":
        paths = directory.glob("*.toml")
    elif harness == "antigravity":
        paths = sorted(directory.glob("*.md")) + sorted(directory.glob("*/agent.md"))
    else:
        return {}
    roles = {}
    for path in paths:
        if not path.is_file():
            continue
        try:
            text = path.read_text(encoding="utf-8")
            if harness == "codex":
                metadata = tomllib.loads(text)
            else:
                match = re.match(r"\A---[ \t]*\n(.*?)^---[ \t]*$", text, re.MULTILINE | re.DOTALL)
                if not match:
                    continue
                result = subprocess.run(
                    ["yq", "-p=yaml", "-o=json", "."], input=match[1], text=True, capture_output=True, check=True,
                )
                metadata = json.loads(result.stdout)
        except (ValueError, subprocess.CalledProcessError):
            continue  # Invalid definitions still get filename protection during installation.
        if isinstance(metadata, dict) and isinstance(metadata.get("name"), str):
            roles[metadata["name"]] = path
    return roles


def install_missing(harness, definitions):
    home = Path.home()
    if harness == "codex":
        directory = Path(os.environ.get("CODEX_HOME") or home / ".codex").expanduser() / "agents"
        suffix = ".toml"
    elif harness == "antigravity":
        directory = home / ".gemini/config/agents"
        suffix = ".md"
    else:
        directory = home / ".claude/agents"
        suffix = ".md"
    directory.mkdir(parents=True, exist_ok=True)
    registered = existing_roles(harness, directory)
    with tempfile.TemporaryDirectory(prefix=".subagent-setup-", dir=directory) as staging:
        for role, definition in definitions.items():
            if role in registered:
                print(f"Kept existing {registered[role]}")
                continue
            if harness == "antigravity":
                nested = directory / role / "agent.md"
                if nested.exists() or nested.is_symlink():
                    print(f"Kept existing {nested}")
                    continue
            filename = f"{role}{suffix}"
            destination = directory / filename
            draft = Path(staging) / filename
            draft.write_text(definition, encoding="utf-8")
            try:
                destination.hardlink_to(draft)
            except FileExistsError:
                print(f"Kept existing {destination}")
            else:
                print(f"Installed {destination}")


def main():
    parser = argparse.ArgumentParser(description="Render native agent files from shared briefs and YAML settings.")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--role", help="Print one native agent definition to stdout")
    mode.add_argument("--check", action="store_true", help="Validate role sources and render every definition without writing files")
    mode.add_argument("--install-missing", action="store_true", help="Install only missing definitions in the selected harness's user directory")
    parser.add_argument("--harness", choices=HARNESSES, help="Select a harness (default: Claude for --role and --install-missing, all for --check)")
    args = parser.parse_args()
    try:
        briefs = {brief.stem: read_brief(brief) for brief in sorted(BRIEFS.glob("*.md"))}
        if not briefs:
            raise ValueError(f"No portable role briefs in {BRIEFS}")
        if any(not re.fullmatch(r"[a-z0-9-]+", role) for role in briefs):
            raise ValueError("role names must contain only lowercase letters, digits, and hyphens")
        if args.install_missing:
            harness = args.harness or "claude"
            install_missing(harness, render_harness(harness, briefs))
        elif args.role is not None:
            if args.role not in briefs:
                raise ValueError(f"unknown role: {args.role}")
            print(render_harness(args.harness or "claude", briefs)[args.role], end="")
        else:
            harnesses = (args.harness,) if args.harness else HARNESSES
            for harness in harnesses:
                render_harness(harness, briefs)
                print(f"Validated {len(briefs)} {harness} roles.")
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()

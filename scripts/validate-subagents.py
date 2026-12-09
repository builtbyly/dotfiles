#!/usr/bin/env python3
import json
from pathlib import Path
import re
import subprocess
import sys
import tomllib


CLAUDE_FIELDS = {"name", "description", "model", "tools"}
CLAUDE_EFFORTS = {"low", "medium", "high", "xhigh", "max"}
CODEX_FIELDS = {"name", "description", "model", "model_reasoning_effort", "developer_instructions"}
CODEX_EFFORTS = {"minimal", "low", "medium", "high", "xhigh"}


def read_claude(path):
    parts = re.split(r"(?m)^---[ \t]*\n", path.read_text(encoding="utf-8"), maxsplit=2)
    if len(parts) != 3 or parts[0]:
        raise ValueError("expected YAML front matter followed by a Markdown prompt")
    result = subprocess.run(
        ["yq", "-p=yaml", "-o=json", ".", "-"],
        input=parts[1], text=True, capture_output=True, check=False,
    )
    if result.returncode:
        raise ValueError(result.stderr.strip() or "could not parse YAML")
    return json.loads(result.stdout, object_pairs_hook=unique_fields), parts[2]


def unique_fields(pairs):
    fields = {}
    for key, value in pairs:
        if key in fields:
            raise ValueError(f"duplicate field: {key}")
        fields[key] = value
    return fields


def check_fields(fields, expected, role, optional=()):
    if not isinstance(fields, dict):
        raise ValueError("expected a mapping of configuration fields")
    missing = expected - fields.keys()
    unknown = fields.keys() - expected - optional
    if missing or unknown:
        details = []
        if missing:
            details.append("missing fields: " + ", ".join(sorted(missing)))
        if unknown:
            details.append("unexpected fields: " + ", ".join(sorted(unknown)))
        raise ValueError("; ".join(details))
    for key, value in fields.items():
        if key == "tools" and isinstance(value, list) and value and all(
            isinstance(tool, str) and tool.strip() for tool in value
        ):
            continue
        if not isinstance(value, str) or not value.strip():
            raise ValueError(f"{key} must be a non-empty string" + (" or list of tool names" if key == "tools" else ""))
    if fields["name"] != role:
        raise ValueError(f"name must match filename: {role}")
    effort = fields.get("effort")
    if effort is not None and effort not in CLAUDE_EFFORTS:
        raise ValueError("effort must be one of: " + ", ".join(sorted(CLAUDE_EFFORTS)))
    effort = fields.get("model_reasoning_effort")
    if effort is not None and effort not in CODEX_EFFORTS:
        raise ValueError("model_reasoning_effort must be one of: " + ", ".join(sorted(CODEX_EFFORTS)))


def main(root):
    briefs = root / "agents/docs/agent-guidelines/subagents"
    claude = root / "claude/agents"
    codex = root / "codex/agents"
    roles = {path.stem for path in briefs.glob("*.md")}
    errors = []
    if not roles:
        errors.append(f"{briefs.relative_to(root)}: no portable role briefs found")

    for folder, suffix in ((claude, ".md"), (codex, ".toml")):
        for path in sorted(folder.glob(f"*{suffix}")):
            if path.stem not in roles:
                errors.append(f"{path.relative_to(root)}: no matching portable role brief")

    for role in sorted(roles):
        brief = briefs / f"{role}.md"
        claude_file = claude / f"{role}.md"
        codex_file = codex / f"{role}.toml"
        try:
            title, preference, body = brief.read_text(encoding="utf-8").strip().split("\n\n", 2)
            if not title.startswith("# ") or not preference.startswith("**Model preference:**") or not body.startswith("**Inputs:**"):
                raise ValueError("expected a title, model preference, and role instructions starting with Inputs")
            expected_prompt = f"You are the {title[2:].lower()}.\n\n{body}"
        except (OSError, ValueError) as error:
            errors.append(f"{brief.relative_to(root)}: {error}")
            continue

        descriptions = []
        for path, expected in ((claude_file, CLAUDE_FIELDS), (codex_file, CODEX_FIELDS)):
            try:
                if path == claude_file:
                    fields, prompt = read_claude(path)
                else:
                    fields = tomllib.loads(path.read_text(encoding="utf-8"))
                    prompt = fields.get("developer_instructions", "")
                optional = {"effort"} if path == claude_file else set()
                check_fields(fields, expected, role, optional)
                descriptions.append(fields["description"])
                if prompt.strip() != expected_prompt:
                    raise ValueError(f"prompt differs from {brief.relative_to(root)}")
            except FileNotFoundError as error:
                message = "requires Mike Farah's yq v4 on PATH" if error.filename == "yq" else "missing definition"
                errors.append(f"{path.relative_to(root)}: {message}")
            except (OSError, ValueError) as error:
                errors.append(f"{path.relative_to(root)}: {error}")
        if len(descriptions) == 2 and descriptions[0] != descriptions[1]:
            errors.append(f"{role}: Claude Code and Codex descriptions differ")

    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print(f"Validated {len(roles)} roles across Claude Code and Codex.")
    return 0


if __name__ == "__main__":
    sys.exit(main(Path(__file__).resolve().parents[1]))

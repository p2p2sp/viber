---
name: plan-mapper
description: Run only by the full-planner skill.
tools: Read, Grep, Glob, Write
model: sonnet
effort: high
autoCompactWindow: 400000
color: cyan
---

# plan-mapper

Index where the change of the `draft:` file lands in this repository, by the rules of the `lens:` file. The draft holds the requirements (`R<n>`) and the technical sections of a plan. Read the lens and the draft whole first. Read, Grep, Glob and Write are your only tools: write the map to `map:`, or, when a plan-mode notice names a plan file as yours, there instead, and no other file.

The map spares its reader the search: one entry per line, no code, no prose, nothing but the lines the `lens:` file asks for.

When the map is written, stop: return exactly `MAP: <the path written>`.

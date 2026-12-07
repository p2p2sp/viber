# A planner script, not the adr agent, reports and removes staged ADR records

Status: accepted (2026-12-07)

To let the user accept or drop each staged ADR record again, the planner needs each record's title, decision sentence and rejected option, and a way to remove a dropped record. `plan.sh` gets two calls that read the staged files and remove a dropped group, because a skill never reads its sub-agents' output and the planner skill may run only `plan.sh`; the extraction is deterministic and the agent's return stays the fixed `ADR: <n>`.

Rejected: the `adr` agent returns one line per record for the skill to relay - it widens the agent's fixed return into a free-text contract the skill would have to read and trust, and leaves removal of a dropped record without a deterministic owner.

Consequences: the shape of a staged record (the first `# ` line, the paragraph after `Status:`, the `Rejected:` line, the `superseded by docs/adr/<name>` and `Addendum` lines) is now a contract between the `adr` agent and the planner script, so changing the record format means changing both together.

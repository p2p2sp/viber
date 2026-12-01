# The short-plan session fixes its plan from the reviewer's report

Status: accepted (2026-12-01)

The short plan now gets one review by a read-only `simple-reviewer` agent before it goes to the user's approval. On `FAIL` the `simple-plan` session reads the agent's report file and fixes the plan itself. This is a deliberate exception to the rule that a skill never reads its sub-agents' output. The Simple flow has no writer agent: the session wrote the plan, and in plan mode only the session can edit the plan file and knows what the conversation settled.

Rejected: the reviewer edits the plan itself - in plan mode an agent writes only to a file of its own, and it lacks the conversation that settled the plan's behaviours, so it could not tell a fact proven in the code from a choice between behaviours.

Consequences: the report file's content, not only the `VERDICT:` and `REVIEW:` lines, is now a contract between the agent and the skill, so the skill and the agent must change together. Moving the fix into the agent later would mean changing the agent's tools and return, the skill and the project's rule exception together.

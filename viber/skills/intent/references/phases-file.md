# Phases file

Ask the user nothing. `Write` the file of the `phases:` line of `spec-paths.sh` (a path under the repository root), in the conversation's language:

- First the facts shared by the phases, as `- ` lines.
- Then every phase in build order: a heading `### P<n> - <title>`, numbered from 1 without gaps, the only `###` lines of the file. Under it, as `- ` lines: its behaviours, then everything else the interview settled for it (each decision, with the rejected option and the reason the interview gave for it, edge cases, what was left out, what must keep working).
- Add nothing the interview did not settle.

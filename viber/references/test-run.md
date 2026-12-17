# Running a test or build command

Follow these rules for every such command you run.

## Start and log

- Run the command as one foreground Bash call with `timeout: 600000`. Never `run_in_background`, never a pipe, and never `tail`, `head` or `grep` on the command line.
- Write the whole output to a log file, and write the command's own exit code as the last line of that log, as `exit=<code>`:

```
mkdir -p "<log dir>" && <command> > "<log>" 2>&1; echo "exit=$?" >> "<log>"
```

- The log path is the one the agent's own rule names.

## Command moved to the background

A foreground call that reaches its timeout is not killed. The harness moves the command to the background, and the result says so. Wait for it in the same turn:

- Each wait is a foreground Bash call that checks the log every 5 seconds and ends on its own after 590 seconds, before the call's 600000 ms timeout:

```
for i in $(seq 1 118); do grep -q '^exit=' "<log>" && break; sleep 5; done; grep -c '^exit=' "<log>"
```

- At most 5 wait calls.
- A wait that prints `1` ends the wait. The run is then read as below.
- After the fifth wait with no `exit=` line, the agent stops the command (see the next section). The run is unread and is not run once more. It ends as a second unread run does, by the reading agent's own rule.

## Never while a command runs

- Never end the turn while a command you started still runs.
- Before returning, stop every process you started, including the child processes that a test host or a build server left running, bar the environment below.

## Environment of the integration tests

- Before a command that runs integration tests: start their environment by the command the project instructions name, once, when it is not up. They name none: start nothing, never guess one.
- Never stop that environment: the other agents of the build share it.
- Integration tests cannot start when Docker is off, the project instructions name no start command, or the start command fails. They are then not run, and the reason is reported, never as a failing test.

## Reading the result

- Read the whole log, never a cut of it: the Read tool with `allow_large: true` and no `offset` or `limit`, or a Grep of the whole file with `head_limit: 0`.
- The result is the runner's summary of every test project or suite the command ran: for example the `Passed!` or `Failed!` line of each `dotnet test` project, or the totals line of a suite. For a build command with no test project, the summary is the build tool's own final result line.
- A nonzero exit code with the summaries present is a result to report. It is not an unread run.

## Unread run

A run is unread when any of these holds:

- the log has no `exit=` line;
- the log is incomplete, meaning the command stopped before it finished writing its output;
- the summary of a test project or suite the command ran is missing from the log.

An unread run is run once more, with the same command, into a new log file. The first log is kept beside it and never overwritten. The second run follows every rule of this file, the waits included. If it is unread too, the reading agent's own rule decides what follows.

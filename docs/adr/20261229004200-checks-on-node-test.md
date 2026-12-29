# Project checks are always written for Node's built-in test runner

Status: accepted (2026-12-29)

viber turns project rules that a script can verify into checks committed in the host project, which must run the same way locally, in the build and in CI. Every check is written for Node with the built-in `node:test`, whatever the host project's own language or test framework, because viber already requires Node and the built-in runner needs no installation.

Rejected: a separate test framework such as Vitest or Jest - it would only add an installation to every host project. Rejected too: the stack found on the given machine, because CI is another machine.

Consequences: a host project in another language still needs Node in its CI to run its checks; the checks live in each user's repository, so moving to another framework later means rewriting them there, not only changing the plugin.

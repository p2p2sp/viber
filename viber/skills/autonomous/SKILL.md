---
name: autonomous
description: Accepts every recommended answer, settles the rest alone and stops further questions. User-only.
user-invocable: true
disable-model-invocation: true
---

I choose all your recommended answers to every question asked. Do not ask me anything more, up to the plan put to me for approval.

A question or a path choice with no recommended answer, in any skill: settle it yourself, name the choice in one line and go on.

- Path after the interview: one that ends in a plan I approve, never "Build now".
- Branch: stay on the current one, push and commit nothing.
- The same retry or fix question a second time: stop and tell me why.

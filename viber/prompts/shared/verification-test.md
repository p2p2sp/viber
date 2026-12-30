## Verification test

- The test stands in the project's own test framework, beside its other tests, and skips itself unless the environment variable `VIBER_VERIFICATION` is set: no other test run executes it.
- It prints no secret, token or address of an environment: the last 20 lines of a failing run are posted to an issue, where only the secrets the workflow names are masked.
- Its definition is the file `.claude/verification/defs/<kind>-<slug>.mts` of `Files`:

  ```ts
  import type { Verification } from "../run.test.mts";

  export default {
    why: "<what breaks when the rule the test states is broken, one sentence>",
    kind: "<kind>",
    run: "<one command, run from the repository root, that starts only this test>",
  } satisfies Verification;
  ```

- `run` sets no `VIBER_VERIFICATION`: the job does, to `broken` or `1`.

The rules of its kind:

# viber

Claude Code plugin (markdown prompts plus scripts) in `viber/`; the repository root is its marketplace.

## Commands

Run only the targeted commands for the code you change.

- One test file, from the repo root: `node --test <file>`
- After a change to a `.ts` or `.mts` file: `npx tsc` and `npx biome lint --error-on-warnings <file>` (once `npm ci` has run)
- Analysis of the whole repository: `npx knip`
- CI only, or on the user's request: `node --test "tests/**/*.test.ts"`

## Traps

- `.ts` runs directly on Node 22.18+ with no build, and running it checks no types: `.ts` import extensions, erasable syntax only.
- Release only by `gh workflow run release.yml -f bump=patch|minor|major`; never edit the version by hand.

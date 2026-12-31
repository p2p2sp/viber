# design

## Lens

The look, motion and wording of the interface as they are or as the user has decided them, in the open DESIGN.md format (version alpha). A fact belongs here when an agent building a new screen without it would produce one that looks or reads foreign to the product.

Pointer condition: before creating or changing a user interface, its styles or its copy

- Record a design, never invent one. The user wants a look proposed or judged: name `/viber:ui-designer`, or `/viber:ui-prototype` to compare variants.
- The repository has no interface, neither graphical nor terminal: say so and write nothing, unless the user names one to come.

## Read first

- `DESIGN.md` or a brand guide in the repository: decisions already written. Take them over, ask about each one the code contradicts, and tell the user that two design documents will drift: one should go.
- Token definitions prove names and values: `@theme` and `:root` in CSS, theme scopes (`.dark`, `[data-theme]`, `prefers-color-scheme`), `tailwind.config.*`, `*.tokens.json`, theme objects of a UI library, native resources (Compose or Flutter theme, asset catalog, `colors.xml`), terminal style definitions.
- Component directory, Storybook, `components.json`: which components exist and their variants. The number of imports shows which of two similar ones is alive.
- Three or four central screens: which tokens are really used, raw values beside them, focus styles, reduced motion, empty and error states.
- Locale files, else strings in the screens: capitalization, form of address, label grammar, languages.
- Accessibility linters and tests in the configuration: what is enforced, not what is promised.

Take the tokens from there, never from the user:

- Follow aliases to a literal value: no `var()`, `calc()`, `theme()` or `clamp()` in the front matter. A fluid size: its maximum, the range in prose. Bare HSL channels: wrap them in `hsl()`.
- Units: `px`, `em`, `rem`, and `ms` for a duration. Native `dp`, `sp` and `pt`: write `px` and say so in Layout.
- Keep the code's token names without their prefix (`--color-`). The main interactive color is always `primary`: when the code calls it otherwise, its bullet in Colors carries the code's name.
- Only tokens with a role that the screens use: no whole palette ramps, no untouched framework defaults. At most about 20 colors a theme, 10 type levels, 8 steps a scale.
- Shadows, breakpoints and z-index have no token group: they go in prose.
- No token files: count the repeated raw values, show the most frequent as candidates and let the user choose the canonical ones.

## Ask

1. Is the present look the target? Good: yes, or which screens show the target and which are legacy. With two styles in the code, name both and ask which one wins.
2. What concrete thing does the look come from or resemble, and what does that rule out? Good: a specific object, place, publication or product. Challenge "modern, clean, professional": offer two specific references that fit the screens.
3. What is each main color reserved for, and where must it never appear? Challenge "for accents": ask about one screen where it would be wrong.
4. When code and document differ, which wins? Recommend the code where token files exist, else the document.
5. For each pair of similar components or stray values you found: which is canonical?
6. Which generated or contributed screens had to be redone, and why? Each answer is a line of Do's and Don'ts. Challenge a rule that would suit any product.
7. How does the product speak, and how does it never? Show two real strings that disagree and ask which is right.
8. Which accessibility level is a commitment, and which gaps are accepted? Challenge "accessible" and "WCAG": version, level, surfaces. State the gaps the screens show.
9. What must never move? Only where the code animates.

The look is not decided yet: ask only for the reference (2), what it must never be, voice (7), accessibility (8) and any fixed brand asset. Then offer both ways: settle the look first with the skills named in Lens and run this one again, or write the document now by the undecided case below.

## New project

- Sources are brand assets, a style guide, exports of a design tool and products the user names. The look is decided there: take the tokens from them. It is not: follow the undecided case in `Ask`.
- The document wins until a token file exists. Drop `Token source`, `in code` names and `Source`.
- `Components`: only those the first screens need.

## Sections

`{{...}}` marks a placeholder and never survives. A single-brace `"{colors.primary}"` is the format's own token reference: it belongs in the finished `components` tokens, always in quotes, and points to one defined token, never to a group.

Front matter, required:

- Repeat an entry for each token, delete every key and group without a value. Quote colors, font families, references and any text with a colon.
- `light` and `dark` only when both themes ship: roles that change go there under the same names, the others stay at the top level. `components` then refer to the default theme.
- A flat and a grouped name never flatten to the same one (`primary-light` and `primary.light`).
- `components`: only the main ones, with states as entries of their own (`button-primary-hover`). Properties: `backgroundColor`, `textColor`, `typography`, `rounded`, `padding`, `size`, `height`, `width`; anything else in prose.
- `omitted` lists each of `colors`, `typography`, `spacing`, `rounded`, `motion`, `components` that has no tokens, with the reason, and nothing else. None missing: delete the key.
- Undecided look: no invented tokens. Each open group goes to `omitted` with the reason `Not settled: <question>`; the required sections Colors, Typography and Components carry the same line.

Body, exact headings in the template's order, no `##` heading twice, no `yaml` code block, no token value repeated in prose:

- Overview, required: at most 5 sentences and the bullets. No token file: drop `Token source`.
- Colors, required: one bullet for each role that can be misused, pairs in one bullet.
- Typography, required, except in a terminal interface: one bullet a level.
- Layout, optional: at most 6 bullets.
- Elevation & Depth, optional: also when depth is deliberately flat.
- Shapes, optional.
- Motion & Micro-interaction, optional.
- Voice & Content Strategy, required: one line a bullet. Terminology only names `PROJECT.GLOSSARY.md`, never its terms; drop that clause when the file does not exist and offer to write it with `/viber:project glossary`.
- Components, required: one bullet for each component an agent might rebuild or confuse, at most 12.
- Do's and Don'ts, optional: at most 8, none that repeats a section.
- Accessibility, required: an addition to the format, which preserves unknown sections, so it stays last. Contrast exceptions are accepted gaps; reduced motion stays in Motion.

## Belongs elsewhere

- Users, positioning, supported platforms: PRODUCT. Overview says how the look feels, not whom it serves.
- Domain terms and forbidden synonyms: GLOSSARY.
- UI framework, styling library, state and folder structure: ARCHITECTURE.
- Accessibility and visual regression tests: TESTING. Behaviour when a backend fails: RELIABILITY; only the wording of the message is here.
- How to write component code: `.claude/rules/`. Why a look was chosen over another: `docs/adr/`.

## Check

- No `{{` or `}}` is left; the file starts with `---`, and `version` and `name` are set.
- Every single-brace reference names a token defined in the front matter.
- `primary` exists when any color does; each token group is either defined or in `omitted`, never both.
- Every value is a literal in an allowed unit and stands in the token source or was confirmed.
- Every `@` path in a code span is relative to the repository root and exists.
- Overview names something specific: the description would not fit a competitor.
- At most about 150 lines, 200 with two themes: cut tokens without a role first.
- Then offer the format's linter once, as optional: the user runs `! npx @google/design.md lint PROJECT.DESIGN.md`, which downloads the package from npm. Never run or install it yourself. From its output fix every `error`; `orphaned-tokens` warnings on roles only the screens or the second theme use are expected.

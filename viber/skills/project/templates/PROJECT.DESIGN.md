---
version: alpha
name: "{{product name}}"
description: "{{the look in one sentence}}"
omitted:
  - section: {{token group with no tokens: colors, typography, spacing, rounded, motion or components}}
    reason: "{{why it has none, or Not settled: the open question}}"
colors:
  primary: "{{CSS color}}"
  {{role, the same in every theme}}: "{{CSS color}}"
  light:
    {{role that changes with the theme}}: "{{CSS color}}"
  dark:
    {{the same role}}: "{{CSS color}}"
typography:
  {{level}}:
    fontFamily: "{{font family}}"
    fontSize: {{px, em or rem}}
    fontWeight: {{number}}
    lineHeight: {{multiplier or dimension}}
    letterSpacing: {{px, em or rem}}
rounded:
  {{step}}: {{px, em or rem}}
spacing:
  {{step}}: {{px, em or rem}}
motion:
  {{purpose}}:
    duration: {{ms}}
    timingFunction: "{{CSS easing}}"
components:
  {{component or component-variant}}:
    backgroundColor: "{{reference to a color token}}"
    textColor: "{{reference to a color token}}"
    typography: "{{reference to a typography token}}"
    rounded: "{{reference to a rounded token}}"
    padding: "{{reference to a spacing token, or a dimension}}"
---

# Design

## Overview

{{the specific reference the look comes from, what it carries over and what it rules out}}

- Character: {{density, contrast, ornament, each as a choice between two ends}}
- Themes: {{the themes shipped and the default one}}
- Token source: `@{{path of the token file from the repository root}}`; on a difference {{the code or this document}} wins

## Colors

{{the palette strategy in one sentence}}

- **{{color name}}** (`{{token}}`, in code `{{name in code}}`): {{what it is for}}; never {{what it is not for}}

## Typography

{{the role of each font family in one sentence}}

- `{{level}}`: {{where it is used}}

## Layout

- Grid: {{layout model, maximum width, columns}}
- Breakpoints: {{name and width of each, and what changes there}}
- Rhythm: {{which spacing step separates what}}

## Elevation & Depth

{{what conveys hierarchy: shadow, border or tone}}

- {{level}}: {{exact shadow, border or surface token}}, for {{surfaces}}

## Shapes

- `{{rounded step}}`: {{elements that use it}}

## Motion & Micro-interaction

- Moves: {{what moves, with which motion token}}
- Never moves: {{what stays still}}
- Reduced motion: {{what replaces the movement}}

## Voice & Content Strategy

- **Tone of voice:** {{two or three adjectives, each with what it rules out}}
- **Capitalization:** {{case of headings, buttons, labels and menu items}}
- **Terminology:** {{interface languages and form of address}}; the names of concepts are in `PROJECT.GLOSSARY.md`
- **Button and action labels:** {{grammar of a label}}
- **Empty, loading, and error states:** {{what each one says and offers}}
- **Numbers, dates, and units:** {{formats}}

## Components

Source: `{{directory or package of the components}}`

- **{{component}}** (`{{name in code}}`): {{when to use it, and which one to use in the neighbouring case}}

## Do's and Don'ts

- Do {{a rule of this project no section above states}}
- Don't {{a mistake somebody made here, or would}}

## Accessibility

- Standard: {{standard and level the interface commits to}}
- Keyboard and focus: {{focus indicator and what must work without a pointer}}
- Targets and text: {{minimum target size, and the text scaling the layout survives}}
- Accepted gap: {{surface, what fails there, and who accepted it}}

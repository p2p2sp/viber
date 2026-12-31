# Testing

## Test Levels

{{the level that carries the confidence, and why}} {{which level to choose when two fit}}

### {{level}}

- Proves: {{what a pass at this level shows}}
- Runs against: {{what is real, what is replaced}}
- Not here: {{cases that go to another level, and which}}
- Location: {{directory or file pattern}}

## Not Tested

- **{{area}}**: {{reason}}. Until: {{what would change the decision}}.

## Fixtures and Test Data

- {{what}}: {{the factory, seed or file to use, or the limit on it}}

## Mocking

Never mocked, at any level:

- {{dependency}}: {{what tests use, and why it stays real}}

Replaced:

- {{dependency}}: {{levels, or all}}, by {{fake, stub or recording, by name}}, {{how it stays true to the original}}

## Enough Coverage

- New behaviour: {{tests it owes, by level}}
- Bug fix: {{tests it owes}}
- Refactor: {{tests it owes}}
- Owes more: {{areas, and what more}}
- Threshold: {{number and the tool that enforces it, or none}}

## Traps

- **{{symptom}}**: {{cause}}. {{what to do}}.

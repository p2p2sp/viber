# Reliability

{{What runs, where, and who depends on it.}} A line marked `Intended:` is required but not built yet; every other line holds today.

## Critical Paths

- **{{path}}**: {{outcome it must deliver, and to whom}}. Worst failure: {{what is lost or broken, and for whom}}.

## Targets

- **{{path}}**: {{indicator}} {{target}} over {{window}}. Measured: {{where}}. When missed: {{what the team does}}.

## Failure Behaviour

- **{{what fails}}** ({{hard or soft}}, {{paths it touches}}): {{what the user or caller gets}}. Work in hand: {{kept, retried, rolled back or lost}}.

## Retries and Idempotency

- Retries: {{the layer that retries}}, {{which errors}}, limit in {{setting}}. After the last attempt: {{what happens}}.
- Timeouts: {{which calls carry one}}, set in {{setting}}.
- Safe to repeat: {{operation}}, by {{key or mechanism}}.
- Never repeat: {{operation}}, {{what a second run would do}}.

## Data and Recovery

- **{{data set}}**: {{where the original lives, or what it is rebuilt from}}. Accepted loss: {{how much recent data}}. Back within: {{time}}. Restore: {{when and how it was last carried out, or never tried}}.

## Observability

- **{{path or silent failure}}**: {{signal that shows it}}, reaches {{who, and how}}.

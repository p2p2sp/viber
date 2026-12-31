# Security

## Scope

{{What the system is and how it is exposed, one or two sentences.}}

- In scope: {{components and deployments this model covers}}
- Out of scope: {{component, deployment or actor}}: {{who answers for it}}

## Assets

- **{{asset}}**: {{harm if it is read, changed or lost}}

## Trust Boundaries

- **{{less trusted side}} -> {{more trusted side}}**: {{what crosses}}; untrusted until {{named check or component}}

## Adversaries

- **{{actor}}**: can {{access and capabilities}}; wants {{asset}}
- Trusted: {{actor}}, with {{the power it holds}}

## Invariants

### {{Authorization, Data Isolation, Secrets, Redaction or another area}}

- **{{short name}}**: {{rule a diff can break}}. Stops: {{threat}}.{{ Enforced by: name of the mechanism, where one exists.}}

## Not Guaranteed

- {{protection a reader might assume}}: {{who must provide it, or "nobody"}}

## Accepted Risks

- **{{risk}}**: {{consequence}}. Accepted because {{reason}}, by {{role}}. Revisit when {{condition}}.

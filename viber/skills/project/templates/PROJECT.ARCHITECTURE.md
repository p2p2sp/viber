# Architecture

## Overview

{{what the system does, its kind and separately running parts, the idea that explains its structure}}

## Modules

- `{{module}}`: {{what it owns and why it is separate}}

## Boundaries

- {{X never depends on Y, or X reaches Y only through Z}}: {{what breaks, or the ADR}}. {{the check that enforces it, or that none does}}.

## Invariants

- {{what always or never holds across the system}}: {{what breaks, or the ADR}}. {{the check that enforces it, or that none does}}.

## Data Flow

- {{flow}}: {{trigger}} -> `{{module}}` -> `{{module}}` -> {{result}}
- {{data}}: {{the only module that writes it, the copy that wins}}

## External Systems

- {{system}}: {{what for}}, `{{the only module that talks to it}}`

## Cross-cutting Concerns

- {{concern}}: {{the entry or convention every module uses, what is forbidden beside it}}

## Stack

- {{technology imposed or ruled out}}: {{the constraint behind it}}

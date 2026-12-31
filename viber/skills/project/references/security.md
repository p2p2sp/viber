# security

## Lens

The threat model of this system and the security invariants a change must not break: what we protect, from whom, by which rules, and what we leave unprotected.

A fact belongs here when not knowing it lets a competent developer write or approve a change that harms an asset. An invariant belongs only when a reviewer can point at the diff line that breaks it. A rule true of any project ("validate input", "use HTTPS", "follow least privilege") does not.

Pointer condition: before changing authentication, authorization, data access, secrets, logging or the handling of untrusted input

## Read first

Code proves what is enforced where you looked, never that it is intended or holds everywhere. Documents prove intent, never enforcement. Where the two differ, handle it as a finding (`Sections`, Never in the file).

- `SECURITY.md`, `THREAT_MODEL.md`, `docs/`, ADRs: promises, exclusions, accepted risks. A threat model already there: ask whether this document replaces it, never keep two.
- Entry points (routes, handlers, consumers, webhooks, CLI arguments, parsed files, public API, deep links): the boundaries, and who reaches them.
- Authentication and permission code, middleware, policies: the roles, where the decision is made, which entry points skip it.
- Schema, migrations, query layer, row-level policies, cache keys, storage paths: the owner or tenant key and where it is applied.
- Configuration schema, `.env.example`, CI workflows, deployment files: names of secrets and who receives them. Never open a file that holds real values.
- Logger, error handler, analytics, calls to third parties and AI models: what leaves the system and what is redacted.
- Security tests: the invariants someone already found worth pinning.

## Ask

Turn what the code shows into a proposed invariant and ask for confirmation. Skip a question the kind of project rules out.

1. What would hurt most if it leaked, were changed or were lost, and whom? Good: two to five assets, ranked, each with its harm. Challenge "user data": which fields, whose, what follows.
2. Who might attack, and what access do they start with? Good: actors with capabilities, including a legitimate user, another tenant, the author of a file or message the system parses. Challenge "hackers", and "nobody, it is internal": ask what a stolen account or a malicious input file reaches.
3. Whom does the system trust completely? Good: named actors with the power they hold, such as an administrator who may run code. Challenge "our backend" where outside data passes through it.
4. Who may see or change what, and which exceptions are intended? Good: a rule per role and resource, with support access, sharing, public links and background jobs settled. Challenge "users see only their own data" until it names the owner key and the exceptions.
5. What must never reach a log, an error, analytics, a third party or a model prompt? Good: named fields and destinations. Challenge "nothing sensitive".
6. Where may each secret live, and which process or role may read it? Good: a named store and readers per class of secret. Challenge "in env variables": of which process, visible to whom.
7. What might a user or integrator think you protect, but you do not? Good: a named protection and who must provide it. Challenge "nothing".
8. Which risks did you accept knowingly? Good: consequence, reason, who accepted it, what would reopen it. Challenge "we will fix it later": that is an unfixed weakness, not an accepted risk.
9. Last: which incident or near miss should one of these rules have stopped, and does it? Take the missing rule, leave the incident out.

## New project

- Take assets, actors and entry points from `PROJECT.PRODUCT.md` and `PROJECT.ARCHITECTURE.md`, else from the user's description. Put questions 4 to 6 as decisions with options. Skip question 9.
- Invariants are the rules the first code must follow, with no `Enforced by`. Name the mechanism only where it is chosen.
- An open decision may stand as `Not settled: <question>`: nothing runs yet that it could expose. An update on existing code settles or removes each one.

## Sections

- `Scope`, required: the exposure and what the model covers. At most 3 bullets each way.
- `Assets`, required: at most 6, worst harm first. A secret by its name or class, never its value.
- `Trust Boundaries`, required: only crossings where trust changes, at most 8. Name the check as in the code.
- `Adversaries`, required: at most 6, each with a starting capability, then the trusted actors. An actor left out of the model goes to `Scope`.
- `Invariants`, required: at most 20, one `###` per area that has any. Name roles, resources, fields, destinations and mechanisms as in the code.
  - Shape: "Every <operation> on <resource> goes through <mechanism>", "<field> never reaches <destination>", "Only <component> reads <secret>".
  - State it as a rule for every change, never as a claim that all present code keeps it. A confirmed exception stands in the same bullet.
  - `Enforced by` only where one mechanism enforces it and you read it.
  - Authorization: where the decision is made, what is denied by default. Data Isolation: the owner or tenant key, also in caches, jobs, exports and search. Secrets: storage, readers, never in client code, logs or the repository. Redaction: field, destination, mechanism. Another area only for this system's own threats, such as sandboxing, signing or paths.
- `Not Guaranteed`, required: at most 8 protections a reader would wrongly assume.
- `Accepted Risks`, optional: at most 8 confirmed decisions. A role, never a person's name.

### Never in the file

Write as if the repository were public, also when it is private.

- An unfixed weakness: a missing or bypassable check, a vulnerable dependency in use, an entry point an invariant does not hold on. Neither the place, nor the steps, nor a hint such as "currently not enforced on", also not in a `Not settled` line.
- Secret values, internal hosts and addresses, account names, links to private tickets, unpublished incidents, alert thresholds an attacker could stay under.
- An accepted risk whose description hands over a working attack: write only the protection that is missing, under `Not Guaranteed`, and only once the user confirms it may be public.

A finding of this kind, from the code or from an answer:

1. Tell the user in the conversation only: place, broken invariant, impact. Say whether you confirmed it in the code or suspect it.
2. Write the invariant it breaks as a rule, without `Enforced by`. Leave out any statement the weakness makes false.
3. Name the private route: a draft security advisory on GitHub for a public repository, otherwise a tracker only the maintainers read. Never a public issue, pull request, commit message or `TODO`.
4. A secret committed to the repository: name its file, never repeat its value, and tell the user to revoke and replace it; deleting it leaves it in the git history.
5. The existing document already holds such content: remove it on this update and tell the user the git history still has it.

## Belongs elsewhere

- How to report a vulnerability, supported versions: GitHub's `SECURITY.md`.
- Modules, data flow, dependency rules with no change of trust: ARCHITECTURE.
- Overload, outages, retries, backups: RELIABILITY. An attacker exhausting a resource stays here.
- What a review checks and blocks on: REVIEW, which names these invariants.
- How security is tested: TESTING.
- What a role or tenant means: GLOSSARY.
- Privacy as a promise to users: PRODUCT. The rule that keeps it stays here.
- Secure coding rules for a language or framework: `.claude/rules/`.
- Why a mechanism was chosen: `docs/adr/`.

## Check

- Every invariant names a concrete resource, field, role or mechanism, and you can describe a diff that breaks it.
- No invariant would hold unchanged in an unrelated project.
- Every asset is wanted by an adversary or named in a boundary, and has an invariant, a `Not Guaranteed` line or an accepted risk. A gap left: ask, or treat it as a finding.
- Every boundary names what makes the crossing data trusted.
- No line contradicts another: nothing under `Not Guaranteed` is promised by an invariant.
- Every accepted risk has a reason, a role and a condition to revisit.
- Read as an attacker: no line, `Not settled` included, tells where a defence is missing today beyond what the user confirmed may be public.
- No secret value, internal address, person's name or private link.
- At most 150 lines.

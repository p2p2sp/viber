# glossary

## Lens

One canonical name per domain concept, so that code, tests, interface and conversation say the same word for the same thing. In a library or CLI the domain is its own concepts.

A term belongs when a competent newcomer would name it differently, misread it, or find two names for it in the repository. General programming words and words used in their plain dictionary sense stay out.

Pointer condition: before naming a domain concept in code, tests, docs or interface text, or when a domain word is unclear

## Read first

Build a list of candidate terms and a list of naming conflicts before the first question.

- An existing `GLOSSARY.md`, `CONTEXT.md`, `GLOSSARY-MAP.md` or `CONTEXT-MAP.md`: terms someone already settled. Take them as the starting point, check them against the code, and tell the user that two glossaries would now exist.
- Database schema, migrations, domain types, enums, events, API schemas and routes: the names in use and the states of a concept. They prove which name is used, never which is right, however frequent.
- Interface strings and translation files: the words users see, and the business language where it differs from that of the code.
- README, docs, ADRs, issue templates and test names: the words the team says.
- Top-level modules or packages that each define their own type of the same name: candidate contexts.

A conflict is one of:

- one concept, several names: across table, type, API and interface, or between old and new modules
- one name, several concepts: types of the same name with different fields, or a bare generic noun (account, status, item, type)
- a name in code that no person says, or a word people say that the code lacks
- a vendor's word (payment provider, CRM) that differs from the project's own or collides with it

## Ask

Put the conflicts first, each with the places it was found. Then show the remaining candidates as a numbered list with drafted definitions, and ask only for corrections, removals and missing terms.

1. One concept, several names: which one wins? Offer the names found, recommend the one the business says. Challenge "both are fine" and "they are interchangeable": ask for one case where only one of them fits. None: one wins, the rest are forbidden.
2. One name, several concepts: where does each meaning hold? Different parts of the system: one entry per context. The same part: two qualified names (`Message Status`, `Delivery Status`), the bare noun forbidden.
3. What exactly is a <term>, and when does it start or stop being one? A good answer decides an edge case: is an unpaid cart an Order? Challenge a definition that repeats the name, lists fields or describes a screen.
4. Business and code speak different languages: is a new concept translated in code or kept in the business language? Challenge "it depends" by asking for the kinds of names each applies to.
5. Which words do people here mix up, or correct newcomers on? Which words never appear in code but in every conversation?
6. The winning name differs from the code: which name does new code take, the old or the winning one? Challenge "we will rename it": the glossary records what the code holds today.

## New project

- Candidates come from `PROJECT.PRODUCT.md` and from the user telling one main task from start to end, in the words they would use to a colleague. Take the nouns, the states and the roles from that, then ask questions 1 to 5 about them.
- The code name is the identifier new code will take: propose one per term. `not in code` only for a word that will never be one.
- `Avoid:` holds the synonyms the user used while telling it and the likely ones.
- At most 20 entries: a term nobody has needed yet waits.

## Sections

- `Languages`: optional, only when business and code use different languages. One line: both languages and how a concept with no entry is named in new code.
- `Terms`: required. At most about 60 entries: over that, keep the most often misnamed.
  - One `###` per bounded context, named as the team says it, with the directories it governs. A single context: one `###` for the whole project.
  - The canonical name is the word the business says, in its own language and spelling, even where the code translates it. The definition is in the language of the document.
  - The code name is the exact identifier of the main type, table or field, each confirmed with `Grep`. Add another only where a layer differs, with that layer: `` `Customer`, `clients` in the database ``. Old name kept, winning one for new code: `` `Client`, `Customer` in new code ``. No identifier: `not in code`.
  - The definition is one sentence, two at most: what it is and what sets it apart. No fields, no behaviour. Another term inside it is bold.
  - `Avoid:` lists the names never to introduce for this term, only ones found in the repository, said by the user or likely from a newcomer. Never a name that stands as a code name of the same entry. None: leave it out. It binds inside its context and never covers a vendor's own identifiers.
  - The same word in two contexts: an entry under each, defined for that context alone, the bare word in both.
- `Easily Confused`: optional, at most 10 lines. Only what no single entry can say:
  - a word used in two contexts: how one becomes or refers to the other
  - two terms taken for each other: the test that tells them apart
  - a forbidden word that stands for several terms: which term to use when. It is then in no `Avoid:`.
  - a vendor's word: the project's term it maps to

## Belongs elsewhere

- Who the users are and what they want: PRODUCT. The glossary only names the roles.
- Relations between modules, events and data flow, why a context is separate: ARCHITECTURE.
- What a role may do: SECURITY.
- Tone and wording of the interface: DESIGN.
- Casing, prefixes, file names: a linter, else a rule of the user's own in `.claude/rules/`, outside `viber/`.
- Why a name was chosen or changed: `docs/adr/`.

## Check

- Every entry has a canonical name, a code name or `not in code`, and a definition.
- No definition repeats its own term as the explanation, lists fields or describes behaviour.
- No context has two entries for one concept or one name for two concepts.
- No name under `Avoid:` is a canonical name or a code name in the same context, or is used in a definition there.
- No forbidden name stands both in an entry and in `Easily Confused`.
- Every word that is an entry in two contexts has a line in `Easily Confused`.
- Every bold name inside a definition or in `Easily Confused` has its own entry.
- No entry is a general programming word.

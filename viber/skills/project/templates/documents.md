1. **product** - `PROJECT.PRODUCT.md`{{state}}

   What the product is and for whom. Names the primary user, their job and biggest frustration, what sets the product apart from the alternatives, what it promises and what it deliberately will not do. Also holds the quality bar and the principles that settle a dispute between two good options. Helps to judge whether a new feature fits at all.

2. **architecture** - `PROJECT.ARCHITECTURE.md`{{state}}

   How the system is divided and which rules hold it together. A short map of the modules with the reason each is separate, the allowed and forbidden dependencies, the invariants no change may break, the main data flows, the external systems and the imposed technologies. Says where new code belongs and what it must not touch.

3. **glossary** - `PROJECT.GLOSSARY.md`{{state}}

   The shared language of the project. For each domain concept one agreed name, a definition, its name in code and the synonyms to avoid, plus the terms people easily mix up. Keeps code, interface and conversation from calling the same thing by different names.

4. **security** - `PROJECT.SECURITY.md`{{state}}

   What is protected, from whom and by which rules. Covers the valuable assets, the possible attackers, the places where untrusted data enters, and the rules for access, data isolation, secrets and logs. Also says openly what the system does not guarantee and which risks were accepted. How to report a vulnerability stays in GitHub's `SECURITY.md`.

5. **design** - `PROJECT.DESIGN.md`{{state}}

   How the interface looks, moves and speaks, in the open DESIGN.md format. Colors, typography, spacing and shapes as ready tokens, with the rules for using them, the main components, motion, the tone of the texts and accessibility. Makes a new screen look like part of the same product. Only for a project with an interface.

6. **testing** - `PROJECT.TESTING.md`{{state}}

   The test strategy. Which levels of tests exist and what belongs in each, what is left untested on purpose and why, what may be mocked and what never, where test data comes from, when a change is tested enough, and the known traps. Holds no commands: those stay in `CLAUDE.md`.

7. **reliability** - `PROJECT.RELIABILITY.md`{{state}}

   How the system behaves when something fails. The paths that may not fail, the targets the team really holds itself to, what the user gets during an outage, the rules for retries, how much data may be lost and how fast it must be back, and how the team learns of a problem. Mostly for running services, rarely for a library or a static site.

8. **review** - `PROJECT.REVIEW.md`{{state}}

   How code is reviewed in this project. What a reviewer always checks because it has gone wrong before, what to skip, how the severity of a finding is graded and what blocks a merge. Most useful once the project has some merged changes behind it, and usually written for people only.

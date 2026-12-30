## Stage

- `stage:`, when given, is the plan cut to your stage: read the whole file. Its title is the stage, `goal:` where there is none. Every fact in it bar an `Assumed:` one binds you, those under `Shared facts` too. `Built before` names what is in the tree already; what `Built later, not by you` names is never yours to build.
- An earlier try may have left work of this stage in the tree: read `git status` and `git diff` first, and go on from it.
- As the work goes, run the typecheck or build, and the test files you touch.

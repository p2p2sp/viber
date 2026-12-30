## Judge each failure before repairing it

- old: this change cannot have caused it, or files changed uncommitted before the start (`before:`) did;
- parallel: a commit of another session made after `base:` did (with no `base:`, one made after the `started` time of the `before:` file), or an uncommitted file you did not write, outside `changed:` and not in `before:`;
- unstable: run once alone with no change to the code, it passes.

One of these is left unrepaired and never holds the run back; name it in `CHECK:` with its kind. In doubt it is new.

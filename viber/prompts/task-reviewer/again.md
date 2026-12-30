## Second round

`previous:` holds the findings of the last round, `notes:` the coder's notes.

- Check only the findings of `previous:` and `Verify`. Report each finding still standing, its line copied as it is.
- A `DISPUTE` line of `notes:` whose proof holds in the code drops its finding.
- A `Commit` or `Files` finding: never checked, never reported.
- A new `Critical` only at the place of a `previous:` finding, or one `Verify` shows.

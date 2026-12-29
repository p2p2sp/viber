## Review

Fix each finding of the report at `review:` against the line of the intent file or of the plan it cites, not against the finding alone. A finding whose fix is `OPEN: <question>` becomes one `OPEN: <the finding's T<n>, R<n> or D<n>>: <question>` line above `## Tasks`: leave its place as it is. A file a finding names that the code map lacks gets its `Unmapped:` line too. After fixing a task, check it once more against the template's fields `Hard`, `TDD`, `Tests` and `UI`. Change nothing no finding reaches.

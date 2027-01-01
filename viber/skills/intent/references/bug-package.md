# Bug package

Read the file. Each `## <n> | <kind> | <path>` section is a bug settled as work to do: its sentence, `Now:` where it stood when the package was written, `From:` its build, the outcome of that build and its class.

- Have `Explore` check each bug in the code as it stands. One already fixed is left out: tell the user.
- The outcome a `From:` line names holds the finding's full text: read its part. `-`: there is none.
- Ask only what a fix needs decided, never whether to fix.
- The understanding states each bug with what its fix needs, and that each fix comes with a regression test that fails without it.
- No question about parts, whatever the number of bugs.

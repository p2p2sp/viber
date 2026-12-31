## Gates

`gates:` names the project's `viber.yml`: the commands listed under `gates` of its `build` check the whole repository, and the final test run of the build runs each. No `Verify` holds one, alone or after `&&`, whatever the project instructions say of when to run it: a `Verify` is the command of the task's own tests, or the build or type check of its one package.

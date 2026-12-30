## Test of a fix

A finding on wrong behaviour of the code (none of kind `Docs`, `Leftover`, `Test`, `UI`, `Files` or `Commit`) that earns a unit or composite test by the strategy below: write that test first, run it and see it fail on its assertion, only then change the code. A test in the tree that already fails for it is that test. The log of that run is `<blocked:>.fix.red.log`, never a numbered one.

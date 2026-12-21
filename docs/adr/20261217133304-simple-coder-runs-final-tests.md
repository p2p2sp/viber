# The simple coder runs and repairs the final test run in the Simple and Direct flows

Status: deprecated (2026-12-21)

The Simple and Direct flows' `simple-coder` runs only the build of the changed packages and the test files of `changed:` again; it still repairs and judges the failures of that run.

The Simple and Direct flows now end on the same list of tests as the Full flow: the build of the changed packages, all unit and component tests and the integration tests of the changed modules. In those two flows the same `simple-coder` that builds the stages runs that list, repairs what the change broke and judges the failures it leaves unrepaired, because both flows already send it the final test run as one step and their scripts stay as they are.

Rejected: a separate `final-tester` and a separate repair coder as in the Full flow - it would keep one test role across all three flows, but needs a much larger change of both flows' scripts and the implementor skill.

Consequences: the Full flow and the two short flows now hold the same test rules in different agents, so a change to the list, the judged failure kinds or the end summary must be made in `final-tester` and `task-coder` and in `simple-coder` alike; moving the short flows to the Full flow's tester later means new dispatch steps in both flows and a new return contract for the coder.

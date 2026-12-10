# Tests Axis

Audit the tests the diff adds, changes, or deletes – their value and their names. Name a missing source in `note` and carry on.

## Value

Read the Anti-patterns section of `~/.agents/skills/tdd/SKILL.md` and its `tests.md`, then check each test the diff touches for:

- **Read-back** – as `~/.claude/rules/tests.md` defines it. Checked first: the finding quotes the line that states the assertion, and failing on the old code or on a mutation clears nothing.
- **Tautological** and **Implementation-coupled** – as tdd defines them; a fixture asserting itself is tautological.
- **Hollow** – it would still pass if every function it imports returned `undefined`: a weak assertion, a mock-only or absence-only check.
- **Vacuous negative** – a negative case that also rejects a valid input, such as an object literal whose fields widen in a type test.
- **Redundant** – an existing test, often an E2E spec, already covers the behavior, or a variant tells no new case apart. Cases that differ only in data belong in one `it.each` over real input/output pairs.
- **Not worth a test** – framework behavior, a function only its tests call, a type shape outside a types package, a leftover debugging test.
- **Lost** – a deleted test was the only one telling two cases apart. Where another test still does, name it instead of reporting. Deleting a read-back the rule drops is no loss.
- **Missing** – a changed behavior no test observes, when a cheap seam exists and the rule would keep its test. One test per change, not one per member it changes the same way.

## Names

Check every added or renamed test title against `~/.claude/rules/tests.md`; a rename finding names the clause the old name breaks.

Done when every added, changed, or deleted test has a Value verdict and every added or renamed title is checked under Names.

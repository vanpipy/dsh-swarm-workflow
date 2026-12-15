# The sentences the craft files share

Each sentence below appears, word for word, in two or more of the craft
files. The suite requires the shared core to exist.

**A sentence on this list must stay in every file that carries it, word for
word.** A craft file may drop the sentence entirely — and then every craft
file that carries it must drop it too, or the shared core shrinks.

- `Everything here is a rule you can be shown to have followed or broken.`
  - carried by: developer, reviewer, tester, shared
- `If a piece cannot be checked, it is advice, not guidance — treat advice as optional and guidance as binding.`
  - carried by: developer, reviewer, tester, shared
- `A brief that names a role and no piece leaves the lane guessing what good looks like.`
  - carried by: developer, tester, shared
- `The language file under `languages/` carries the idioms.`
  - carried by: developer, tester
- `The repository's own conventions win where they disagree with any of these files.`
  - carried by: developer, tester
- `A check that compares the wrong thing — a substring where a call was meant, a name where a behaviour was meant — passes for a reason that has nothing to do with the requirement.`
  - carried by: reviewer, shared
- `And a check whose guarding branch can never be reached never runs, so it reports a healthy number for a condition nobody exercises.`
  - carried by: reviewer, shared
- `* Build the smallest fixture that exercises the behaviour.`
  - carried by: tester, shared
- `* No sleeps, no network, no dependence on the wall clock.`
  - carried by: tester, shared

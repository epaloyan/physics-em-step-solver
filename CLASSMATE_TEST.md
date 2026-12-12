# Classmate test plan

A test of about 15 minutes covering every feature nobody but Ellie has tried yet: search and Enter,
significant figures, Check yours (and the slip it names), the links between tabs that are easy to
mix up, Try it first, practice with a Hint, Series & parallel, Ask about this step, saved inputs
and Recent problems. Each task leads into the next, so there's little retyping. Prepared
2026-12-03; it replaces the 2026-11-18 plan, which was never run.

## Before they start (2 minutes)

- Use **Ellie's phone**, signed in to claude.ai, with the link open:
  https://claude.ai/artifact/3MKXnNdopwBuUu1sB6rnEa
  On Ellie's phone the app records what happens (usage logs), and Ask about this step works.
- Go to **Electric fields → One or two charges** and tap **Clear all**. Make sure **Try it first**
  (next to Clear all) is **off**.
- If **Recent problems** shows under the search box, open it and tap **Clear recent problems**.
- Hand over the phone and say: *"This is an app I built for E&M problems. I'll read you a few
  tasks. Please think out loud. I'm testing the app, not you."*

## While they work

- **Don't help or point.** If they're stuck, ask *"What would you try?"* If they're still stuck
  after about a minute, say *"Let's move on"* and note it. Getting stuck is the most useful result.
- Note where they **pause, scroll back and forth, or tap something that doesn't do what they
  expected.** Write down their words when they say something like "wait" or "hmm".

## Tasks (read each one aloud)

| # | Read this aloud | Answer | What it tests | Watch for |
|---|---|---|---|---|
| 1 | "What's the electric field 30 cm from a 5 nC point charge?" | E = 499.3 N/C (to 1 significant figure: 5×10² N/C) | Search, typing units, Find or Enter, significant figures | Do they use the search box or the tabs? Do they type "30 cm" or change the unit menu? Do they tap **Find** on the box they just typed in (that empties it)? Do they notice the significant-figures line, and does "5×10²" make sense to them? |
| 2 | "A friend got 0.0499 N/C for that on paper. Use the app to check their answer." | The app says it matches using r = 30 cm as if it were 30 m | Check yours, slip feedback | Do they find **Got a different answer? Check yours** under the answer? Is the message about converting 30 cm clear? |
| 3 | "Now say the charge is spread over a sphere of radius 10 cm. Does the field 30 cm from the center change?" | No: still 499.3 N/C (Gauss's law, outside a solid sphere) | The link from Electric fields to Gauss's law | Do they notice the **Gauss's law: sphere →** link, or go to the Gauss's law tab some other way? Do they know which box is R and which is r? |
| 4 | "Turn on Try it first, then find the force between a 2 µC and a −3 µC charge 10 cm apart, one step at a time." | F = −5.392 N; the minus sign means they attract | Try it first, Next step | Do they find the switch? Do they clear the old values from task 1? Do they work the step out before tapping **Next step**, or tap straight through? Do they use **Show the answer**? |
| 5 | "Get a practice problem on any tab and try it. Use a hint if you want one." | Random | Practice levels, Hint, answer feedback | Do they find **Practice problem** and the level buttons? Do they tap **Hint**, and does it help? What do they make of the feedback on a wrong answer? |
| 6 | "A 4 Ω and a 12 Ω resistor are in parallel on a 9 V battery. How much current does each one draw?" | 2.25 A and 0.75 A (3 A total) | Series & parallel | Do they look in **Circuits**? Do they find **Series & parallel**, the **In parallel** switch, and the **each resistor** Find? |
| 7 | "Pick a step in that answer you'd want explained, and ask the app about it." | Any | Ask about this step | Do they spot the link? The first time, claude.ai asks to allow it. Is the answer helpful, and is the wait OK? |
| 8 | "Reload the page, then get back to your field problem from the start, without retyping it." | Recent problems → "find E from Q = 5 nC, r = 30 cm → 499.3 N/C" | Saved inputs, Recent problems | Do they find **Recent problems** under the search box? Do they expect the reload to keep their work? (Series & parallel problems aren't listed, so task 6 won't be there.) |
| 9 | "Try a problem from your own homework, if you have one. You can type in the values, or paste the whole word problem into the search box." | — | Everything, word problems | What topic do they reach for, and does the app have it? If they paste a word problem, does it fill in the right values? |

## Afterward (3 minutes)

Ask these and write down their answers:

1. What was confusing or slow?
2. Did Try it first help you think it through, or just slow you down? Would you leave it on?
3. Did the hint and the Check yours message tell you enough to fix your work?
4. When would you actually use this app?
5. If you could change one thing, what would it be?

## Notes (fill in during the test)

| # | Time | Stuck or hesitated? | Notes and their words |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3 | | | |
| 4 | | | |
| 5 | | | |
| 6 | | | |
| 7 | | | |
| 8 | | | |
| 9 | | | |

## After the test

Come back to Claude Code in this folder and say the test is done. Claude reads the usage logs
from the test together with these notes, records the findings in PLAN.md, and suggests fixes for
you to choose from. The logs record searches (and ones that found nothing), samples, Finds,
answers and errors, practice and quiz problems, hints, Try it first (on, off, Next step, Show the
answer), Check yours results, Recent problems reopened, tab links followed, Highlight givens, Ask
about this step and word problems.

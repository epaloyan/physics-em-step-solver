# Physics E&M Step Solver

## The app

An E&M step solver for physics and engineering students. Enter what you know, pick what to find, and see which equation applies, the algebra steps, and the answer with units. It starts at intro E&M level and grows toward advanced E&M (Gauss's law and symmetry problems, finding E-fields, setting up integrals). It was rebuilt from a claude.ai prototype, "Physics Step Solver" (https://claude.ai/artifact/SShvMeXU9jQQz4tUHDQ3zT), without that prototype's circuit builder.

`PLAN.md` has what's done, what's next, and the reasons behind past decisions. `README.md` has the full feature list and the code layout.

## Platform and stack

- Web app in plain HTML, CSS and JavaScript modules. There's no build step and nothing to install.
- It's published in two places:
  - **GitHub Pages:** https://epaloyan.github.io/physics-em-step-solver/ serves the `main` branch as it is, so every push updates the site.
  - **claude.ai artifact:** https://claude.ai/artifact/3MKXnNdopwBuUu1sB6rnEa adds the Claude features (Ask about this step, Solve this word problem, usage logs). Those features hide themselves on Pages.
- Saved inputs, practice records and settings live in the browser's localStorage. Usage logs go to the artifact's database, and only from the owner's own devices.

## Run and test

- Run: `python3 serve.py`, then open http://localhost:8000. Opening `index.html` straight from the file system doesn't work, because browsers block JavaScript modules on `file://` pages.
- Test: with the server running, open http://localhost:8000/tests/. The page title shows how many tests passed, and failures are listed in red. The last test walks through every screen in a hidden frame, then puts back anything the app had saved. Run the tests before committing, and add a regression test with each bug fix.
- Update the claude.ai copy: run `python3 build_artifact.py`, then republish `dist/index.html` to the artifact URL. Publish `css/styles.css` and every file in `js/` alongside it at the same paths. `dist/` is not committed.

## Keeping PLAN.md

`PLAN.md` is the project's running plan and history. Read it at the start of a session, and update it before committing whenever something changes:

- **The app:** what it does, who it's for, and why.
- **Done:** features that work, newest last, one line each.
- **Next:** what to build next, in order.
- **Decisions:** each significant choice, with the reason and the alternatives considered.
- **Problems:** bugs or obstacles that took real effort, what caused them, and how they were fixed.

Keep entries short and dated. Don't invent progress or reasons I didn't give; if a reason is unclear, ask.

## How I want to work

- **Collaboration style:** Explained. Claude writes the code and explains what it's doing and why as it goes.
- Explain what you decided before you change the app, and again before you commit.
- Ask me questions after each step. Before doing a step, ask whether to use your guess.
- I don't mind going back to check that a problem works.
- **Standing corrections:** (none yet)

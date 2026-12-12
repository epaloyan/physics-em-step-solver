# Physics E&M Step Solver

**Try it:** https://epaloyan.github.io/physics-em-step-solver/

A web app for electricity and magnetism problems: electric fields (one or two point charges, or several charges on an x–y grid with the net field and force as a vector sum), electric potential and energy (near point charges, and a charge moving through a potential difference), capacitors and dielectrics, circuits (Ohm's law and power, current and charge, the resistance of a wire with a materials menu, series, parallel and mixed resistors (and capacitors), RC circuits charging or discharging, and RL circuits with the current building up or dying away, both with a graph of the curve), Gauss's law (solid spheres, shells, spheres with ρ = k·rⁿ, infinite planes, line charges, and solid cylinders, starting from the integral form; for spheres and shells it also finds V by integrating E), charge integrals (a ring and a disk on their axes, a finite rod beside its middle, past one end, or at any point beside it (both components of E, and V), a semicircle and a hemisphere at their centers, and a rod with λ = Ax, with the integral built step by step and links to the matching Gauss's law cases), the method of images (a charge near a grounded plane, with the force, induced charge and work, or near a grounded sphere, finding the image charge, where it sits and the force), dipoles (the far-field potential and field at any angle, from p or from the charges, and the torque, energy and work for a dipole in a uniform field), polarization (a uniformly polarized sphere, a sphere with P = kr, where the bound charge inside isn't zero, and a linear dielectric with P, D, χₑ and εᵣ and the bound charge in a filled capacitor), magnetic force (with optional direction buttons for v and B that work out the force's direction with the right-hand rule, and a direction drill), the fields of wires and coils (long and thick wires, solenoids, toroids, worked from Ampère's law, with direction buttons that work out which way B circles a wire, which way B points inside a solenoid, and which way it circles a toroid), the Biot–Savart law (on a loop's axis, with its direction, near a finite wire, from its end angles or from its length and where P sits, and at the center of a circular arc, with the integral worked out), induction (Faraday's law for a coil with changing flux, with Lenz's law buttons that work out which way the induced current flows, and motional emf for a moving rod, with buttons that work out which way its current flows from qv × B), and electromagnetic waves (wavelength and frequency, intensity, and radiation pressure). When a problem needs an in-between quantity, it chains equations and shows each part. A search box at the top ("What are you trying to find?") jumps to the right tab, and tabs that are easy to mix up (Electric fields and Gauss's law, Ampère's law and Biot–Savart, the two kinds of induction) link to each other with a note on when to switch; under the search box, Recent problems reopens any of the last 8 problems you solved (including circuits and charge layouts); on the claude.ai link, pasting a word problem there and tapping "Solve this word problem" has Claude read it, and the app fills in the values (or, on Series & parallel and Several charges, the parts, connection or charges) and solves it. The Study page has three sections: topics to review with a mixed quiz of 5, 10, 15 or 20 questions (from every screen, including Series & parallel and Several charges) (and your recent practice results, suggesting topics that need work, with a button to reset them), a searchable formula sheet listing every equation with when to use it, and unit conversions. Practice mode gives a sample problem with new random numbers (or, for resistors and capacitors, a random series, parallel or mixed circuit, and for several charges, random charges on a grid) and checks your answer, with a Hint button that names the equation to start with (on Series & parallel and Several charges, the first step); a wrong answer that matches a common slip on one value (a unit left unconverted, radius vs diameter, sin vs cos, radians mode) names that value. Type the values you know in any common unit, either picked from the menu or typed with the number ("20 cm", "3 uC"), tap **Find** on the quantity you want, and the app shows which equation to use and why, each algebra step, and the answer in SI units, with a line showing it rounded to the fewest significant figures in what you typed. Under the answer, "Got a different answer? Check yours" takes the answer you worked out and names a likely slip if it's off (on Series & parallel and Several charges too, for single answers and the size of E or F). The **Try it first** switch hides the answer and shows the steps one at a time, with Next step, until you finish or your own answer matches; it works on Series & parallel and Several charges too.

It is plain HTML, CSS, and JavaScript, with no build step and nothing to install.

## Run it locally

From this folder, start the development server (Python 3 comes with macOS's developer tools):

```bash
python3 serve.py
```

Then open http://localhost:8000 in a browser. Opening `index.html` directly from Finder does not work, because browsers block JavaScript modules on `file://` pages. `serve.py` works like `python3 -m http.server`, except it tells the browser not to cache, so a reload always shows the latest code.

## Run the tests

With the server running, open http://localhost:8000/tests/. The page title shows how many tests passed, and any failure is listed in red. The last test opens the app in a hidden frame and walks through every tab, case and sample (tapping Find on each), practice (every level on the series/parallel screens) and the Study sections, so it takes a few seconds; it puts back anything the app had saved in this browser.

## Share it (deploy)

The app is published in two places:

- **GitHub Pages: https://epaloyan.github.io/physics-em-step-solver/** — open to anyone, no sign-in. GitHub serves the `main` branch as it is (there's no build step), so every push updates the site within a minute or two. The claude.ai-only features (Ask about this step, Solve this word problem, usage logs) hide themselves here.
- **claude.ai: https://claude.ai/artifact/3MKXnNdopwBuUu1sB6rnEa** — the same app plus those Claude features, for viewers signed in to claude.ai.

To update the claude.ai copy after a change, build the publish copy:

```bash
python3 build_artifact.py
```

Then ask Claude (in a session in this folder) to republish `dist/index.html` to that URL, with `css/styles.css` and every file in `js/` published alongside it at the same paths. A plain republish keeps the page's database settings. Sharing is set from the artifact page's Share menu.

## Usage logs

When the shared page is opened signed in as its owner, it saves short records of what happens (searches that found nothing, Find presses and how they turned out, samples, practice problems and quizzes opened, hints, Try it first, Check yours and Recent problems) to the artifact's database, in an `events` collection only the owner can read. Classmates trying the app on the owner's laptop or phone are logged; anyone else, and the local copy, are not. To review them, ask Claude in this folder to summarize the logs.

## Code layout

- `index.html` and `css/styles.css`: the page and its look.
- `js/app.js`: draws the inputs and the worked solution, and responds to clicks and typing.
- `js/solver.js`: finds the shortest chain of equations from what you know to what you want, and solves it step by step.
- `js/topics.js`: the physics. Variables, equations, rearrangements, and sample problems for each topic.
- `js/units.js`: reading typed numbers, formatting results, and unit conversion.
- `js/sketches.js`: the diagrams in the setup cards (Gaussian surfaces, Ampèrian loops, Biot–Savart and charge-integral geometry).
- `js/circuitGraph.js`: the graph under RC and RL circuit answers.
- `js/direction.js`: directions from the right-hand rule (the magnetic force, the field around a wire, inside a solenoid or toroid, Lenz's law, and the current in a moving rod): the steps, the small diagrams, and the direction drills.
- `js/superpositionPractice.js`: random Several charges practice problems, from two charges in a line to three anywhere.
- `js/wordProblem.js`: the request Claude gets for a pasted word problem, and the checks on its reply.
- `js/recentProblems.js`: the Recent problems list: saving, de-duplicating and drawing the last 8 solved problems.
- `js/practiceRecord.js`: remembers the first answer to each practice problem per topic, for the Study page.
- `js/practice.js`: practice problems (random numbers for a sample), answer checking, and the answer box every practice screen shares.
- `js/quickSearch.js`: the "What are you trying to find?" search box at the top.
- `js/formulaSheet.js`: the formula sheet (shown in Study), including the "Use when" line for each equation.
- `js/studyView.js`: the Study page's topics, needs-work marks and mixed quiz.
- `js/checkYours.js`: the Check yours card, shared by every screen.
- `js/tryFirst.js`: Try it first (one setting for every screen, steps shown one at a time).
- `js/usageLog.js`: usage logging to the shared page's database, on the owner's devices only.
- `js/unitConversions.js`: the unit conversions section (metric prefixes).
- `js/superposition.js` and `js/superpositionView.js`: the vector sum for several point charges, and its screen (the Several charges case of Electric fields).
- `js/askStep.js`: "Ask about this step", which asks Claude about one worked step through claude.ai (only on the published link).
- `js/sigFigs.js`: counts significant figures in typed values (skipping exact ones like turns or 90°) and writes the rounded-answer line.
- `js/givens.js`: finds each given's number and unit in a sample problem's words, for the Highlight givens button.
- `js/combinationView.js`: the shared series/parallel screen (`js/mixedCircuit.js` reads and solves mixed connections like (R1 || R2) + R3); `js/resistors.js` + `js/resistorsView.js` and `js/capacitors.js` + `js/capacitorsView.js` give it the math, answers and steps for resistors (Circuits) and capacitors (Capacitors & dielectrics); `js/combinationPractice.js` makes its practice problems.
- `js/savedInputs.js`: remembers what's typed across a refresh, in the browser's localStorage, and checks a save before using it.
- `tests/`: browser tests for the physics, units and saving (`solver.test.js`), and a walk-through of every screen (`pageCheck.js`).
- `serve.py`: the local development server.
- `build_artifact.py`: builds `dist/index.html`, the copy published as the shared artifact (`dist/` is not committed).

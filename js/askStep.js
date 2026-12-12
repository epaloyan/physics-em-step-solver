// "Ask about this step": a button on each step of a worked solution that asks Claude to explain
// it. On claude.ai the page can ask Claude on the viewer's own account (the `sample` capability),
// so there is no API key to keep secret. Anywhere else (the local server, a saved copy) the
// buttons never appear. The first question asks the viewer to allow it.

import { logEvent } from './usageLog.js';

const MAX_QUESTION = 300;
const MAX_SOLUTION = 6000;
const DEFAULT_QUESTION = 'Explain this step in more detail: why it is done and where each piece comes from.';

// The whole prompt. Claude remembers nothing between questions, so it gets what the student typed
// (with units, which the SI steps no longer show), the full solution for context, the one step, and
// the rules: stay on this step, short, intro level, plain text.
export function buildStepPrompt({ topicTitle, givens, solutionText, stepText, stepNumber, question }) {
  const asked = question.trim().slice(0, MAX_QUESTION) || DEFAULT_QUESTION;
  return `You are helping a student understand one step of a worked physics solution in the Physics E&M Step Solver, a study app for intro electricity and magnetism.

Topic: ${topicTitle}

What the student entered:
${givens.length ? givens.map((given) => `- ${given}`).join('\n') : '- (nothing listed)'}

The whole worked solution, for context:
<<<
${solutionText.slice(0, MAX_SOLUTION)}
>>>

The step the student is asking about (step ${stepNumber}):
<<<
${stepText}
>>>

The student's question: ${asked}

Answer about this step only, at an intro physics level, in at most about 120 words. Explain the physics reason or the algebra in plain language. Write plain text with math inline like E = kQ/r^2: no LaTeX, no Markdown headings. If the question is not about this step or this problem, say in one sentence that you can only help with this step. Do not solve other problems.`;
}

// What to tell the viewer when a question fails, and whether to hide the buttons for good.
const HIDE_CODES = new Set(['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed']);
export function askErrorMessage(code) {
  if (HIDE_CODES.has(code)) return { hide: true, message: 'Asking Claude isn’t available here.' };
  if (code === 'rate_limited') return { hide: false, message: 'Too many questions right now. Wait a minute, then ask again.' };
  if (code === 'session_expired') return { hide: false, message: 'Sign in to claude.ai again, then ask again.' };
  if (code === 'refused') return { hide: false, message: 'Claude couldn’t answer that. Try asking it a different way.' };
  return { hide: false, message: 'Couldn’t get an answer. Check your connection and try again.' };
}

// `getGivens` returns what's typed on the current screen, with units, like "r = 10 m".
export async function setupAskStep(solutionEl, getGivens) {
  if (typeof window.claude?.use !== 'function') return;
  const sample = await window.claude.use('sample');
  if (sample) attachAskStep(solutionEl, sample, getGivens);
}

// Adds the buttons now and every time the solution is redrawn.
export function attachAskStep(solutionEl, sample, getGivens) {
  let unavailable = false;
  const addButtons = () => {
    if (unavailable) return;
    solutionEl.querySelectorAll('.stage').forEach((stage) => {
      if (!stage.querySelector('.ask-step')) stage.append(askBox(stage));
    });
  };

  function askBox(stage) {
    const box = document.createElement('div');
    box.className = 'ask-step';
    box.innerHTML = `<button type="button" class="ask-open">Ask about this step</button>
      <form class="ask-form" hidden>
        <input type="text" maxlength="${MAX_QUESTION}" enterkeyhint="send" aria-label="Your question about this step" placeholder="What’s confusing? e.g. Why is r squared?">
        <button type="submit" class="find">Ask</button>
        <button type="button" class="ghost ask-stop" hidden>Stop</button>
      </form>
      <p class="ask-answer" aria-live="polite" hidden></p>`;
    const form = box.querySelector('.ask-form');
    const input = form.querySelector('input');
    const askButton = form.querySelector('[type=submit]');
    const stopButton = box.querySelector('.ask-stop');
    const answer = box.querySelector('.ask-answer');
    let controller = null;

    box.querySelector('.ask-open').addEventListener('click', () => {
      form.hidden = !form.hidden;
      if (!form.hidden) input.focus();
    });
    stopButton.addEventListener('click', () => controller?.abort());
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (controller) return;
      const stepNumber = stage.querySelector('.num')?.textContent ?? '';
      const prompt = buildStepPrompt({
        topicTitle: document.getElementById('topic-title').textContent,
        givens: getGivens(),
        solutionText: [...solutionEl.querySelectorAll('.answer, .stage .lbl, .stage .body')].map((part) => part.innerText).join('\n'),
        stepText: `${stage.querySelector('.lbl').innerText}\n${stage.querySelector('.body').innerText}`,
        stepNumber,
        question: input.value,
      });
      logEvent('ask', { topic: document.getElementById('topic-title').textContent, step: stepNumber });

      controller = new AbortController();
      askButton.disabled = true;
      stopButton.hidden = false;
      answer.hidden = false;
      answer.classList.remove('bad');
      answer.textContent = 'Thinking…';
      try {
        await sample(prompt, { signal: controller.signal, onText: ({ text }) => (answer.textContent = text) });
      } catch (error) {
        answer.textContent = error.code === 'refused' ? '' : (error.text ?? '');
        if (error.code !== 'cancelled') {
          const { hide, message } = askErrorMessage(error.code);
          if (hide) {
            unavailable = true;
            solutionEl.querySelectorAll('.ask-step').forEach((other) => other.remove());
            return;
          }
          answer.textContent += `${answer.textContent ? '\n\n' : ''}${message}`;
          answer.classList.add('bad');
        }
        if (!answer.textContent) answer.hidden = true;
      } finally {
        controller = null;
        askButton.disabled = false;
        stopButton.hidden = true;
      }
    });
    return box;
  }

  addButtons();
  new MutationObserver(addButtons).observe(solutionEl, { childList: true });
}

// A search box with a dropdown of suggestions, best match first. It's the "What are you trying to
// find?" box at the top of the solver (which jumps to the tab) and the Formulas page search (which
// scrolls to the formula's card); `openEntry` decides what picking a suggestion does.
// `solveWordProblem(text)`, when given and it returns true for `canSolveWordProblem()`, adds a
// "Solve this word problem" suggestion for pasted text that looks like a homework problem.

import { searchFormulas } from './formulaSheet.js';
import { looksLikeWordProblem } from './wordProblem.js';
import { logEvent } from './usageLog.js';

const MAX_RESULTS = 6;
// How long typing has to pause before a search that found nothing is logged, so each word typed
// on the way to a longer search isn't logged on its own.
const EMPTY_SEARCH_PAUSE_MS = 1500;
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function setupQuickSearch(inputEl, resultsEl, openEntry, { solveWordProblem, canSolveWordProblem } = {}) {
  const close = () => {
    resultsEl.hidden = true;
    resultsEl.innerHTML = '';
  };
  const where = inputEl.id === 'quick-search-input' ? 'solver' : 'formulas';
  let emptySearchTimer;
  const open = (entry) => {
    clearTimeout(emptySearchTimer);
    logEvent('search-pick', { where, query: inputEl.value.trim(), picked: entry.name });
    inputEl.value = '';
    close();
    openEntry(entry);
  };

  const isWordProblem = (query) => Boolean(solveWordProblem && canSolveWordProblem() && looksLikeWordProblem(query));
  const solve = () => {
    const text = inputEl.value.trim();
    clearTimeout(emptySearchTimer);
    inputEl.value = '';
    close();
    solveWordProblem(text);
  };

  const render = () => {
    const query = inputEl.value.trim();
    clearTimeout(emptySearchTimer);
    if (!query) return close();
    if (isWordProblem(query)) {
      resultsEl.hidden = false;
      resultsEl.innerHTML = `<li><button type="button" class="quick-result word-problem">
        <span class="quick-name">Solve this word problem</span>
        <span class="quick-where">Claude reads it, then the app fills in the values and solves it</span>
      </button></li>`;
      resultsEl.querySelector('.word-problem').addEventListener('click', solve);
      return;
    }
    const matches = searchFormulas(query).slice(0, MAX_RESULTS);
    if (!matches.length) emptySearchTimer = setTimeout(() => logEvent('search-empty', { where, query }), EMPTY_SEARCH_PAUSE_MS);
    resultsEl.hidden = false;
    resultsEl.innerHTML = matches.length
      ? matches
          .map(
            (entry, i) => `<li><button type="button" class="quick-result" data-index="${i}">
              <span class="quick-name">${capitalize(entry.name)}</span>
              <span class="quick-where">${entry.tabLabel}${entry.where ? ` · ${entry.where}` : ''}</span>
            </button></li>`,
          )
          .join('')
      : `<li class="quick-empty">Nothing matches “${escapeHtml(query)}”. Try fewer words, like “sphere field” or “capacitor energy”.</li>`;
    resultsEl.querySelectorAll('.quick-result').forEach((button) =>
      button.addEventListener('click', () => open(matches[Number(button.dataset.index)])),
    );
  };

  inputEl.addEventListener('input', render);
  // Tapping anywhere else closes the suggestions. The Formulas page is rebuilt each time it opens,
  // so a listener whose box is gone removes itself instead of piling up.
  const closeOnOutsideClick = (event) => {
    if (!resultsEl.isConnected) {
      document.removeEventListener('click', closeOnOutsideClick);
      return;
    }
    if (!resultsEl.hidden && event.target !== inputEl && !resultsEl.contains(event.target)) close();
  };
  document.addEventListener('click', closeOnOutsideClick);
  inputEl.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && isWordProblem(inputEl.value.trim())) {
      solve();
    } else if (event.key === 'Enter') {
      const first = searchFormulas(inputEl.value.trim())[0];
      if (inputEl.value.trim() && first) open(first);
    }
    if (event.key === 'Escape') {
      inputEl.value = '';
      close();
    }
  });
}

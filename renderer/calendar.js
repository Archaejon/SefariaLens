'use strict';
/* global api */

// "Today's learning" in the sidebar. app.js opens anything with data-open-ref.
(() => {
  const SHOWN = new Set([
    'Parashat Hashavua', 'Haftarah', 'Daf Yomi', '929', 'Daily Mishnah',
    'Daily Rambam', 'Daf a Week', 'Halakhah Yomit', 'Tanya Yomi',
  ]);
  const REFRESH_MS = 30 * 60 * 1000;

  const section = document.getElementById('today-section');
  const box = document.getElementById('today');
  let sequence = 0;
  let loadedDate = '';

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);
  }

  function localDate() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }

  const inIsrael = () => localStorage.getItem('calendarIsrael') === '1';

  function itemHtml(item) {
    const spans = `<span class="today-kind">${escapeHtml(item.title)}</span><span class="today-value">${escapeHtml(item.display || item.ref)}</span>`;
    if (!item.ref) return `<div class="today-item is-static">${spans}</div>`;
    return `<button class="recent today-item" data-open-ref="${escapeHtml(item.ref)}" title="${escapeHtml(item.ref)}">${spans}</button>`;
  }

  function render(items, diaspora) {
    let shown = items.filter((item) => SHOWN.has(item.title));
    if (!shown.length) shown = items.filter((item) => item.ref).slice(0, 6);
    const list = shown.length
      ? shown.map(itemHtml).join('')
      : '<p class="muted small">No schedule for today.</p>';
    const label = diaspora
      ? 'Diaspora schedule · switch to Israel'
      : 'Israel schedule · switch to Diaspora';
    box.innerHTML = `${list}<button type="button" class="ghost tiny today-loc" id="today-loc">${label}</button>`;
  }

  async function load() {
    const seq = ++sequence;
    const diaspora = !inIsrael();
    loadedDate = localDate();
    try {
      const data = await api.rpc('calendar.today', { diaspora });
      if (seq !== sequence) return;
      render(data.items || [], diaspora);
      section.classList.remove('hidden');
    } catch (err) {
      if (seq !== sequence) return;
      section.classList.add('hidden');
      console.warn('Today\'s learning is unavailable:', err && err.message);
    }
  }

  box.addEventListener('click', (event) => {
    if (!event.target.closest('#today-loc')) return;
    localStorage.setItem('calendarIsrael', inIsrael() ? '0' : '1');
    load();
  });

  setInterval(() => {
    if (localDate() !== loadedDate) load();
  }, REFRESH_MS);

  load();
})();

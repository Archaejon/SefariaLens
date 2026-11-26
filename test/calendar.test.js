'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { Sefaria } = require('../src/sefaria.js');
const { createService } = require('../src/service.js');

const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'lens-calendar-'));

/** A Sefaria client whose network is a stub that records every URL. */
function client(body) {
  const urls = [];
  const sefaria = new Sefaria({
    cacheDir: tmpDir(),
    fetchImpl: async (url) => {
      urls.push(url);
      return { status: 200, ok: true, text: async () => JSON.stringify(body) };
    },
  });
  return { sefaria, urls };
}

function service(sefaria) {
  return createService({
    appDataDir: tmpDir(),
    version: 'test',
    platform: 'test',
    llm: { config: () => ({ configured: false, model: '' }) },
    sefaria,
  });
}

test('calendars asks for the local date and the diaspora setting', async () => {
  const { sefaria, urls } = client({ calendar_items: [] });
  await sefaria.calendars({ date: new Date(2026, 10, 26) });
  await sefaria.calendars({ date: new Date(2026, 10, 26), diaspora: false });

  assert.ok(urls[0].includes('/api/calendars?'));
  const first = new URL(urls[0]).searchParams;
  assert.strictEqual(first.get('year'), '2026');
  assert.strictEqual(first.get('month'), '11');
  assert.strictEqual(first.get('day'), '26');
  assert.strictEqual(first.get('diaspora'), '1');
  assert.strictEqual(first.has('timezone'), false);
  assert.strictEqual(new URL(urls[1]).searchParams.get('diaspora'), '0');
});

test('calendars shapes, filters and orders the items', async () => {
  const { sefaria } = client({
    calendar_items: [
      {
        title: { en: 'Daf Yomi', he: 'דף יומי' },
        displayValue: { en: 'Chullin 2', he: 'חולין ב׳' },
        ref: 'Chullin 2',
        heRef: 'חולין ב׳',
        category: 'Talmud',
        order: 3,
      },
      { title: { en: 'Empty' }, order: 0 },
      { title: { en: 'Parashat Hashavua' }, ref: 'Genesis 32:4-36:43', order: 1 },
    ],
  });
  const out = await sefaria.calendars({ date: new Date(2026, 10, 26) });

  assert.strictEqual(out.date, '2026-11-26');
  assert.strictEqual(out.diaspora, true);
  assert.deepStrictEqual(out.items.map((i) => i.title), ['Parashat Hashavua', 'Daf Yomi']);
  assert.deepStrictEqual(out.items[1], {
    title: 'Daf Yomi',
    heTitle: 'דף יומי',
    display: 'Chullin 2',
    heDisplay: 'חולין ב׳',
    ref: 'Chullin 2',
    heRef: 'חולין ב׳',
    category: 'Talmud',
    order: 3,
  });
});

test('calendars serves a repeated date from the cache', async () => {
  const { sefaria, urls } = client({ calendar_items: [] });
  await sefaria.calendars({ date: new Date(2026, 10, 26) });
  await sefaria.calendars({ date: new Date(2026, 10, 26) });
  assert.strictEqual(urls.length, 1);
});

test('calendars copes with a response that has no items', async () => {
  const { sefaria } = client({});
  const out = await sefaria.calendars({ date: new Date(2026, 10, 26) });
  assert.deepStrictEqual(out.items, []);
});

test('calendar.today passes the parsed date to the library', async () => {
  let received = null;
  const app = service({
    calendars: async (options) => {
      received = options;
      return { date: '2026-11-26', diaspora: false, items: [] };
    },
  });
  await app.call('calendar.today', { date: '2026-11-26', diaspora: false });

  assert.strictEqual(received.date.getFullYear(), 2026);
  assert.strictEqual(received.date.getMonth(), 10);
  assert.strictEqual(received.date.getDate(), 26);
  assert.strictEqual(received.diaspora, false);
});

test('calendar.today refuses a date it cannot read', async () => {
  const app = service({});
  await assert.rejects(app.call('calendar.today', { date: 'tomorrow' }), { code: 'BAD_INPUT' });
});

test('calendar.today is empty when the library has no calendar', async () => {
  const out = await service({}).call('calendar.today', {});
  assert.deepStrictEqual(out.items, []);
});

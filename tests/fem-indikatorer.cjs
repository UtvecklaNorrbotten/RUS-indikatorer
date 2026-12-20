// Kör mot en statisk server: RUS_TEST_URL=http://127.0.0.1:8000 node tests/fem-indikatorer.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { chromium } = require('playwright');
const base = process.env.RUS_TEST_URL || 'http://127.0.0.1:8000';
const indicators = ['1.1/5', '2.3/3', '2.3/4', '4.2/1', '4.4/3'];
const configs = require('../assets/indikatorer.json');
const data = Object.fromEntries(indicators.map(id => [id, require('../' + id + '/data.json')]));
function value(id, region, selections, year) {
  const d = data[id];
  const coordinates = configs[id].dimensions.map(dim => d.dimensions[dim.field].indexOf(selections[dim.field]));
  const row = d.series.find(row => row[0] === region && coordinates.every((x, i) => row[i + 1] === x));
  return row?.at(-1)[d.years.indexOf(year)] ?? null;
}
async function csvRows(page, id, output) {
  await page.getByRole('button',{name:'Ladda ned',exact:true}).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Valda data (CSV)', exact: true }).click();
  const download = await pending;
  const filename = path.join(output, id.replace('/', '-') + '.csv');
  await download.saveAs(filename);
  const text = (await fs.readFile(filename, 'utf8')).replace(/^\uFEFF/, '');
  const rows = text.split(/\r?\n/).map(line => {
    const cells = line.match(/"(?:[^"]|"")*"/g);
    assert.ok(cells, 'Quoted CSV cells');
    return cells.map(s => s.slice(1, -1).replaceAll('""', '"'));
  });
  return rows.slice(1).map(row => Object.fromEntries(rows[0].map((key, i) => [key, row[i]])));
}
(async () => {
  const browser = await chromium.launch(process.env.RUS_CHROMIUM ? {executablePath:process.env.RUS_CHROMIUM} : {});
  const output = await fs.mkdtemp(path.join(os.tmpdir(), 'rus-csv-'));
  try {
    for (const width of [1348, 390]) {
      const page = await browser.newPage({ viewport: { width, height: 956 }, acceptDownloads: true });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      for (const id of indicators) {
        await page.goto(`${base}/${id}/`);
        await page.locator('tbody tr').first().waitFor({state:'attached'});
        assert.equal(await page.locator('[role=alert]').count(), 0);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${id} overflows at ${width}px`);
        if (id !== '4.4/3') {
          assert.equal(await page.locator('svg.map path[data-region]').count(), 14);
          // CSV från kartan ska bevara saknade celler, särskilt Koladas luckor.
          if (id === '4.2/1') {
            const rows = await csvRows(page, id, output);
            const year = Number(await page.locator('.map-year-control input').getAttribute('aria-valuetext'));
            for (const row of rows) {
              const expected = value(id, row.Regionkod, { Laddkategori: 'Totalt' }, year);
              assert.equal(row['Antal laddpunkter'], expected === null ? '' : String(expected).replace('.', ','));
            }
          }
          await page.locator('svg.map path[data-region="2580"]').click();
          if(width<=700) await page.getByRole('button',{name:'Visa tidsserie'}).click();
          await page.locator('svg.chart:visible').waitFor();
          if(id.startsWith('2.3') && !await page.locator('.controls').isVisible()) await page.getByRole('button',{name:'Filter'}).click();
          if (id.startsWith('2.3')) await page.getByRole('combobox', { name: 'Geografi', exact: true }).selectOption('25');
          if (id === '2.3/3') {
            await page.getByRole('combobox', { name: 'Uppföljningstid', exact: true }).selectOption('Inom 3 år');
            const years = await page.locator('.panel select').locator('option').allTextContents();
            assert.ok(years.includes('2020/2021'));
            assert.ok(!years.includes('2023/2024'), 'Unfinished 3-year follow-up must not appear');
          }
        }
        const rows = await csvRows(page, id, output);
        if (id === '1.1/5') assert.equal(rows.find(r => r['År'] === '2024')['Deltagare per 100 invånare 7–25 år'], '46');
        if (id === '2.3/3') assert.equal(rows.find(r => r.Regionkod === '25' && r['Avgångsläsår'] === '2020/2021').Procent, '38,4');
        if (id === '2.3/4') assert.equal(rows.find(r => r.Regionkod === '25' && r['År'] === '2025')['Antal personer'], '15433');
        if (id === '4.2/1') assert.equal(rows.find(r => r['År'] === '2025')['Antal laddpunkter'], '388');
        if (id === '4.4/3') {
          assert.ok(Math.abs(Number(rows.find(r => r.Regionkod === '25')['Värde'].replace(',', '.')) - 147.174098544058) < 1e-9);
          await page.getByRole('button',{name:'Filter'}).click();
          await page.getByRole('combobox', { name: 'Mått', exact: true }).selectOption('kWh per lägenhet');
          const changed = await csvRows(page, id, output);
          assert.ok(Math.abs(Number(changed.find(r => r.Regionkod === '25')['Värde'].replace(',', '.')) - 14108.7450858794) < 1e-8);
          assert.equal(changed[0].Enhet, 'kWh/lägenhet');
        }
        console.log(`OK ${id}, ${width}px, karta/filter/CSV`);
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
    await fs.rm(output, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

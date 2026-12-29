import { legendWidth } from "./linjer.js?v=rus49";
import { seriesSelection } from "./markering.js?v=3";
import { comparisonMenu, geographyColor } from "./jamforelse.js?v=1";
import { lineDash } from "./linjer.js?v=rus49";
import {specialControls,drawMapPng} from "./export.js?v=rus49";
import {filename,chartPng,mobileInspection,outlineMap} from "./standard.js?v=rus49";
import { datasetValueAxis, lineChart, groupedBarChart, download, formatValue, svgNode, profile } from './diagram.js?v=rus49';
import { municipalityMap } from './kommunkarta.js?v=rus49';

const add = (parent, tag, text = '', className = '') => {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  parent.append(node);
  return node;
};
const load = async url => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};
const labelValue = row => !row || row.Varde === null ? 'Saknas'
  : `${row.Kvalificering === '>' ? '>' : ''}${formatValue(row.Varde)}`;

function field(parent, label, choices, value, change) {
  const wrapper = add(parent, 'label', '', 'field');
  add(wrapper, 'span', label);
  const select = add(wrapper, 'select');
  select.setAttribute('aria-label', label);
  select.replaceChildren(...choices.map(([code, name]) => new Option(name, code)));
  select.value = value;
  select.addEventListener('change', () => change(select.value));
  return { wrapper, select };
}

function button(parent, label, action, className = 'button') {
  const node = add(parent, 'button', label, className);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function link(parent, text, url) {
  const node = add(parent, 'a', text);
  node.href = url;
  node.target = '_blank';
  node.rel = 'noopener';
  return node;
}

async function start(root) {
  const id = root.dataset.dokumentindikator;
  const config = (await load(new URL('dokumentindikatorer.json' + new URL(import.meta.url).search, import.meta.url)))[id];
  const data = await load('./data.json');
  if (data.version !== 3 || config.dataset !== data.dataset) throw new Error('Fel dataformat eller dataset');
  const gdp = config.dataset === 'GDP_Beviljade_medel';
  const separator = gdp ? ', ' : ', ';
  let sourceDate = '';
  if (gdp) {
    config.unit = 'mnkr';
    for (const row of data.rows) {
      if (row.Enhet !== 'Kronor') throw new Error('Oväntad enhet i GDP');
      if (Number.isFinite(row.Varde)) row.Varde /= 1_000_000;
      row.Enhet = config.unit;
    }
    // The energy file's HTTP Last-Modified can predate observations in the
    // file. The data retrieval date is the comparable and verifiable date.
    if (data.updated) sourceDate = '. Senaste datahämtningen ' + data.updated;
  }
  const geometry = config.map ? await load(`../../assets/${config.map}`) : null;
  const regions = data.regions;
  const years = [...new Set(data.rows.map(row => row.Ar))].sort((a, b) => a - b);
  const orderedCodes = Object.keys(regions).sort((a, b) => regions[a].localeCompare(regions[b], 'sv'));
  const state = { region: config.region, compare: config.countyComparison ? '24' : '',
    view: geometry ? 'map' : 'trend', year: years.at(-1), pin: null,
    parts: config.dimensions.map(dim => dim.default) };
  const key = (year, code, parts) => JSON.stringify([year, code, ...parts]);
  const values = new Map(data.rows.map(row => [key(row.Ar, row.Regionkod,
    config.dimensions.map(dim => row[dim.field])), row]));
  const get = (year, code) => values.get(key(year, code, state.parts));

  root.replaceChildren();
  const header = add(root, 'header');
  add(header, 'h1', config.title);
  const description = add(header, 'p', config.description);
  if (config.relatedViews) {
    const nav = add(header, 'nav', '', 'series-navigation series-navigation--switch');
    nav.setAttribute('aria-label', 'Finansiering');
    for (const view of config.relatedViews) {
      const anchor = add(nav, 'a', view.label);
      anchor.href = view.href;
      if (view.active) anchor.setAttribute('aria-current', 'page');
    }
  }
  if (data.issues?.length) {
    const issues = add(root, 'aside', '', 'document-issues');
    issues.setAttribute('aria-label', 'Avgränsning och källkontroll');
    data.issues.forEach(issue => add(issues, 'p', issue));
  }
  const controls = add(root, 'div', '', 'controls');
  const geo = field(controls, config.countyComparison ? 'Län' : 'Geografi',
    orderedCodes.map(code => [code, regions[code]]), state.region, value => {
      state.region = value;
      state.pin = null;
      render();
    });
  if (config.snapshot) geo.wrapper.hidden = true;
  const dims = config.dimensions.map((dim, i) => field(controls, dim.label,
    dim.order.map(value => [value, value]), state.parts[i], value => {
      state.parts[i] = value;
      state.pin = null;
      render();
    }));
  const comparison = !config.snapshot && field(controls, 'Jämför med', [], '', value => {
    state.compare = value;
    render();
  });
  const mode = !config.snapshot && field(controls, 'Visning',
    [['level','Nivå'], ['index','Utveckling (index)']], 'level', render);
  let baseYear;
  const priceLevel = () => state.parts[0] === 'Ja' ? data.priceYear + ' års priser' : 'Löpande priser';
  const unit = () => baseYear == null ? config.unit : (gdp ? 'Index ' : 'Index ') + baseYear + ' = 100';
  function amount(row) {
    if (baseYear == null || !Number.isFinite(row?.Varde)) return row?.Varde;
    const base = get(baseYear, row.Regionkod)?.Varde;
    return row.Ar >= baseYear && base > 0 ? 100 * row.Varde / base : null;
  }
  const shownValue = row => baseYear == null ? labelValue(row) : formatValue(amount(row));
  const toolbar = add(root, 'div', '', 'toolbar');
  const views = add(toolbar, 'div', '', 'view-switch');
  const trendButton = geometry && button(views, 'Tidsserie', () => { state.view = 'trend'; render(); }, 'toggle');
  const mapButton = geometry && button(views, 'Karta', () => { state.view = 'map'; render(); }, 'toggle');
  button(controls, 'Återställ urval', () => {
    state.region = config.region;
    if (mode) mode.select.value = "level";
    state.compare = config.countyComparison ? '24' : '';
    state.view = geometry ? 'map' : 'trend';
    state.parts = config.dimensions.map(dim => dim.default);
    state.pin = null;
    state.year = years.at(-1);
    dims.forEach((dim, i) => { dim.select.value = state.parts[i]; });
    render();
  });
  if (config.breaks?.length) {
    add(root, 'p', 'Metodförändringar: ' + config.breaks.map(b => `${b.year}: ${b.text}`).join(', ')
      + '. Linjer kopplas inte över dessa gränser.', 'document-breaks');
  }
  const viewNote = geometry && add(root, 'p', '', 'selection-note');
  const visual = add(root, 'div', '', 'visual');
  const card = add(visual, 'section', '', 'plot-card');
  const plotHeader = add(card, 'div', '', 'plot-header');
  const heading = add(plotHeader, 'h2');
  heading.tabIndex = -1;
  const snapshot = config.snapshot && add(card, 'p', '', 'document-snapshot');
  const chartSvg = svgNode(card, 'svg', { class: 'chart', role: 'img', 'aria-label': config.title });
  const mapSvg = geometry && svgNode(card, 'svg', { class: 'map', role: 'group', 'aria-label': 'Kommuner i Norrbottens län' });
  const legend = add(card, 'div', '', 'document-legend');
  const panel = add(visual, 'section', '', 'panel');
  const year = field(config.snapshot ? controls : panel, config.snapshot ? 'Årsbok' : 'År', years.map(y => [String(y), String(y)]), String(state.year), value => {
    state.pin = Number(value);
    state.year = Number(value);
    render();
  });
  const mapScale = geometry && add(panel, 'div', '', 'map-scale');
  if (mapScale) { add(mapScale, 'span', '0 %'); add(mapScale, 'span', '100 %'); }
  const scroll = add(panel, 'div', '', 'values-scroll');
  const table = add(scroll, 'table', '', 'document-table');
  const caption = add(table, 'caption');
  const tbody = add(table, 'tbody');
  const sourceDetail = gdp ? null : add(panel, 'details', '', 'document-provenance');
  if (sourceDetail) add(sourceDetail, 'summary', 'Kontrollera valda värden i källan');
  const references = sourceDetail && add(sourceDetail, 'ul', '', 'metadata');
  const empty = add(card, 'p', 'Värden saknas för det här urvalet.', 'selection-note');
  const chart = config.snapshot ? groupedBarChart(chartSvg) : lineChart(chartSvg, (y, pin) => {
    if (pin) state.pin = y;
    showYear(y);
  }, () => showYear(state.pin ?? years.at(-1)));
  const selection = seriesSelection((id, event) => {
    const restore = legend.contains(event.currentTarget);
    render();
    if (restore) legend.querySelector(`[data-series="${id}"]`)?.focus({preventScroll:true});
  });
  if (!config.snapshot) selection.bind(chartSvg, path => path.dataset.line);
  controls.addEventListener("change", selection.clear, true);
  controls.addEventListener("click", event => {
    if (event.target.closest("button")) selection.clear();
  }, true);
  const updateMap = geometry && municipalityMap(mapSvg, geometry, code => {
    state.region = code;
    state.view = 'trend';
    render();
    heading.focus({ preventScroll: true });
  }, formatValue);
  const footer = add(root, 'footer');
  const metadata = add(footer, 'p', 'Källa: ', 'metadata');
  if (gdp && config.energySourceUrl) {
    link(metadata, 'Vinnova, Formas, Forte och Vetenskapsrådet', config.sourceUrl);
    metadata.append(' och ');
    link(metadata, 'Energimyndigheten', config.energySourceUrl);
    metadata.append(' via GDP');
  } else link(metadata, config.source, config.sourceUrl);
  if (gdp) metadata.append(sourceDate + '.');
  else if (data.updated) metadata.append(`. Senaste datahämtningen ${data.updated}.`);
  else metadata.append('. Säkert publicerings- eller uppdateringsdatum saknas.');
  const note = add(footer, 'p', config.note, 'metadata');
  if (data.priceYear) {
    note.append(' ');
    link(note, 'KPI, SCB TAB7052', 'https://statistikdatabasen2.scb.se/sv/table/TAB7052');
  }
  if (config.methodUrl) { note.append(' '); link(note, 'PTS metodbeskrivning', config.methodUrl); }
  if (data.revisions?.length) add(footer, 'p', `${data.revisions.length} revideringar i överlappande PRV-år har införts från årsbok 2025. `
    + data.revisions.map(r => `${regions[r.Regionkod]} ${r.Ar}: ${r.fore} → ${r.efter}`).join('; '), 'metadata');
  if (!gdp) {
    const provenance = add(footer, 'details', '', 'document-provenance');
    add(provenance, 'summary', 'Källfiler och versioner');
    const list = add(provenance, 'ul', '', 'metadata');
    for (const [name, source] of Object.entries(data.sources)) {
      const li = add(list, 'li');
      link(li, name, source.url);
      li.append(`${separator}SHA-256 ${source.sha256}`);
    }

  }
  let shownRows = [];
  const codes = () => state.compare && state.compare !== state.region
    ? [state.region, state.compare] : [state.region];
  const mapCodes = geometry ? Object.keys(geometry.features).sort((a, b) => regions[a].localeCompare(regions[b], 'sv')) : [];

  const grid=add(card,"div","","data-grid");
  const refresh=specialControls(toolbar,views,controls,grid,config.title,render,exportImage,
    ()=>exportCsv(false),()=>exportCsv(true));
  let keys=[];
  if (geometry) {
    outlineMap(mapSvg);
    mobileInspection(root,chartSvg,mapSvg,panel);
  } else if (!config.snapshot) mobileInspection(root,chartSvg,null,panel);
  const sliderBox=geometry && add(panel,"label","Kartår","map-year-control");
  const yearLabel=geometry && add(sliderBox,"span");
  const slider=geometry && add(sliderBox,"input");
  if (slider) {
    slider.type="range";
    slider.min=0;
    slider.max=years.length-1;
    slider.addEventListener("input",()=>{state.pin=years[+slider.value];render()});
    panel.insertBefore(sliderBox,scroll);
  }
  function showYear(y) {
    state.year = y;
    year.select.value = String(y);
    if (!config.snapshot && state.view !== 'map') chart.focus(y);
    shownRows = (state.view === 'map' ? mapCodes : codes()).map(code => get(y, code)).filter(Boolean);
    caption.textContent = slider && !sliderBox.hidden ? unit() : `${config.snapshot ? 'Årsbok ' : ''}${y}${separator}${unit()}`;
    tbody.replaceChildren();
    references?.replaceChildren();
    for (const row of shownRows) {
      const tr = add(tbody, 'tr');
      const th = add(tr, 'th');
      th.scope = 'row';
      if (state.view === 'map') button(th, row.Region, () => {
        state.region = row.Regionkod; state.view = 'trend'; render();
      }, 'series-button');
      else th.textContent = row.Region;
      const value = add(tr, 'td', shownValue(row));
      if (row.Kvalificering && row.Kvalificering !== '>') value.title = row.Kvalificering;
      if (!references) continue;
      const li = add(references, 'li');
      const page = /PDF-sida (\d+)|^Sida (\d+)/.exec(row.Position);
      link(li, `${row.Region}: ${labelValue(row)} ${row.Enhet}`, row.Kalla + (page ? `#page=${page[1] ?? page[2]}` : ''));
      li.append(`, ${row.Tabell}; ${row.Position}`);
      if (row.Namnare !== undefined) li.append(`, Nämnare: ${formatValue(row.Namnare)} ${row.Bas.toLowerCase()}`);
    }
    if (state.view === 'map') {
      updateMap({ year: y, regions, values: Object.fromEntries(shownRows.map(r => [r.Regionkod, r.Varde])),
        active: state.region, unit: config.unit, range: [0, 100] });
      for (const path of mapSvg.querySelectorAll('[data-region]')) {
        const row = get(y, path.dataset.region);
        const description = `${regions[path.dataset.region]}, ${labelValue(row)} procent`;
        path.setAttribute('aria-label', description);
        path.querySelector('title').textContent = description;
      }
    }
  }

  function render() {
    if (data.priceYear) description.textContent = config.description + ' ' + priceLevel() + '.';
    geo.select.value = state.region;
    const isMap = state.view === 'map';
    if (isMap) selection.clear();
    geo.wrapper.hidden=isMap || orderedCodes.length === 1;
    baseYear = undefined;
    if (comparison) {
      state.compare = comparisonMenu(comparison.select,regions,state.region,state.compare,code =>
        years.some(y => [state.region,code].every(c => Number.isFinite(get(y,c)?.Varde))));
      comparison.wrapper.hidden = isMap || comparison.select.options.length < 2;
      const start = years.find(y => codes().every(c => get(y,c)?.Varde > 0));
      const qualified = codes().some(c => years.some(y => get(y,c)?.Kvalificering === '>'));
      mode.wrapper.hidden = isMap || !state.compare || start == null || start === years.at(-1) || qualified;
      if (mode.wrapper.hidden && !isMap) mode.select.value = 'level';
      if (!mode.wrapper.hidden && mode.select.value === 'index') baseYear = start;
    }
    const periods = years.filter(y => baseYear == null || y >= baseYear);
    if (!periods.includes(state.pin)) state.pin = null;
    for (const option of year.select.options) option.disabled = !periods.includes(Number(option.value));
    year.wrapper.hidden=isMap || years.length<2;
    if (slider) sliderBox.hidden=!isMap || years.length<2;
    refresh(isMap);
    if (viewNote) {
      viewNote.hidden = !isMap;
      viewNote.textContent = 'Klicka på en kommun i kartan eller tabellen för att visa dess tidsserie. Färgskalan är densamma för alla år.';
    }
    if (geometry) {
      mapSvg.toggleAttribute('hidden', !isMap);
      mapScale.hidden = !isMap;
      trendButton.setAttribute('aria-pressed', String(!isMap));
      mapButton.setAttribute('aria-pressed', String(isMap));
    }
    chartSvg.toggleAttribute('hidden', isMap);
    heading.textContent = (isMap ? 'Kommuner i Norrbottens län' : codes().map(c => regions[c]).join(' och '))
      + (gdp || baseYear == null ? '' : ', ' + unit())
      + (data.priceYear ? separator + priceLevel() : state.parts.length ? separator + state.parts.join(separator) : '');
    legend.replaceChildren();
    const selectedRows = data.rows.filter(row => codes().includes(row.Regionkod)
      && config.dimensions.every((dim, i) => row[dim.field] === state.parts[i]));
    empty.hidden = isMap || selectedRows.some(row => row.Varde !== null);
    if (config.snapshot) {
      const row = data.rows.find(item => item.Ar === state.year);
      heading.textContent += ', Årsbok ' + row.Ar;
      snapshot.textContent = `${formatValue(row.Varde)} euro`;
      chart.render({ groups: [{ name: 'Norrbotten', values: [row.Varde] }], legend: ['Beviljade medel'], unit: 'Euro' });
    } else if (!isMap) {
      const series = codes().map((code, i) => {
        const span = button(legend, "", event => selection.choose(code, event), "series-button");
        span.style.width = "auto";
        span.dataset.series = code;
        selection.legend(span, code);
        const color = geographyColor(code, state.compare, profile);
        const dash = lineDash(i);
        const swatch = svgNode(span, "svg", { width: 34, height: 9, "aria-hidden": true });
        svgNode(swatch, "line", { x1: 0, x2: 34, y1: 4.5, y2: 4.5,
          stroke: color, "stroke-width": legendWidth, "stroke-dasharray": dash });
        span.append(regions[code]);
        return { id: code, name: regions[code], values: new Map(periods.map(y => [y, amount(get(y, code))])),
          color, dash };
      });
      keys=series;
      const valuesInView = (config.scaleToSelection ? codes() : orderedCodes).flatMap(code => periods.map(y => amount(get(y,code))));
      chart.render({ years: periods, series, selected: selection.selected, unit: gdp && baseYear == null ? 'Miljoner kronor' : unit(), year: state.year, integerTicks: config.integerTicks,
        fixedAxis: datasetValueAxis(valuesInView,6,false),
        seriesBreaks: (config.breaks ?? []).map(b => b.year) });
    }
    showYear(state.pin ?? years.at(-1));
    if (slider) {
      slider.title=String(state.year);
      slider.value=years.indexOf(state.year);
      yearLabel.textContent=state.year;
      slider.setAttribute("aria-valuetext",String(state.year));
    }
    visual.classList.toggle("table-mode",!grid.hidden);
    legend.hidden=!grid.hidden;
    if(snapshot) snapshot.hidden=!grid.hidden;
    if (!grid.hidden) {
      grid.replaceChildren();
      if (isMap && years.length>1) field(grid,"Kartår",years.map(y=>[y,y]),state.year,v=>{state.pin=Number(v);render()});
      const result=add(grid,"table");
      add(result,"caption",config.title+separator+heading.textContent);
      const head=add(add(result,"thead"),"tr");
      for(const name of ["År","Geografi",unit()]) add(head,"th",name).scope="col";
      const body=add(result,"tbody");
      for (const row of isMap ? shownRows : selectedRows) {
        const tr=add(body,"tr");
        add(tr,"th",row.Ar).scope="row";
        add(tr,"td",row.Region);
        add(tr,"td",shownValue(row),"amount");
      }
    }
  }

  function exportCsv(all) {
    const rows = all ? data.rows : config.snapshot ? data.rows.filter(row => row.Ar === state.year) : state.view === 'map' ? shownRows : data.rows.filter(row => codes().includes(row.Regionkod)
      && config.dimensions.every((dim, i) => row[dim.field] === state.parts[i]));
    const indexed = !all && baseYear != null;
    const fields = indexed ? [...data.csvFields,unit()] : data.csvFields;
    const quote = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const headers = gdp ? fields.map(name => name === "Kallvarde" ? "Kallvarde (kr)" : name) : fields;
    const csv = [headers, ...rows.map(row => fields.map(name => indexed && name === unit() ? String(amount(row) ?? '').replace('.', ',') : typeof row[name] === 'number'
      ? String(row[name]).replace('.', ',') : row[name]))].map(row => row.map(quote).join(';')).join('\r\n');
    download('\ufeff' + csv, 'text/csv;charset=utf-8', filename(config.title,all?"alla data":"valda data","csv"));
  }

  async function exportImage(canvas) {
    const source = gdp ? 'Källa: ' + config.source + sourceDate : "Källa: "+config.source.split(",")[0]+(data.updated?". Senast uppdaterad "+data.updated:"");
    if(state.view==="map"){
      const entries=mapCodes.map(code=>({code,value:get(state.year,code)?.Varde,label:labelValue(get(state.year,code)),
        color:mapSvg.querySelector('[data-region="'+code+'"]').getAttribute("fill")}))
        .sort((a,b)=>(b.value??-Infinity)-(a.value??-Infinity));
      drawMapPng(canvas,entries,heading.textContent+", "+state.year,source,["0 %","100 %"],
        {config,geometry,regions,unit:config.unit,formatObservation:formatValue});
    } else await chartPng(canvas,[chartSvg],config.title,heading.textContent,source,keys,profile);
  }
  render();
  let previousHeight = 0;
  new ResizeObserver(() => {
    const height = Math.ceil(root.getBoundingClientRect().height);
    if (height !== previousHeight) { previousHeight = height; parent.postMessage({ type: 'rus:height', height }, '*'); }
  }).observe(root);
}

for (const root of document.querySelectorAll('[data-dokumentindikator]')) {
  start(root).catch(error => {
    console.error(error);
    const status = root.querySelector('[role="status"]') ?? add(root, 'p');
    status.setAttribute('role', 'alert');
    status.textContent = 'Statistiken kunde inte läsas. Försök igen senare.';
  });
}

import { lineWidth, legendWidth } from "./linjer.js?v=rus48";
import { seriesSelection } from "./markering.js?v=3";
import { comparisonMenu, geographyColor } from "./jamforelse.js?v=1";
import { lineDash, vegaDash } from "./linjer.js?v=rus48";
import { yearRange, filterPanel, filename, chartPng } from "./standard.js?v=rus48";
import { download, svgNode, profile, formatValue, timeSteps } from "./diagram.js?v=rus48";

const background = "#F8F9F6";
const font = "Segoe UI, Arial, sans-serif";
const powerBiColors = ["#118DFF", "#12239E", "#E66C37", "#6B007B", "#E044A7", "#744EC2"];
const wastePatterns = [
  { color: "#253F8E", stroke: "#DCE4FF", path: "M-2,2L2,-2 M0,8L8,0 M6,10L10,6" },
  { color: "#FFD700", stroke: "#705900" },
  { color: "#DB6962", stroke: "#522521", path: "M0,4H8" },
  { color: "#01B4DD", stroke: "#124855", path: "M-2,6L2,10 M0,0L8,8 M6,-2L10,2" },
  { color: "#487629", stroke: "#E6F3DE", path: "M4,0V8" }
];
const locale = { decimal: ",", thousands: "\u00a0", grouping: [3], currency: ["", " kr"] };
const byName = (a, b) => a.localeCompare(b, "sv");
const historyLegendStrokeWidth = legendWidth;
const breadthFormat = new Intl.NumberFormat("sv-SE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function barSelection(fields, name) {
  return { name, select: { type: "point", fields, toggle: "true", clear: "dblclick, keydown[event.key === 'Escape']" } };
}

function selectedOpacity(name) {
  return { condition: { param: name, value: 1 }, value: 0.25 };
}

function wasteSpec(rows, years, unit, patterns) {
  const sums = new Map();
  for (const { Region_kort, Varde } of rows) {
    sums.set(Region_kort, (sums.get(Region_kort) ?? 0) + (Varde ?? 0));
  }
  const names = [...sums.keys()].sort((a, b) => sums.get(b) - sums.get(a) || byName(a, b));
  return {
    height: 427,
    params: [barSelection(["Region_kort", "Ar"], "stapel")],
    mark: { type: "bar", cursor: "pointer", stroke: "#333333", strokeWidth: 0.6 },
    encoding: {
      x: { field: "Region_kort", type: "nominal", sort: names,
        axis: { title: "Kommun", labelAngle: -35, labelPadding: 8, labelLimit: 135 } },
      xOffset: { field: "Ar", sort: years, scale: { domain: years } },
      y: { field: "Varde", type: "quantitative", axis: { title: unit, tickCount: 6 }, scale: { zero: true } },
      color: { field: "Ar", type: "nominal",
        scale: { domain: years, range: patterns.map(({ id }) => `url(#${id})`) },
        legend: { title: "År", orient: "top", symbolType: "square", symbolSize: 144,
          symbolStrokeColor: "#333333", symbolStrokeWidth: 0.6 } },
      opacity: selectedOpacity("stapel"),
      tooltip: [
        { field: "Region", title: "Geografi" },
        { field: "Ar", title: "År", type: "ordinal" },
        // Vega-Lite placerar titeln i ett uttryck som tolkar radbrytningen.
        { field: "Varde", title: unit.replace(" (", "\\n("), type: "quantitative", format: ",.2~f" }
      ]
    }
  };
}

// Vega räknar om steget när diagrammets bredd ändras.
function yearAxis(years) {
  const end = Number(years.at(-1));
  const span = end - Number(years[0]);
  const step = timeSteps(span).reduceRight((fallback, n) =>
    `(${n} * width >= ${52 * span} ? ${n} : ${fallback})`);
  return { values: years, labelOverlap: false, labelFlush: true,
    labelExpr: `(${end} - datum.value) % ${step} == 0 ? datum.label : ''` };
}

function migrationSpec(sex, types, unit, years) {
  return {
    height: 265,
    title: { text: `Inflyttningar ${sex.toLowerCase()}`, anchor: "start" },
    encoding: {
      x: { field: "Ar", type: "quantitative",
        scale: { zero: false, nice: false },
        axis: { title: "År", format: "d", ...yearAxis(years) } },
      y: { field: "Varde", type: "quantitative", stack: "zero", scale: { zero: true },
        axis: { title: unit, tickCount: 5 } },
      color: { field: "Variabel", type: "nominal",
        scale: { domain: types, range: powerBiColors.slice(0, types.length) }, legend: null },
      order: { field: "Ordning", type: "quantitative", sort: "ascending" }
    },
    layer: [
      { mark: { type: "area", fillOpacity: 0.42, line: { strokeWidth: lineWidth } },
        encoding: { strokeDash: { field: "Variabel", type: "nominal", legend: null,
          scale: { domain: types, range: types.map((_, i) => vegaDash(i)) } } } },
      {
        params: [{ name: "punkt", select: { type: "point", on: "pointerover, click", clear: "pointerout",
          fields: ["Ar", "Variabel"], toggle: false } }],
        mark: { type: "point", filled: true, size: 125 },
        encoding: {
          opacity: { condition: { param: "punkt", empty: false, value: 1 }, value: 0 },
          tooltip: [
            { field: "Ar", type: "ordinal", title: "År" },
            { field: "Variabel", title: "Typ av inflyttning" },
            { field: "Varde", type: "quantitative", title: unit, format: ",.2~f" },
            { field: "Antal", type: "quantitative", title: "Antal", format: ",d" }
          ]
        }
      }
    ]
  };
}

function formatBreadthTooltip(tooltip) {
  tooltip[0].title = "Geografi";
  tooltip.find(item => item.field === "Varde").title = "Andel (%)";
  tooltip.sort((a, b) => (a.field === "Varde") - (b.field === "Varde"));
}

function configureBreadthTrend(spec, years, series) {
  const { tooltip, ...encoding } = spec.encoding;
  formatBreadthTooltip(tooltip);
  encoding.y.scale = { zero: false, nice: true, padding: 12 };
  encoding.x.scale = { domain: years };
  Object.assign(encoding.x.axis, yearAxis(years));
  encoding.color.scale = { domain: series.map(item => item.name), range: series.map(item => item.color) };
  encoding.color.legend = null;
  spec.encoding = encoding;
  const { point, ...line } = spec.mark;
  spec.layer = [
    {
      mark: { ...line, strokeWidth: lineWidth },
      encoding: {
        strokeDash: { field: "Region_kort", type: "nominal", legend: null,
          scale: { domain: series.map(item => item.name), range: series.map(item => item.dash) } }
      }
    },
    { mark: { type: "point", ...point } },
    {
      params: [{ name: "narmaste", select: { type: "point", nearest: true,
        fields: ["Ar", "Region_kort"], on: "pointermove", clear: "pointerout", toggle: false } }],
      mark: { type: "point", filled: true, size: 180, stroke: "white", strokeWidth: 1.4 },
      encoding: {
        tooltip,
        opacity: { condition: { param: "narmaste", empty: false, value: 1 }, value: 0 }
      }
    }
  ];
  delete spec.mark;
}

function addBarPatterns(svg, patterns) {
  if (!svg || !patterns.length || svg.querySelector("defs[data-bar-patterns]")) return;
  const defs = svgNode(svg, "defs", { "data-bar-patterns": "" });
  // Vega skapar själva diagrammet. Samma SVG-mönster behövs i visningen och vid export.
  for (const { id, color, stroke, path } of patterns) {
    const pattern = svgNode(defs, "pattern", { id, patternUnits: "userSpaceOnUse", width: 8, height: 8 });
    svgNode(pattern, "rect", { width: 8, height: 8, fill: color });
    if (path) {
      svgNode(pattern, "path", { d: path, fill: "none", stroke, "stroke-width": 1.15 });
    } else {
      svgNode(pattern, "circle", { cx: 4, cy: 4, r: 1.25, fill: stroke });
    }
  }
}

async function makeChart(scroller, spec, rows, { minimumWidth = 0, patterns = [], onHoverYear } = {}) {
  const { vegaEmbed, vega } = window;
  if (!vegaEmbed) throw new Error("Diagrammotorn kunde inte laddas.");
  const anchor = document.createElement("div");
  anchor.className = "powerbi-chart";
  anchor.style.minWidth = `${minimumWidth}px`;
  scroller.append(anchor);
  if (minimumWidth) {
    scroller.tabIndex = 0;
    scroller.setAttribute("role", "region");
    scroller.setAttribute("aria-label", "Diagram med horisontell rullning vid behov");
  }

  const width = Math.floor(anchor.getBoundingClientRect().width);
  const labelSize = width < 600 ? 12 : width < 900 ? 14 : 16;
  const config = spec.config ?? {};
  const viewSpec = {
    "$schema": "https://vega.github.io/schema/vega-lite/v5.json",
    ...spec,
    width,
    autosize: { type: "fit", contains: "padding", resize: true },
    data: { name: "dataset", values: rows },
    config: {
      ...config, background, font, view: { ...config.view, stroke: null },
      axis: {
        gridColor: "#D9D9D9", gridOpacity: 0.35, domain: false, ticks: false, ...config.axis,
        labelFont: font, labelFontSize: labelSize, titleFont: font, titleFontSize: labelSize
      },
      legend: { ...config.legend, labelFont: font, labelFontSize: labelSize, titleFontSize: labelSize },
      title: { ...config.title, font, fontSize: Math.min(20, labelSize + 4) },
      text: { ...config.text, font }
    }
  };
  const { view } = await vegaEmbed(anchor, viewSpec, { renderer: "svg", actions: false, formatLocale: locale, defaultStyle: true });
  if (onHoverYear) view.addSignalListener("narmaste", (_, value) => onHoverYear(value?.Ar?.[0]));
  addBarPatterns(anchor.querySelector("svg"), patterns);
  let currentWidth = width;
  const observer = new ResizeObserver(() => {
    const nextWidth = Math.floor(anchor.getBoundingClientRect().width);
    if (nextWidth > 0 && nextWidth !== currentWidth) {
      currentWidth = nextWidth;
      view.width(nextWidth).runAsync().then(() => addBarPatterns(anchor.querySelector("svg"), patterns));
    }
  });
  observer.observe(anchor);

  return {
    dispose() { observer.disconnect(); view.finalize(); scroller.remove(); },
    show(values) {
      return view.change("dataset", vega.changeset().remove(() => true).insert(values)).runAsync();
    },
    async svg() {
      const figure = new DOMParser().parseFromString(await view.toSVG(), "image/svg+xml").documentElement;
      addBarPatterns(figure, patterns);
      return figure;
    }
  };
}

export async function renderPowerBiPage(root, config, data, id, ui) {
  const { add, field, link, load, readData, setupEmbed, addMethodInfo, downloadControls, downloadCsv, button } = ui;
  const { years, dimensions, get } = readData(config, data);
  const { regions } = data;
  const codes = Object.keys(regions);
  const view = config.powerBiView;
  const migration = view === "inflyttning";
  const breadth = view === "branschbredd";
  const url = new URL(location.href);
  const history = breadth && url.searchParams.get("diagram") === "utveckling";
  const shortName = code => code === "25" ? "Norrbotten" : regions[code];
  const totalType = "Samtliga inflyttningar";
  const allTypes = migration ? dimensions[1].parts : [];
  const splitTypes = allTypes.filter(type => type !== totalType);
  const births = migration ? ["Totalt", ...dimensions[2].parts] : [];
  const allSexes = migration ? ["Totalt", ...dimensions[0].parts] : [];
  let birth = "Totalt";
  let types = splitTypes;
  let sexChoice = "";
  let typeChoice = "";
  let sexes = migration ? dimensions[0].parts : [];
  const geographyName = code => migration ? regions[code] : shortName(code);
  const options = codes.sort((a, b) => byName(geographyName(a), geographyName(b)))
    .map(code => [code, geographyName(code)]);
  const historyColors = ["#253F8E", "#A82D45", "#00788A", "#68429A", "#A06000", "#0D6B5A", "#C64F16",
    "#58262A", "#3B6691", "#952B75", "#5F5E11", "#496646", "#734C24", "#536171"];
  let municipalityIndex = 0;
  const historySeries = history ? options.map(([code, name]) => {
    if (code === "25") return { code, name, color: "#487629", dash: [1, 0] };
    const index = municipalityIndex++;
    return { code, name, color: historyColors[index],
      dash: vegaDash(index + 1) };
  }) : [];
  let shownRegions = new Set(codes);
  let region = migration || history ? config.region : "";
  let reference = "";
  let charts = [];
  let downloadRows = [];
  let pinnedYear;
  let hoverYear;

  root.replaceChildren();
  root.classList.add("powerbi-page");
  const header = add(root, "header");
  const top = add(header, "div", "", "powerbi-top");
  const title = history ? "Utvecklingen av branschbredd"
    : view === "avfall" ? "Mängd kommunalt avfall till deponi" : config.title;
  document.title = `${title} – RUS-indikatorer`;
  const heading = add(top, "div");
  add(heading, "h1", title);
  const subtitle = breadth && !history && add(heading, "p", "", "powerbi-subtitle");
  const toolbar = add(header,"div","","toolbar");
  const views = add(toolbar,"div","","view-switch");
  const actions = add(toolbar,"div","","plot-actions");
  const control = add(header,"div","","controls");
  field(control, "Geografi", migration ? options : [["", "Alla geografier"], ...options],
    region, code => {
      region = code;
      refreshComparison();
      if (history) {
        shownRegions = new Set(codes);
        refreshHistoryLegend();
      }
      update().catch(showError);
    });
  const comparison = field(control, "Jämför med", [], "", code => {
    reference = code;
    refreshComparison();
    if (history) refreshHistoryLegend();
    update().catch(showError);
  });
  if (migration) {
    const change = () => {
      refreshComparison();
      for (const item of legend.children) item.hidden = !types.includes(item.dataset.type);
      update().catch(showError);
    };
    field(control, "Födelseregion", births.map(v => [v,v]), birth, v => {
      birth = v;
      change();
    });
    field(control, "Kön", [["", "Uppdelat efter kön"], ...allSexes.map(v => [v,v])], "", v => {
      sexChoice = v;
      sexes = v ? [v] : dimensions[0].parts;
      change();
    });
    field(control, "Typ av inflyttning", [["", "Uppdelat efter typ"], ...allTypes.map(v => [v,v])], "", v => {
      typeChoice = v;
      // Lägg aldrig SCB:s total ovanpå delserierna.
      types = v ? [v] : splitTypes;
      change();
    });
  }
  let baseYear;
  const mode = history && field(control, "Visning", [["level","Nivå"], ["index","Utveckling (index)"]], "level", () => {
    refreshComparison();
    update().catch(showError);
  });
  const refresh = filterPanel(control,views,id,button);
  function refreshComparison() {
    reference = comparisonMenu(comparison.input, regions, region, reference, code => Boolean(region) &&
      years.some(year => migration
        ? sexes.some(sex => types.some(type => Number.isFinite(get(year,code,[sex,type,birth],true))))
        : Number.isFinite(get(year,code,[])) && Number.isFinite(get(year,region,[]))));
    comparison.wrapper.hidden = !region || comparison.input.options.length < 2;
    if (history) {
      const first = years.find(y => reference && get(y,region,[]) > 0 && get(y,reference,[]) > 0);
      mode.wrapper.hidden = first == null || first === years.at(-1);
      if (mode.wrapper.hidden) mode.input.value = "level";
      baseYear = mode.input.value === "index" ? first : undefined;
    }
    refresh();
  }
  refreshComparison();
  const toggle = button(actions,"Visa som tabell",()=>{
    grid.hidden = !grid.hidden;
    (history ? visual : plots).hidden = !grid.hidden;
    toggle.textContent = grid.hidden ? "Visa som tabell" : "Visa diagram";
    svgButton.hidden = !grid.hidden;
    refreshTable();
  },"table-toggle");
  const svgButton = downloadControls(actions, exportCharts, () => exportData(false), () => exportData(true));
  svgButton.textContent = "Diagram (PNG)";
  svgButton.disabled = true;

  if (breadth) {
    const nav = add(header, "nav", "", "series-navigation");
    nav.setAttribute("aria-label", "Välj diagram");
    for (const [label, selected] of [["Branschbredd", !history], ["Utveckling över tid", history]]) {
      const navUrl = new URL(url);
      if (label === "Branschbredd") navUrl.searchParams.delete("diagram");
      else navUrl.searchParams.set("diagram", "utveckling");
      const anchor = add(nav, "a", label);
      anchor.href = navUrl;
      if (selected) anchor.setAttribute("aria-current", "page");
    }
  }
  const selection = seriesSelection(id => {
    if (id != null && history && !region && !shownRegions.has(id)) {
      shownRegions = new Set(codes);
      update().catch(showError);
    }
    paintSelection();
  });
  function paintSelection() {
    if (!history && !migration) return;
    const ids = selection.selected;
    for (const item of (legend || historyLegend).children) {
      const id = item.dataset.type ?? item.dataset.region;
      item.setAttribute("aria-pressed", String(ids.has(id)));
      item.style.textDecoration = "none";
      item.style.opacity = ids.size && !ids.has(id) ? "0.65" : "1";
      item.style.backgroundColor = ids.has(id) ? profile.paleGreen : "";
    }
    for (const path of plots.querySelectorAll(".mark-line path, .mark-symbol path, .mark-area path")) {
      const id = seriesId(path);
      if (id != null) path.style.filter = ids.size && !ids.has(id) ? "opacity(18%)" : "";
    }
  }
  function seriesId(path) {
    // Vega binder samma datarad till linjen som till dess punkter.
    const row = path.__data__?.datum;
    return history ? row?.Regionkod : row?.Variabel;
  }
  control.addEventListener("change", selection.clear, true);
  const legend = migration && add(root, "div", "", "powerbi-legend");
  if (legend) {
    legend.setAttribute("aria-label", "Typ av inflyttning");
    legend.setAttribute("role", "group");
    for (const [i, type] of allTypes.entries()) {
      const item = button(legend, "", event => selection.choose(type,event), "powerbi-legend-item");
      item.dataset.type = type;
      item.hidden = !types.includes(type);
      selection.legend(item, type);
      const swatch = svgNode(item, "svg", { width: 34, height: 9, "aria-hidden": true });
      svgNode(swatch, "line", { x1: 0, x2: 34, y1: 4.5, y2: 4.5,
        stroke: powerBiColors[i], "stroke-width": legendWidth, "stroke-dasharray": lineDash(i) });
      add(item, "span", type);
    }
  }

  const historyLegend = history && add(root, "div", "", "powerbi-history-legend");
  if (historyLegend) {
    historyLegend.setAttribute("role", "group");
    historyLegend.setAttribute("aria-label", "Geografier i tidsserien");
    for (const { code, name, color, dash } of historySeries) {
      let wasIsolated = false;
      const item = button(historyLegend, "", event => {
        if (event.detail > 1) return;
        wasIsolated = shownRegions.size === 1 && shownRegions.has(code);
        selection.choose(code,event);
      }, "powerbi-legend-item");
      item.dataset.region = code;
      selection.legend(item, code);
      item.addEventListener("dblclick", () => {
        if (region) return;
        selection.clear();
        shownRegions = new Set(wasIsolated ? codes : [code]);
        refreshHistoryLegend();
        update().catch(showError);
      });
      const swatch = svgNode(item, "svg", { class: "powerbi-history-swatch", viewBox: "0 0 40 20", style: "flex-basis:40px;width:40px;height:20px", "aria-hidden": "true" });
      svgNode(swatch, "line", { x1: 0, x2: 40, y1: 10, y2: 10, stroke: color,
        "stroke-width": historyLegendStrokeWidth, "stroke-dasharray": dash.join(",") });
      add(item, "span", name);
    }
    refreshHistoryLegend();
  }

  function refreshHistoryLegend() {
    historyLegend.hidden = Boolean(region) && !reference;
    for (const item of historyLegend.children) {
      const code = item.dataset.region;
      item.hidden = Boolean(region) && code !== region && code !== reference;

      const color = region ? geographyColor(code,reference,profile) : historySeries.find(s => s.code === code).color;
      item.querySelector("line").setAttribute("stroke",color);
      item.setAttribute("aria-pressed", String(selection.selected.has(code)));
    }
  }

  const visual = history ? add(root, "div", "", "visual") : root;
  const plots = add(visual, "div", "", "powerbi-plots");
  if (history || migration) selection.bind(plots, seriesId);
  const status = add(plots, "p", "Laddar diagram …");
  status.setAttribute("role", "status");
  const sidePanel = history && add(visual, "section", "", "panel powerbi-history-table");
  const yearSelect = history && field(sidePanel, "År", years.map(year => [year, year]), years.at(-1), value => {
    pinnedYear = Number(value);
    renderHistoryTable();
  }).input;
  const table = history && add(add(sidePanel, "div", "", "values-scroll"), "table");
  if (history) {
    sidePanel.setAttribute("aria-label", "Branschbredd per geografi");
    const headings = add(add(table, "thead"), "tr");
    for (const label of ["Geografi", "Andel (%)"]) add(headings, "th", label).scope = "col";
  }
  const body = history && add(table, "tbody");
  const emptyHistory = history && add(plots, "p", "Värden saknas för det här urvalet.", "selection-note");
  if (history) emptyHistory.hidden = true;
  const grid = add(root,"div","","data-grid");
  grid.hidden = true;
  grid.tabIndex = 0;
  grid.setAttribute("role","region");
  grid.setAttribute("aria-label", title);
  const footer = add(root, "footer");
  const source = add(footer, "p", "Källa: ", "metadata");
  link(source, config.source, config.sourceUrl);
  for (const item of config.sources ?? []) {
    source.append(", ");
    link(source, item.label, item.url);
  }
  const updated = /^\d{4}-\d{2}-\d{2}$/.test(data.updated ?? "") ? data.updated : null;
  if (!updated && data.fetched) source.append(`. Senaste datahämtningen ${data.fetched}.`);
  if (updated) source.append(`. Senast uppdaterad ${updated}.`);
  add(footer, "p", config.note, "metadata");
  if (config.methodInfo) addMethodInfo(footer, config.methodInfo, id);
  setupEmbed(root, footer);

  function row(year, code, parts) {
    return {
      Ar: year,
      Regionkod: code,
      Region: regions[code],
      Region_kort: shortName(code),
      Typ: code.length === 2 ? "Län" : "Kommun",
      Varde: get(year, code, parts, migration) ?? null,
      ...(migration && {
        Kon: parts[0], Fodelseregion: parts[2], Variabel: parts[1], Ordning: types.indexOf(parts[1]),
        Antal: get(year, code, parts) ?? null
      })
    };
  }

  const generalRows = migration ? [] : years.flatMap(year => codes.map(code => row(year, code, [])));
  const availableYears = years.filter(year => generalRows.some(item => item.Ar === year && Number.isFinite(item.Varde)));
  const shownYears = availableYears.slice(breadth ? -1 : -wastePatterns.length);
  let latestRows = generalRows.filter(item => shownYears.includes(item.Ar));
  const selectedCodes = () => [region, reference].filter(Boolean);
  const migrationRows = () => sexes.flatMap(sex => selectedCodes().map(code => years.flatMap(year =>
    types.map(type => row(year, code, [sex, type, birth])))));
  const historyKeys = () => historySeries.filter(item => region ? selectedCodes().includes(item.code) : shownRegions.has(item.code))
    .map(item => region ? {...item, color:geographyColor(item.code,reference,profile)} : item);
  const selectionKey = () => JSON.stringify([region,reference,baseYear,birth,sexChoice,typeChoice]);
  const historyUnit = () => baseYear == null ? "Andel (%)" : "Index " + baseYear + " = 100";
  const historyRows = () => baseYear == null ? generalRows : generalRows.filter(item => item.Ar >= baseYear).map(item => {
    const base = get(baseYear,item.Regionkod,[]);
    return {...item, original:item.Varde, Varde: base > 0 && Number.isFinite(item.Varde) ? 100*item.Varde/base : null};
  });
  let currentSelection;
  let historySpec;
  let revision = 0;
  async function redraw() {
    const version = ++revision;
    const selection = selectionKey();
    const next = [];
    if (history) {
      const spec = structuredClone(historySpec);
      const periods = years.filter(y => baseYear == null || y >= baseYear);
      configureBreadthTrend(spec, periods, region ? historyKeys() : historySeries);
      if (baseYear != null) {
        spec.encoding.y.axis.title = historyUnit();
        spec.layer[2].encoding.tooltip.find(t => t.field === "Varde").title = historyUnit();
      }
      for (const option of yearSelect.options) option.disabled = !periods.includes(Number(option.value));
      if (!periods.includes(pinnedYear)) pinnedYear = undefined;
      table.querySelector("thead th:last-child").textContent = historyUnit();
      const values = historyRows().map(row => row.Varde).filter(Number.isFinite);
      spec.encoding.y.scale.domain = [Math.min(...values),Math.max(...values)];
      next.push(makeChart(plot(), spec, selectedHistoryRows(), { onHoverYear: year => {
        if (year === hoverYear) return;
        hoverYear = year;
        renderHistoryTable();
      }}));
    } else {
      const rows = migrationRows();
      const maximum = Math.max(...codes.flatMap(code => sexes.flatMap(sex => years.map(year =>
        types.reduce((sum,type) => sum + (get(year,code,[sex,type,birth],true) ?? 0),0)))));
      for (const sex of sexes) for (const code of selectedCodes()) {
        const spec = migrationSpec(sex, types, config.unit, years);
        spec.title.text += ", " + regions[code];
        if (typeChoice) spec.encoding.color.scale.range = [powerBiColors[allTypes.indexOf(typeChoice)]];
        spec.encoding.y.scale.domain = [0,maximum];
        next.push(makeChart(plot(),spec,rows[next.length]));
      }
    }
    const ready = await Promise.all(next);
    if (revision !== version) {
      ready.forEach(chart => chart.dispose());
      return;
    }
    charts.forEach(chart => chart.dispose());
    charts = ready;
    currentSelection = selection;
  }

  const selectedHistoryRows = () => historyRows().filter(item =>
    region ? selectedCodes().includes(item.Regionkod) : shownRegions.has(item.Regionkod));

  function renderHistoryTable() {
    const year = hoverYear ?? pinnedYear ??
      downloadRows.findLast(item => Number.isFinite(item.Varde))?.Ar ?? years.at(-1);
    yearSelect.value = year;
    const values = downloadRows.filter(item => item.Ar === year)
      .sort((a, b) => (b.Varde ?? -Infinity) - (a.Varde ?? -Infinity) || byName(a.Region_kort, b.Region_kort));
    body.replaceChildren();
    for (const { Region_kort, Varde } of values) {
      const row = add(body, "tr");
      add(row, "th", Region_kort).scope = "row";
      add(row, "td", Number.isFinite(Varde) ? breadthFormat.format(Varde) : "–");
    }
    if (!values.length) add(add(body, "tr"), "td", "Inga valda geografier").colSpan = 2;
  }

  async function update() {
    if (history || migration) {
      const selection = selectionKey();
      if (currentSelection !== selection) await redraw();
      else ++revision;
      if (selection !== selectionKey()) return;
    }
    if (!charts.length) return;
    if (history) {
      downloadRows = selectedHistoryRows();
      refreshTable();
      hoverYear = undefined;
      renderHistoryTable();
      const hasValues = downloadRows.some(item => Number.isFinite(item.Varde));
      plots.querySelector(".powerbi-scroll").hidden = !hasValues;
      emptyHistory.hidden = hasValues;
      svgButton.disabled = !hasValues;
      if (hasValues) await charts[0].show(downloadRows);
      paintSelection();
    } else if (migration) {
      const rows = migrationRows();
      downloadRows = rows.flat();
      refreshTable();
      await Promise.all(charts.map((chart, i) => chart.show(rows[i])));
      paintSelection();
    } else {
      downloadRows = latestRows.filter(item => !region || selectedCodes().includes(item.Regionkod))
        .map(item => ({...item, barColor: region ? geographyColor(item.Regionkod,reference,profile)
          : item.Regionkod === "25" ? profile.green : profile.orange}));
      refreshTable();
      await charts[0].show(downloadRows);
    }
  }

  function showError(error) {
    status.hidden = false;
    status.textContent = "Diagrammet kunde inte visas. Ladda om sidan för att försöka igen.";
    console.error(error);
  }

  function records(all) {
    const rows = !all ? downloadRows : migration
      ? codes.flatMap(code=>allSexes.flatMap(sex=>births.flatMap(group=>years.flatMap(year=>allTypes.map(type=>row(year,code,[sex,type,group]))))))
      : generalRows;
    const labels = ["År","Regionkod","Region"];
    if (migration) labels.push("Kön","Födelseregion","Typ av inflyttning","Antal inflyttningar");
    const indexed = !all && baseYear != null;
    labels.push(config.unit);
    if (indexed) labels.push(historyUnit());
    return [labels,...rows.map(item=>[item.Ar,item.Regionkod,item.Region,
      ...(migration ? [item.Kon,item.Fodelseregion,item.Variabel,item.Antal] : []),...(indexed ? [item.original,item.Varde] : [item.Varde])])];
  }

  function exportData(all) {
    downloadCsv(records(all),id,filename(all ? config.title : title,all ? "alla data" : "valda data","csv"));
  }

  function refreshTable() {
    if (grid.hidden) return;
    grid.replaceChildren();
    const result = add(grid,"table");
    add(result,"caption",title).setAttribute("aria-live","polite");
    const [labels,...entries] = records(false);
    const head = add(add(result,"thead"),"tr");
    labels.forEach((label,i)=>{ if (i!==1) add(head,"th",label).scope="col"; });
    const body = add(result,"tbody");
    for (const entry of entries) {
      const tr = add(body,"tr");
      entry.forEach((value,i)=>{
        if (i===1) return;
        const numeric = i>2 && typeof value==="number";
        const cell = add(tr,i===0?"th":"td",numeric?formatValue(value):String(value ?? "Uppgift saknas"),numeric?"amount":"");
        if (!i) cell.scope="row";
      });
    }
  }

  async function exportCharts() {
    try {
      const documents = await Promise.all(charts.map(chart => chart.svg()));
      const keys = migration ? types.map(name=>({name,color:powerBiColors[allTypes.indexOf(name)],dash:lineDash(allTypes.indexOf(name))}))
        : history && (!region || reference) ? historyKeys() : [];
      const canvas = document.createElement("canvas");
      const sub = migration || history ? selectedCodes().map(code => regions[code]).join(" och ") || (keys.length===codes.length?"Alla geografier":"Valda geografier") : subtitle?.textContent ?? "";
      await chartPng(canvas,documents,title,migration ? sub+", Födelseregion: "+birth : sub,`Källa: ${config.source.split(",")[0]}${data.updated ? ". Senast uppdaterad "+data.updated : ""}`,keys,profile);
      const png = await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
      if (!png) throw new Error("PNG saknas");
      download(png,"image/png",filename(title,"diagram","png"));
    } catch (error) {
      status.hidden = false;
      status.textContent = "Bilden kunde inte sparas.";
      console.error(error);
    }
  }

  const plot = () => add(plots, "div", "", "powerbi-scroll");
  if (breadth) {
    const spec = await load(new URL(history ? "utveckling.vl.json" : "branschbredd.vl.json", document.baseURI));
    // Sidrubriken och datauppdateringen sköts av samma HTML-komponent som för övriga indikatorer.
    delete spec.title;
    spec.height = history ? 405 : 445;
    if (!history) {
      yearRange(root, availableYears, shownYears[0], year => {
        latestRows = generalRows.filter(item => item.Ar === year);
        subtitle.textContent = "År " + year;
        update();
      });
      subtitle.textContent = "År " + shownYears[0];
      const bars = spec.layer[0];
      bars.encoding.color = {field:"barColor",type:"nominal",scale:null,legend:null};
      bars.params = [barSelection(["Region_kort"], "stapel")];
      bars.encoding.opacity = selectedOpacity("stapel");
      bars.mark.cursor = "pointer";
      Object.assign(bars.encoding.x.axis, {
        labelAngle: -45, labelAlign: "center", labelBaseline: "middle",
        labelOffset: 0, labelPadding: 34, labelLimit: 120
      });
      formatBreadthTooltip(bars.encoding.tooltip);
      const names = [...latestRows].sort((a, b) => (b.Varde ?? -Infinity) - (a.Varde ?? -Infinity) ||
        byName(a.Region_kort, b.Region_kort)).map(item => item.Region_kort);
      for (const layer of spec.layer) layer.encoding.x.sort = {field:"Varde",op:"max",order:"descending"};
      spec.layer[1].mark.fontSize = 14;
      spec.layer[1].encoding.opacity = selectedOpacity("stapel");
    } else {
      historySpec = spec;
    }
    if (!history) {
      downloadRows = latestRows;
      charts = [await makeChart(plot(), spec, downloadRows, { minimumWidth: 680 })];
    }
  } else if (!migration) {
    downloadRows = latestRows;
    const patterns = shownYears.map((year, index) => ({ ...wastePatterns[index], id: `rus-avfall-${year}` }));
    const spec = wasteSpec(latestRows, shownYears, config.unit, patterns);
    spec.encoding.y.scale.domain = [0,Math.max(1,...latestRows.map(item=>item.Varde).filter(Number.isFinite))];
    charts = [await makeChart(plot(), spec, latestRows, { minimumWidth: 780, patterns })];
  }

  await update();
  if (!history) svgButton.disabled = false;
  status.hidden = true;
}

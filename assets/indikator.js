import { legendWidth } from "./linjer.js?v=rus49";
import { seriesSelection } from "./markering.js?v=3";
import { comparisonMenu, geographyColor } from "./jamforelse.js?v=1";
import { lineDash } from "./linjer.js?v=rus49";
import { downloadControls, drawMapPng } from "./export.js?v=rus49";
import { filterPanel, filename, chartPng, allRecords, outlineMap, mobileInspection } from "./standard.js?v=rus49";
import { annualChartPng, datasetValueAxis, download, formatValue, groupedBarChart, groupedColumnChart, lineChart, profile, svgNode } from "./diagram.js?v=rus49";
import { municipalityMap } from "./kommunkarta.js?v=rus49";

import { asShares, distribution } from "./sysselsatta.js?v=50";
import { yearRange } from "./standard.js?v=rus49";
const compareDimension = "__compare";
const colors = [profile.green, profile.orange, profile.ink, profile.lightGreen];

const ordered = (a, b) => a.localeCompare(b, "sv");

function add(parent, tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  parent.append(node);
  return node;
}

function field(parent, label, options, selected, onChange) {
  const wrapper = add(parent, "label", "", "field");
  add(wrapper, "span", label);
  const input = add(wrapper, "select");
  input.setAttribute("aria-label", label);
  setOptions(input, options);
  input.value = selected;
  input.addEventListener("change", () => onChange(input.value));
  return { wrapper, input };
}

function setOptions(input, items) {
  input.replaceChildren(...items.map(([value, name]) => new Option(name, value)));
}

function button(parent, label, onClick, className = "button") {
  const node = add(parent, "button", label, className);
  node.type = "button";
  node.addEventListener("click", onClick);
  return node;
}

function link(parent, text, url) {
  const node = add(parent, "a", text);
  node.href = url;
  node.target = "_blank";
  node.rel = "noopener";
}

async function load(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status} för ${url}`);
  return response.json();
}

function readData(config, data) {
  if (![1, 2].includes(data.version) || data.dataset !== config.dataset) {
    throw new Error("Webbdatan matchar inte indikatorn.");
  }

  const packed = data.version === 2;
  const years = packed
    ? data.periods ?? data.years
    : [...new Set(data.rows.map(row => row[0]))].sort((a, b) => a - b);

  const dimensions = config.dimensions.map((dim, i) => {
    const categories = packed
      ? [...new Set(data.series.map(row => data.dimensions[dim.field][row[i + 1]]))]
      : [...new Set(data.rows.map(row => row[i + 2]))];
    const parts = categories.filter(value => value !== dim.total);
    parts.sort((a, b) => {
      const priorities = dim.order ?? [];
      const pa = priorities.includes(a) ? priorities.indexOf(a) : priorities.length;
      const pb = priorities.includes(b) ? priorities.indexOf(b) : priorities.length;
      return pa - pb || ordered(a, b);
    });
    return { ...dim, parts };
  });

  // Beräkna skalan före filtrering. Blanda aldrig antal och andelar.
  const metric = dimensions.findIndex(dim => dim.field === "Matt" || dim.units);
  const ranges = new Map();
  function observe(key, value, margin = 0) {
    if (!Number.isFinite(value)) return;
    const range = ranges.get(key) ?? [Infinity, -Infinity];
    range[0] = Math.min(range[0], value - (margin ?? 0));
    range[1] = Math.max(range[1], value + (margin ?? 0));
    ranges.set(key, range);
  }
  if (!config.ranking && !config.valueLabels && !config.powerBiView) {
    if (packed) {
      for (const row of data.series) {
        const key = metric < 0 ? null : data.dimensions[dimensions[metric].field][row[metric+1]];
        const margins = config.uncertainty ? row[dimensions.length+2] : null;
        row[dimensions.length+1].forEach((value,i) => {
          if (config.firstYear && years[i] < config.firstYear) return;
          if (config.maxYears && i < years.length - config.maxYears) return;
          observe(key, value, margins?.[i]);
        });
      }
    } else {
      for (const row of data.rows) observe(metric < 0 ? null : row[metric+2], row.at(-1));
    }
  }
  const axes = new Map(Array.from(ranges, ([key, range]) => [key,
    datasetValueAxis(range, config.lineAxisIntervals ?? 6, config.zeroBaseline || config.chartType === "groupedColumns")]));
  const fixedAxis = parts => axes.get(metric < 0 ? null : parts[metric]);

  if (packed) {
    const positions = new Map(years.map((year, i) => [year, i]));
    const values = new Map(data.series.map(([code, ...series]) => {
      const parts = config.dimensions.map((dim, i) => data.dimensions[dim.field][series[i]]);
      return [JSON.stringify([code, ...parts]), series.slice(dimensions.length)];
    }));
    const get = (year, code, parts, extra = false) =>
      values.get(JSON.stringify([code, ...parts]))?.[Number(extra)]?.[positions.get(year)];
    const available = new Map();
    const regionYears = new Map();
    {
      for (const [key, [observations]] of values) {
        if (!observations.some(Number.isFinite)) continue;
        const [code, ...parts] = JSON.parse(key);
        if (!regionYears.has(code)) regionYears.set(code,new Set());
        observations.forEach((value,i) => {
          if (Number.isFinite(value)) regionYears.get(code).add(years[i]);
        });
        for (const [index, value] of parts.entries()) {
          const prefix = JSON.stringify([code, ...parts.slice(0, index)]);
          if (!available.has(prefix)) available.set(prefix, new Set());
          available.get(prefix).add(value);
        }
      }
    }
    return { years, dimensions, get, available, regionYears, fixedAxis, quarter: Boolean(data.periods) };
  }

  // Äldre datapaket kan ligga kvar i webbläsarens cache efter en publicering.
  const values = new Map(data.rows.map(row => [JSON.stringify(row.slice(0, -1)), row.at(-1)]));
  const get = (year, code, parts) => values.get(JSON.stringify([year, code, ...parts]));
  return { years, dimensions, get, fixedAxis };
}

function categoryTitle(dim, name) {
  if (name === dim.total) return dim.totalLabel;
  return dim.labels?.[name] ?? name;
}

function unitFor(config, values) {
  return config.dimensions.map((dim, i) => dim.units?.[values[i]]).find(Boolean) ?? config.unit;
}

function selectedParts(dimensions, values) {
  const pos = values.indexOf(compareDimension);
  if (pos < 0) return [values];
  const dim = dimensions[pos];
  const categories = dim.compareIncludesTotal ? [dim.total, ...dim.parts] : dim.parts;
  return categories.map(part => values.map((value,i) => i === pos ? part : value));
}

function indexAxis(data, config, values, years, baseYear, regions) {
  const gender = data.dimensions.findIndex(dim => dim.field === "Kon");
  const parts = selectedParts(data.dimensions, values).flatMap(part => {
    if (gender < 0 || values[gender] === compareDimension) return [part];
    const dim = data.dimensions[gender];
    return [...new Set([...dim.parts, dim.total])].filter(Boolean)
      .map(sex => part.map((v,i) => i === gender ? sex : v));
  });
  const indices = [];
  for (const code of Object.keys(regions)) for (const part of parts) {
    const base = data.get(baseYear, code, part);
    if (!(base > 0)) continue;
    for (const year of years) {
      const value = data.get(year, code, part);
      if (year >= baseYear && Number.isFinite(value)) indices.push(100 * value / base);
    }
  }
  return datasetValueAxis(indices, 6, config.chartType === "groupedColumns");
}

function makeSeries(data, config, controls, regions) {
  const { values, region, comparison, comparisonRegion } = controls;
  const { dimensions, get } = data;
  const availableYears = config.firstYear ? data.years.filter(year => year >= config.firstYear) : data.years;
  // Välj samma årgångar innan geografi och kön filtreras.
  const years = config.maxYears ? availableYears.slice(-config.maxYears) : availableYears;
  const compared = values.indexOf(compareDimension);
  const compareGeographies = Boolean(comparisonRegion);
  const regionStyle = config.seriesStyle === "region" || (compareGeographies && dimensions[compared]?.field === "Kon");
  const referenceRegion = comparisonRegion || null;
  const codes = referenceRegion ? [region, referenceRegion] : [region];
  const parts = selectedParts(dimensions, values);
  const gender = dimensions.findIndex(dim => dim.field === "Kon");
  const sex = regionStyle && (compared < 0 || compared === gender) ? dimensions[gender] : null;
  const levels = sex?.compareIncludesTotal ? [sex.total, ...sex.parts] : sex?.parts;
  // Behåll samma mönster även när bara ett kön visas.
  const slots = levels ?? parts;
  const series = codes.flatMap((code, geography) => parts.map((part, i) => {
    const id = JSON.stringify([code, ...part]);
    const raw = new Map(years.map(year => [year, get(year, code, part)]));
    const category = compared < 0 ? null : categoryTitle(dimensions[compared], part[compared]);
    return {
      id,
      name: category && (regionStyle || compareGeographies)
        ? `${regions[code]}, ${category}` : category ?? regions[code],
      region: code,
      regionName: regions[code],
      category,
      part,
      raw,
      values: raw,
      margins: config.uncertainty ? new Map(years.map(year => [year, get(year, code, part, true)])) : undefined,
      color: compared < 0 || regionStyle || compareGeographies
        ? geographyColor(code, referenceRegion, profile) : colors[i % colors.length],
      dash: lineDash(geography * slots.length + (levels ? Math.max(0, levels.indexOf(part[gender])) : i))
    };
  }));
  if (config.chartType === "groupedColumns") {
    // Sortera geografierna tillsammans och behåll könens ordning inom varje geografi.
    const totals = new Map(codes.map(code => [code, 0]));
    for (const line of series) {
      const total = [...line.raw.values()].reduce((sum, value) => sum + (value ?? 0), 0);
      totals.set(line.region, totals.get(line.region) + total);
    }
    series.sort((a, b) => totals.get(b.region) - totals.get(a.region));
  }
  const present = years.filter(year => series.some(line => Number.isFinite(line.raw.get(year))));
  const baseYear = comparison === "index" && compareGeographies
    ? present.find(year => series.every(line => line.raw.get(year) > 0))
    : undefined;
  if (baseYear !== undefined) {
    for (const line of series) {
      const base = line.raw.get(baseYear);
      line.values = new Map(present.map(year => {
        const value = line.raw.get(year);
        return [year, Number.isFinite(value) ? 100 * value / base : null];
      }));
    }
  }
  const usingIndex = baseYear !== undefined;
  const hasMissingBase = comparison === "index" && compareGeographies && !usingIndex;
  const unit = unitFor(config, values);
  const keepMissingPeriods = config.keepMissingPeriods || config.maxYears;
  const periods = config.valueLabels || (present.length && keepMissingPeriods) ? years : present;
  return {
    years: usingIndex ? periods.filter(year => year >= baseYear) : config.periodType === "schoolYear"
      ? periods.filter(year => year <= present.at(-1)) : periods,
    valueLabels: config.valueLabels,
    series,
    unit: usingIndex ? `Index ${baseYear} = 100` : unit,
    hideUnit: config.hideUnit && !usingIndex,
    integerTicks: usingIndex ? config.rounding?.indexStep === 1 : Boolean(config.rounding) || unit === "Antal personer",
    quarter: data.quarter,
    schoolYear: config.periodType === "schoolYear",
    seriesBreaks: config.seriesBreaks,
    lineAxisIntervals: config.lineAxisIntervals,
    fixedAxis: config.dynamicAxis || (config.populationTotal && values.includes("Antal")) ? undefined : usingIndex ? indexAxis(data, config, values, years, baseYear, regions) : data.fixedAxis(values),
    ranking: config.ranking,
    baseYear, hasMissingBase, referenceRegion
  };
}

function roundValue(value, step) {
  return step !== undefined && Number.isFinite(value) ? Math.round(value / step) * step : value;
}

function addMethodInfo(header, info, id) {
  const note = add(header, "p", `${info.label} `, "method-note");
  const help = add(note, "span", "", "method-help");
  let pinned = false;
  const toggle = button(help, "?", () => {
    pinned = !pinned;
    show(pinned);
  }, "method-button");
  const tip = add(help, "span", info.text, "method-tooltip");
  tip.id = `method-${id}`;
  tip.setAttribute("role", "tooltip");
  toggle.setAttribute("aria-label", `Om ${info.label.toLowerCase()}`);
  toggle.setAttribute("aria-describedby", tip.id);
  toggle.setAttribute("aria-expanded", "false");
  tip.hidden = true;

  function show(visible) {
    tip.hidden = !visible;
    toggle.setAttribute("aria-expanded", String(visible));
  }
  help.addEventListener("pointerenter", event => { if (event.pointerType === "mouse") show(true); });
  help.addEventListener("pointerleave", () => { if (!pinned && document.activeElement !== toggle) show(false); });
  toggle.addEventListener("focus", () => show(true));
  toggle.addEventListener("blur", () => { pinned = false; show(false); });
  toggle.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      pinned = false;
      show(false);
    }
  });
  document.addEventListener("pointerdown", event => {
    if (!help.contains(event.target)) {
      pinned = false;
      show(false);
    }
  });
}

function setupEmbed(root, footer) {
  if (window.parent === window) return;
  let lastHeight = 0;
  new ResizeObserver(() => {
    const height = Math.ceil(root.getBoundingClientRect().height);
    if (lastHeight !== height) {
      lastHeight = height;
      window.parent.postMessage({ type: "rus:height", height }, "*");
    }
  }).observe(root);
}

function downloadCsv(records, id, filename = `RUS-${id}.csv`) {
  const csv = records.map(record => record.map(value => {
    const str = typeof value === "number" ? String(value).replace(".", ",") : String(value ?? "");
    return `"${str.replaceAll('"', '""')}"`;
  }).join(";")).join("\r\n");
  download("\uFEFF" + csv, "text/csv;charset=utf-8", filename);
}

function parsePage(root, config, data, geometry, id, section = false) {
  const { regions } = data;
  const { rounding } = config;
  if (config.populationTotal) addPopulationTotal(config, data);
  const observations = readData(config, data);
  const { dimensions, get } = observations;
  const groupIndex = dimensions.findIndex(dim => dim.field === config.groupedBars);
  const isGrouped = groupIndex >= 0;
  const isColumnChart = config.chartType === "groupedColumns";
  const genderIndex = isGrouped ? dimensions.findIndex(dim => dim.field === "Kon") : -1;
  const groupDimension = dimensions[groupIndex];
  const legend = isGrouped ? dimensions[genderIndex].parts : [];
  const municipalityCodes = Object.keys(geometry?.features ?? {}).sort((a, b) => ordered(regions[a], regions[b]));
  const geoOptions = Object.keys(regions).filter(code => !observations.regionYears || observations.regionYears.has(code)).sort((a, b) =>
    (b === config.region) - (a === config.region) || (b === "00") - (a === "00") || ordered(regions[a], regions[b])
  ).map(code => [code, regions[code]]);

  const defaultRegion = geoOptions.some(([code]) => code === config.region) ? config.region : geoOptions[0][0];
  const defaultView = geometry && config.defaultView === "map" ? "map" : "trend";
  const defaultValues = dimensions.map(dim => dim.default ?? dim.total ?? dim.parts[0]);
  const defaultComparison = config.comparison === "index" ? "index" : "level";
  const defaultReference = config.defaultComparisonRegion ??
    (config.comparison && config.comparison !== "none" && defaultRegion !== "00" &&
      (!defaultValues.includes(compareDimension) || config.seriesStyle === "region") ? "00" : "");
  const schoolYear = config.periodType === "schoolYear";
  const formatPeriod = year => config.fiveYearPeriods ? `${year - 4}–${year}`
    : schoolYear ? `${year - 1}/${year}` : String(year);
  const periodLabel = config.fiveYearPeriods ? "Femårsperiod"
    : observations.quarter ? "Kvartal" : schoolYear ? "Avgångsläsår" : "År";
  const state = {
    region: defaultRegion,
    comparison: defaultComparison,
    comparisonRegion: defaultReference,
    values: [...defaultValues],
    pinnedYear: null,
    view: defaultView
  };
  let trend;
  let activeYear;
  let mapRange;
  let groups;

  root.replaceChildren();
  if (isGrouped) root.classList.add("grouped-bars");
  const header = add(root, "header");
  const heading = add(header, section ? "h2" : "h1", config.title);
  if (section) {
    heading.id = id;
    root.setAttribute("aria-labelledby", id);
  }
  if (config.description) add(header, "p", config.description);
  if (config.methodInfo) addMethodInfo(header, config.methodInfo, id);
  if (config.relatedViews) {
    const navigation = add(header, "nav", "", config.seriesSwitch
      ? "series-navigation series-navigation--switch" : "series-navigation");
    if (config.seriesSwitch) header.classList.add("series-header");
    navigation.setAttribute("aria-label", "Välj statistikserie");
    for (const view of config.relatedViews) {
      const anchor = add(navigation, "a", view.label);
      anchor.href = view.href;
      if (view.active) anchor.setAttribute("aria-current", "page");
    }
  }

  const culture = root.hasAttribute("data-culture");
  const controlPanel = add(root, "div", "", "controls");
  const geography = field(controlPanel, "Geografi", geoOptions, state.region, changeRegion);
  const geographyComparison = field(controlPanel, "Jämför med", [], "", code => {
    if (code && !state.comparisonRegion) state.comparison = defaultComparison;
    state.comparisonRegion = code;
    filterChanged(isGrouped);
  });
  const dimensionOptions = dim => {
    const options = dim.parts.map(part => [part, categoryTitle(dim, part)]);
    if (dim.compare && state.view !== "map") options.unshift([compareDimension, dim.compare]);
    if (dim.total) options.unshift([dim.total, dim.totalLabel]);
    return options;
  };
  const dimensionFields = dimensions.map((dim, i) => {
    if (isGrouped && [groupIndex, genderIndex].includes(i)) return null;
    return field(controlPanel, dim.label, dimensionOptions(dim), state.values[i], value => {
      if (value === compareDimension) {
        state.view = "trend";
        state.values = state.values.map((current, position) =>
          current === compareDimension ? dimensions[position].total ?? dimensions[position].parts[0] : current);
      }
      state.values[i] = value;
      filterChanged(isGrouped);
    });
  });
  const comparisonField = field(controlPanel, "Visning",
    [["level", "Nivå"], ["index", "Utveckling (index)"]], state.comparison, value => {
      state.comparison = value;
      filterChanged();
    });

  const toolbar = add(root, "div", "", "toolbar");
  const views = add(toolbar, "div", "", "view-switch");
  let scatter = false;
  let distributionData;
  const branchView = config.groupedBars === "Bransch";
  const barsButton = branchView && button(views,"Staplar",() => { scatter=false; render(); },"toggle");
  const scatterButton = branchView && button(views,"Fyrfältare",() => { scatter=true; render(); },"toggle");
  const trendButton = geometry && button(views, "Tidsserie", () => changeView("trend"), "toggle");
  const mapButton = geometry && button(views, config.mapLabel ?? "Karta", () => changeView("map"), "toggle");
  if (!config.hideReset) {
    button(toolbar, "Återställ urval", () => {
      scatter = false;
      state.region = defaultRegion;
      state.comparison = defaultComparison;
      state.comparisonRegion = defaultReference;
      state.values = [...defaultValues];
      state.view = defaultView;
      filterChanged();
    });
  }

  const refreshFilters = filterPanel(controlPanel, views, id, button);
  const reset = toolbar.querySelector(".button");
  if (reset) controlPanel.append(reset);
  toolbar.after(controlPanel);

  const selectionNote = add(root, "p", "", "selection-note");
  const visual = add(root, "div", "", "visual");
  const plotCard = add(visual, "section", "", "plot-card");
  const plotHeader = add(plotCard, "div", "", "plot-header");
  const plotTitle = add(plotHeader, section ? "h3" : "h2");
  plotTitle.tabIndex = -1;
  const svg = svgNode(plotCard, "svg", {
    class: "chart", role: "img", "aria-label": isGrouped ? "Jämförelse mellan kvinnor och män"
      : isColumnChart ? "Grupperat stapeldiagram per år" : "Statistik som tidsserie"
  });
  const branchInfo = branchView && add(plotCard, "div", "", "branch-info");
  if (branchInfo) {
    branchInfo.hidden = true;
    branchInfo.setAttribute("role", "status");
    branchInfo.style.cssText = "padding:6px 10px;overflow-wrap:anywhere;line-height:1.35;font-size:15px;min-height:8em";
    svg.before(branchInfo);
  }
  const empty = add(plotCard, "p", "Värden saknas för det här urvalet.", "selection-note");
  const mapSvg = geometry && svgNode(plotCard, "svg", {
    class: "map", role: "group", "aria-label": "Kommuner i Norrbottens län"
  });
  const updateMap = geometry && municipalityMap(mapSvg, geometry, showMunicipalityTrend, formatObservation);
  if (geometry && !culture) outlineMap(mapSvg);
  const sidePanel = add(visual, "section", "", "panel");
  const yearField = field(isGrouped ? controlPanel : sidePanel, periodLabel, [], "", value => {
    state.pinnedYear = observations.quarter ? value : Number(value);
    if (isGrouped) render();
    else displayYear(state.pinnedYear);
  });
  const setYear = isGrouped && yearRange(plotCard, observations.years, observations.years.at(-1), year => {
    state.pinnedYear = year;
    render();
  });
  const mapScale = add(sidePanel, "div", "", "map-scale");
  mapScale.toggleAttribute("data-reversed", Boolean(config.ranking));
  const minimum = add(mapScale, "span", "0");
  const maximum = add(mapScale, "span");
  if (config.mapColors) {
    mapScale.classList.add("categorical");
    mapScale.replaceChildren();
    [...config.mapColors, profile.lightGray].forEach((color, i) => {
      const item = add(mapScale, "span", config.valueLabels[i] ?? "Saknas");
      item.style.setProperty("--swatch", color);
    });
  }
  const mapYearControl = config.mapYearSlider && geometry ? add(sidePanel, "label", "", "map-year-control") : null;
  let mapYearOptions = [];
  const mapYearLabel = mapYearControl && add(mapYearControl, "span", "År", "map-year-label");
  const mapYearSlider = mapYearControl && add(mapYearControl, "input");
  if (mapYearSlider) {
    mapYearSlider.type = "range";
    mapYearSlider.min = "0";
    mapYearSlider.step = "1";
    mapYearSlider.setAttribute("aria-label", periodLabel);
    mapYearSlider.addEventListener("input", () => {
      const year = mapYearOptions[Number(mapYearSlider.value)];
      if (year === undefined) return;
      state.pinnedYear = year;
      displayYear(year);
    });
  }
  const scroll = add(sidePanel, "div", "", "values-scroll");
  const table = add(scroll, "table");
  const caption = add(table, "caption");
  if (isGrouped) {
    const headings = add(add(table, "thead"), "tr");
    for (const label of [groupDimension.label, ...legend]) add(headings, "th", label).scope = "col";
  }
  const rows = add(table, "tbody");
  const trendChart = isColumnChart ? groupedColumnChart : lineChart;
  const chart = isGrouped ? groupedBarChart(svg) : trendChart(svg, (year, pin) => {
    if (pin) state.pinnedYear = year;
    displayYear(year);
  }, () => displayYear(state.pinnedYear ?? trend.years.at(-1)));

  const selection = seriesSelection(id => {
    if (id != null) state.pinnedYear = activeYear;
    chart.render({ ...trend, year: activeYear, selected: selection.selected });
    displayYear(activeYear, true);
  });
  if (!isColumnChart && !isGrouped) selection.bind(svg, path => path.dataset.line);

  const footer = add(root, "footer");
  const actions = add(toolbar, "div", "", "plot-actions");
  const toggle = button(actions, "Visa som tabell", () => {
    visual.classList.toggle("table-mode");
    render();
  }, "table-toggle");
  const svgButton = downloadControls(actions, exportChart, exportData, () => {
    const full = config.full ?? {config, data};
    downloadCsv(allRecords(full.config,full.data,periodLabel,formatPeriod,categoryTitle,unitFor), id,
      filename(full.config.title,"alla data","csv"));
  });
  const exportStatus = add(root, "div", "", "export-status");
  exportStatus.setAttribute("role", "status");
  const grid = add(plotCard, "div", "", "data-grid");
  const yearChoice = add(plotCard, "label", "Kartår", "table-year");
  const yearSelect = add(yearChoice, "select");
  {
    grid.before(yearChoice);
    grid.tabIndex = 0;
    grid.setAttribute("role", "region");
    grid.setAttribute("aria-label", "Statistik för urvalet");
    plotTitle.setAttribute("aria-live", "polite");
    yearSelect.addEventListener("change", () => {
      state.pinnedYear = mapYearOptions[yearSelect.selectedIndex];
      render();
    });
  }

  function updateTable(isMap, years) {
    const open = visual.classList.contains("table-mode");
    grid.hidden = !open;
    svgButton.hidden = open;
    yearChoice.hidden = !open || !isMap || years.length < 2;
    toggle.textContent = !open ? "Visa som tabell" : isMap ? "Visa karta" : "Visa diagram";
    if (isMap) selectionNote.hidden = open;
    if (!isMap) svg.setAttribute("aria-label", (plotTitle.dataset.description || plotTitle.textContent) + ", " +
      (scatter ? "Fyrfältare" : isGrouped ? (state.comparisonRegion ? "Procent" : config.unit) : trend.unit) + ", " + (years.length ? formatPeriod(years[0]) + "–" + formatPeriod(years.at(-1)) : "Uppgift saknas") + ". Alla värden finns via Visa som tabell.");
    if (!open) return;
    if (isMap) {
      setOptions(yearSelect, years.map(y => [y, formatPeriod(y)]));
      yearSelect.value = activeYear;
    }
    const [headers, ...records] = selectedRecords();
    const metric = scatter ? 4 : 3 + dimensions.length;
    const columns = headers.map((_,i)=>i).filter(i => {
      if (i === 1 || (i === 0 && (isMap || isGrouped))) return false;
      if (i >= 2 && i < metric && !(i === 2 && isMap)) return new Set(records.map(row=>row[i])).size > 1;
      return true;
    });
    grid.replaceChildren();
    const result = add(grid, "table");
    add(result, "caption", config.title + ", " + plotTitle.textContent +
      (isGrouped ? "" : isMap ? ", " + formatPeriod(activeYear) : years.length ? ", " + formatPeriod(years[0]) + "–" + formatPeriod(years.at(-1)) : ", Uppgift saknas")).setAttribute("aria-live", "polite");
    const head = add(add(result, "thead"), "tr");
    for (const i of columns) add(head, "th", headers[i]).scope = "col";
    const body = add(result, "tbody");
    for (const record of records) {
      const row = add(body, "tr");
      for (const i of columns) {
        const first = i === columns[0];
        const cell = add(row, first ? "th" : "td");
        if (first) cell.scope = "row";
        if (isMap && first) {
          button(cell, record[i], () => {
            visual.classList.remove("table-mode");
            showMunicipalityTrend(record[1]);
          }, "municipality");
        } else if (i >= metric) {
          cell.className = "amount";
          cell.textContent = Number.isFinite(record[i]) ? formatValue(record[i]) : record[i] ?? "Uppgift saknas";
        } else cell.textContent = record[i];
      }
    }
  }

  const updated = /^\d{4}-\d{2}-\d{2}$/.test(data.updated ?? "") ? data.updated : null;
  const meta = add(footer, "p", "", "metadata");
  meta.append("Källa: ");
  link(meta, config.source, config.sourceUrl);
  for (const source of config.sources ?? []) {
    meta.append(", ");
    link(meta, source.label, source.url);
  }
  if (updated) meta.append(`. Senast uppdaterad ${updated}.`);
  const snapshotInfo = data.snapshots && add(meta, "span");
  if (!updated && data.fetched) meta.append(`. Senaste datahämtningen ${data.fetched}.`);
  if (config.seriesBreaks?.length) meta.append(" Tidsseriebrott " + new Intl.ListFormat("sv").format(config.seriesBreaks.map(formatPeriod)) + ".");
  const method = add(footer, "p", config.note ?? "", "metadata");
  if (config.methodUrl) {
    method.append(" ");
    link(method, "Metod och kvalitet", config.methodUrl);
  }

  if (!section) setupEmbed(root, footer);

  function changeRegion(code) {
    state.region = code;
    if (state.comparisonRegion === code) state.comparisonRegion = "";
    if (config.defaultComparisonRegion && state.view === "map") return changeView("trend");
    filterChanged(isGrouped || state.view === "map");
  }

  function showMunicipalityTrend(code) {
    state.region = code;
    if (state.comparisonRegion === code) state.comparisonRegion = "";
    selection.clear();
    changeView("trend");
    plotTitle.focus({ preventScroll: true });
    plotTitle.scrollIntoView({ block: "nearest" });
  }

  function changeView(view) {
    selection.clear();
    const enteringMap = view === "map" && state.view !== "map";
    if (view === "map") state.values = coordinatesForMap();
    state.view = view;
    state.pinnedYear = config.mapYearSlider && enteringMap ? null : activeYear;
    render();
  }

  function filterChanged(keepYear = false) {
    selection.clear();
    if (!keepYear) state.pinnedYear = null;
    render();
  }

  function coordinatesForMap() {
    return state.values.map((value, i) =>
      value === compareDimension ? dimensions[i].total ?? dimensions[i].parts[0] : value);
  }

  function groupedYears() {
    return observations.years.filter(y => !observations.regionYears || observations.regionYears.get(state.region)?.has(y));
  }

  function renderGroupedBars() {
    const years = groupedYears();
    activeYear = years.includes(state.pinnedYear) ? state.pinnedYear : years.at(-1);
    setOptions(yearField.input, years.map(year => [year, formatPeriod(year)]));
    yearField.input.value = activeYear;
    yearField.wrapper.hidden = true;
    setYear(activeYear);
    if (branchView) {
      branchInfo.hidden = !scatter || visual.classList.contains("table-mode");
      branchInfo.replaceChildren();
      svg.onpointermove = svg.onclick = svg.onpointerleave = svg.onkeydown = null;
      barsButton.setAttribute("aria-pressed", !scatter);
      scatterButton.setAttribute("aria-pressed", scatter);
      for (const f of [geography, geographyComparison, dimensionFields[1]]) f.wrapper.hidden = scatter;
      if (scatter) {
        distributionData = distribution(get, dimensions, activeYear, "25");
        const {points, reference} = distributionData;
        plotTitle.textContent = "Norrbottens län, " + activeYear;
        selectionNote.hidden = false;
        selectionNote.textContent = reference ? "Streckade linjer visar länets andelar inklusive okänd bransch. Kvinnor " +
          formatValue(reference.x) + " %, eftergymnasial utbildning " + formatValue(reference.y) +
          " %. Cirklarnas yta visar antalet sysselsatta." : "Underlag saknas.";
        svg.toggleAttribute("hidden", !reference);
        svgButton.disabled = !reference;
        empty.hidden = Boolean(reference);
        if (reference) chart.render({ ...distributionData, info:branchInfo });
        caption.textContent = "Andelar i procent";
        table.tHead.rows[0].replaceChildren();
        for (const name of ["Bransch","Kvinnor","Eftergymn."]) add(table.tHead.rows[0],"th",name);
        rows.replaceChildren();
        for (const p of points) {
          const tr = add(rows,"tr");
          add(tr,"th",p.code + " " + p.name);
          for (const n of [p.x,p.y]) add(tr,"td",formatValue(n));
        }
        return;
      }
      table.tHead.rows[0].replaceChildren();
      for (const name of [groupDimension.label,...legend]) add(table.tHead.rows[0],"th",name);
    }
    const categories = dimensions.flatMap((dim, index) => [groupIndex, genderIndex].includes(index)
      ? [] : [categoryTitle(dim, state.values[index])]);
    const templates = groupDimension.parts.map(group => ({
      name: categoryTitle(groupDimension, group),
      parts: legend.map(gender => state.values.map((value, index) =>
        index === groupIndex ? group : index === genderIndex ? gender : value))
    }));
    state.comparisonRegion = comparisonMenu(geographyComparison.input, regions, state.region,
      state.comparisonRegion, code => templates.some(group => group.parts.some(part =>
        Number.isFinite(get(activeYear,code,part)) && Number.isFinite(get(activeYear,state.region,part)))));
    geographyComparison.wrapper.hidden = geographyComparison.input.options.length < 2;
    comparisonField.wrapper.hidden = true;
    const codes = [state.region, state.comparisonRegion].filter(Boolean);
    plotTitle.textContent = [codes.map(code => regions[code]).join(" och "), activeYear, ...categories].join(", ");
    selectionNote.hidden = true;
    groups = templates.flatMap(({name,parts}) => codes.map(code => ({
      code, parts, name: codes.length > 1 ? name + ", " + regions[code] : name,
      values: parts.map(part => get(activeYear, code, part))
    })));
    if (codes.length > 1) {
      groups = asShares(groups);
      selectionNote.hidden = false;
      selectionNote.textContent = "Fördelning per " + groupDimension.label.toLowerCase() +
        " inom valt urval. Varje kön och geografi summerar till 100 procent.";
    }
    const unit = codes.length > 1 ? "Procent" : config.unit;
    const present = groups.some(group => group.values.some(Number.isFinite));
    svg.toggleAttribute("hidden", !present);
    empty.hidden = present;
    svgButton.disabled = !present;
    if (present) chart.render({ groups, legend, unit });
    caption.textContent = unit;
    rows.replaceChildren();
    for (const group of groups) {
      const row = add(rows, "tr");
      add(row, "th", group.name).scope = "row";
      for (const value of group.values) add(row, "td", formatObservation(value));
    }
  }

  function render() {
    const isMap = state.view === "map";
    geography.wrapper.hidden = isMap;
    geography.input.value = state.region;
    dimensionFields.forEach((f, i) => {
      if (!f) return;
      const dim = dimensions[i];
      if (dim.compare) setOptions(f.input, dimensionOptions(dim));
      if (observations.available) {
        const codes = isMap ? municipalityCodes : [state.region];
        const available = new Set(codes.flatMap(code => {
          if (isGrouped) {
            const years = groupedYears();
            const year = years.includes(state.pinnedYear) ? state.pinnedYear : years.at(-1);
            return data.series.filter(row => row[0] === code &&
              Number.isFinite(row[dimensions.length+1][observations.years.indexOf(year)]) &&
              dimensions.slice(0,i).every((d,k) => !dimensionFields[k] || data.dimensions[d.field][row[k+1]] === state.values[k])
            ).map(row => data.dimensions[dim.field][row[i+1]]);
          }
          let prefixes = [[code]];
          for (const [index, value] of state.values.slice(0, i).entries()) {
            const parts = value === compareDimension ? dimensions[index].parts : [value];
            prefixes = prefixes.flatMap(prefix => parts.map(part => [...prefix, part]));
          }
          return prefixes.flatMap(prefix => Array.from(observations.available.get(JSON.stringify(prefix)) ?? []));
        }));
        const options = dimensionOptions(dim).filter(([value]) => value === compareDimension
          ? dim.parts.filter(part => available.has(part)).length > 1
          : available.has(value));
        setOptions(f.input, options);
        if (isGrouped && dim.field === "Aldersgrupp") {
          const old = document.createElement("optgroup");
          old.label = "Äldre indelningar";
          for (const option of [...f.input.options]) {
            if (/^(16|20)–6[45] år$/.test(option.value)) old.append(option);
          }
          if (old.children.length) f.input.append(old);
        }
        if (!options.some(([value]) => value === state.values[i])) {
          state.values[i] = options[0]?.[0];
        }
      }
      f.input.value = state.values[i] ?? "";
    });
    const isComparingDimension = state.values.includes(compareDimension);
    if (isGrouped) {
      renderGroupedBars();
      refreshFilters();
      svgButton.textContent = "Diagram (PNG)";
      updateTable(false, [activeYear]);
      return;
    }
    const parts = selectedParts(dimensions, state.values);
    const yearsInView = observations.years.filter((y,i,all) =>
      (!config.firstYear || y >= config.firstYear) && (!config.maxYears || i >= all.length - config.maxYears));
    if (!isMap) {
      state.comparisonRegion = comparisonMenu(geographyComparison.input, regions, state.region,
        state.comparisonRegion, code => parts.some(part => yearsInView.some(y =>
          Number.isFinite(get(y,code,part)) && Number.isFinite(get(y,state.region,part)))));
    }
    geographyComparison.wrapper.hidden = isMap || geographyComparison.input.options.length < 2;
    const canIndex = !isMap && state.comparisonRegion &&
      !config.uncertainty && !config.valueLabels && !config.ranking &&
      yearsInView.some((y,i) => parts.every(part => get(y,state.region,part) > 0 &&
        get(y,state.comparisonRegion,part) > 0) && yearsInView.slice(i+1).some(later =>
          parts.some(part => Number.isFinite(get(later,state.region,part)) &&
            Number.isFinite(get(later,state.comparisonRegion,part)))));
    comparisonField.wrapper.hidden = !canIndex;
    if (!canIndex && !isMap) state.comparison = "level";
    comparisonField.input.value = state.comparison;
    refreshFilters();
    if (geometry) {
      trendButton.setAttribute("aria-pressed", String(!isMap));
      mapButton.setAttribute("aria-pressed", String(isMap));
      mapSvg.toggleAttribute("hidden", !isMap);
    }
    const model = makeSeries(observations, config, isMap
      ? { ...state, comparison: "level", comparisonRegion: "" } : state, regions);
    const mapParts = coordinatesForMap();
    const availableMapYears = observations.years.filter(year =>
      municipalityCodes.some(code => Number.isFinite(get(year, code, mapParts))));
    mapRange = undefined;
    if (isMap && availableMapYears.length && config.mapScaleStep) {
      const step = config.mapScaleStep;
      const values = availableMapYears.flatMap(year => municipalityCodes.map(code => get(year, code, mapParts)))
        .filter(Number.isFinite);
      const low = Math.floor(Math.min(...values) / step) * step;
      const high = Math.ceil(Math.max(...values) / step) * step;
      mapRange = [low, Math.max(high, low + step)];
    }
    if (config.ranking) mapRange = [1, 290];
    const years = isMap ? availableMapYears : model.years;
    activeYear = years.includes(state.pinnedYear) ? state.pinnedYear : years.at(-1);
    trend = model;
    setOptions(yearField.input, years.map(year => [year, formatPeriod(year)]));
    yearField.input.disabled = years.length === 0;
    svg.toggleAttribute("hidden", isMap || years.length === 0);
    mapScale.hidden = !isMap;
    if (mapYearControl) {
      mapYearControl.hidden = !isMap || years.length < 2;
      yearField.wrapper.hidden = isMap || years.length < 2;
      mapYearOptions = isMap ? years : [];
      mapYearSlider.max = String(Math.max(0, mapYearOptions.length - 1));
      mapYearSlider.disabled = mapYearOptions.length < 2;
    }
    empty.hidden = years.length > 0;
    svgButton.disabled = years.length === 0;
    svgButton.textContent = (isMap ? "Karta" : "Diagram") + " (PNG)";

    if (isMap) {
      plotTitle.textContent = ["Kommuner i Norrbottens län", ...dimensions.map((dim, i) => categoryTitle(dim, mapParts[i]))].join(", ");
      selectionNote.textContent = mapRange
        ? "Klicka på en kommun för att visa dess tidsserie. Färgskalan är densamma för alla år."
        : "Klicka på en kommun för att visa dess tidsserie.";
    } else {
      const reference = model.referenceRegion === "00" ? "riket" : regions[model.referenceRegion];
      const geoLabel = reference ? `${regions[state.region]} och ${reference}` : regions[state.region];
      const categories = dimensions.map((dim, i) => state.values[i] === compareDimension
        ? dim.compare : categoryTitle(dim, state.values[i]));
      plotTitle.textContent = reference && categories.length && !isComparingDimension ? categories.join(", ") : [geoLabel, ...categories].join(", ");
      plotTitle.dataset.description = [geoLabel, ...categories].join(", ");
      selectionNote.textContent = model.hasMissingBase
        ? "Index saknar gemensamt startår med positiva värden. Diagrammet visar nivåer."
        : model.baseYear !== undefined ? `Alla serier sätts till 100 för ${formatPeriod(model.baseYear)}.` : "";
      if (years.length) chart.render({ ...trend, year: activeYear, selected: selection.selected });
    }
    selectionNote.hidden = !selectionNote.textContent;
    displayYear(activeYear, true);
    updateTable(isMap, years);
  }

  function roundObservation(value) {
    if (!rounding) return value;
    const step = value >= (rounding.from ?? -Infinity) ? rounding.step : 1;
    return roundValue(value, step);
  }

  function formatObservation(value) {
    const rounded = roundObservation(value);
    return config.valueLabels?.[value] ?? (value > 0 && rounded === 0 ? "<1" : formatValue(rounded));
  }

  function displayYear(year, force = false) {
    if (!force && (year === activeYear || state.view === "map" && !yearField.input.querySelector(`option[value="${year}"]`))) return;
    activeYear = year;
    yearField.input.value = year ?? "";
    if (mapYearControl && state.view === "map") {
      mapYearSlider.value = String(Math.max(0, mapYearOptions.indexOf(year)));
      mapYearLabel.textContent = year == null ? periodLabel : `${periodLabel}: ${formatPeriod(year)}`;
      mapYearSlider.title = mapYearLabel.textContent;
      mapYearSlider.setAttribute("aria-valuetext", year == null ? "Värde saknas" : formatPeriod(year));
    }
    if (snapshotInfo) {
      snapshotInfo.replaceChildren();
      const snapshot = data.snapshots[year];
      if (snapshot) {
        snapshotInfo.append(`. Underlag för ${year} per ${snapshot.date} via `);
        link(snapshotInfo, snapshot.via, snapshot.url);
        snapshotInfo.append(".");
      }
    }
    if (!year) {
      table.hidden = true;
      return;
    }
    table.hidden = false;
    const isMap = state.view === "map";
    const indexed = !isMap && trend.baseYear !== undefined;
    caption.textContent = isMap ? unitFor(config, state.values) : !trend.hideUnit
      ? `${formatPeriod(year)}, ${isMap ? unitFor(config, state.values) : trend.unit}` : formatPeriod(year);
    const focused = document.activeElement?.dataset?.series;
    const mapParts = coordinatesForMap();
    const mapValues = isMap ? Object.fromEntries(municipalityCodes.map(code => [code, get(year, code, mapParts)])) : {};
    const items = isMap
      ? municipalityCodes.map(code => ({ id: code, name: regions[code], value: mapValues[code] }))
      : trend.series.map(line => ({ ...line, value: line.values.get(year), margin: line.margins?.get(year) }));
    if (isMap) {
      minimum.textContent = formatObservation(mapRange?.[0] ?? 0);
      maximum.textContent = formatObservation(updateMap({
        year, regions, colors: config.mapColors, values: mapValues, active: config.mapYearSlider ? null : state.region, unit: unitFor(config, state.values), range: mapRange, reverseColors: config.ranking
      }));
    } else {
      chart.focus?.(year);
    }
    if (isMap || !config.fixedLegend) {
      items.sort((a, b) => config.ranking
        ? (a.value ?? Infinity) - (b.value ?? Infinity) || ordered(a.name, b.name)
        : (b.value ?? -Infinity) - (a.value ?? -Infinity) || ordered(a.name, b.name));
    }
    rows.replaceChildren();
    for (const item of items) {
      const row = add(rows, "tr");
      const heading = add(row, "th");
      heading.scope = "row";
      const choice = button(heading, "", event => {
        if (isMap) showMunicipalityTrend(item.id);
        else selection.choose(item.id, event);
      }, "series-button");
      choice.dataset.series = item.id;
      if (isMap) choice.setAttribute("aria-pressed", String(!config.mapYearSlider && state.region === item.id));
      else selection.legend(choice, item.id);
      if (item.color && !isColumnChart) {
        const swatch = svgNode(choice, "svg", { class: "swatch", viewBox: "0 0 44 10", style: "flex-basis:44px;width:44px;height:10px", "aria-hidden": "true" });
        svgNode(swatch, "line", {
          x1: 0, x2: 44, y1: 5, y2: 5, stroke: item.color,
          "stroke-width": legendWidth, "stroke-dasharray": item.dash
        });
      }
      add(choice, "span", item.name);
      const label = indexed ? formatValue(roundValue(item.value, rounding?.indexStep)) : formatObservation(item.value);
      add(row, "td", Number.isFinite(item.margin) ? `${label} ± ${formatValue(item.margin)}` : label);
      if (focused === item.id) choice.focus({ preventScroll: true });
    }
  }

  function exportData() {
    downloadCsv(selectedRecords(), id, filename(config.title,"valda data","csv"));
  }

  function selectedRecords() {
    const isMap = state.view === "map";
    const indexed = !isGrouped && trend.baseYear !== undefined && !isMap;
    if (scatter) return [["År","Regionkod","Region","Bransch","Kvinnor (%)","Eftergymnasial utbildning (%)","Antal sysselsatta"],
      ...distributionData.points.map(p => [activeYear,"25",regions["25"],p.name,p.x,p.y,p.total])];
    const csvUnit = isGrouped && state.comparisonRegion ? "Procent" : unitFor(config, state.values).replaceAll("₂", "2");
    const roundedAmounts = rounding?.step > 1;
    const roundedIndex = indexed && rounding?.indexStep !== undefined;
    const header = [periodLabel, "Regionkod", "Region", ...dimensions.map(dim => dim.label), csvUnit];
    if (config.uncertainty) header.push("Osäkerhetsmarginal (procentenheter)");
    if (indexed) header.push(trend.unit);
    if (roundedAmounts) header.push(`${csvUnit} (avrundat)`);
    if (roundedIndex) header.push(`${trend.unit} (avrundat)`);
    if (data.snapshots) header.push("Mätdatum", "Hämtat via");
    if (config.ranking) header.push("Källa", "Källänk");
    const records = [header];

    if (isGrouped) {
      for (const group of groups) {
        group.parts.forEach((part, i) => addRecord(activeYear, group.code, part, group.values[i]));
      }
    } else if (isMap) {
      const parts = coordinatesForMap();
      for (const code of municipalityCodes) {
        addRecord(activeYear, code, parts, get(activeYear, code, parts));
      }
    } else {
      for (const year of trend.years) {
        for (const line of trend.series) {
          addRecord(year, line.region, line.part, line.raw.get(year), line.values.get(year), line.margins?.get(year));
        }
      }
    }

    function addRecord(year, code, parts, value, indexValue, margin) {
      const categories = parts.map((part, i) => categoryTitle(dimensions[i], part));
      const label = config.valueLabels ? config.valueLabels[value] : value;
      const record = [formatPeriod(year), code, regions[code], ...categories, label];
      if (config.uncertainty) record.push(margin);
      if (indexed) record.push(indexValue);
      if (roundedAmounts) record.push(roundObservation(value));
      if (roundedIndex) record.push(roundValue(indexValue, rounding.indexStep));
      if (data.snapshots) {
        const snapshot = data.snapshots[year];
        record.push(snapshot?.date, snapshot?.via);
      }
      if (config.ranking) record.push(config.source, config.sourceUrl);
      records.push(record);
    }

    return records;
  }

  async function exportChart() {
    const isMap = state.view === "map";
    {
      const model = trend;
      const subtitle = plotTitle.textContent + (isMap ? ", " + activeYear : "");
      const limits = isMap && [minimum.textContent, maximum.textContent];
      const parts = isMap && coordinatesForMap();
      const entries = isMap && municipalityCodes.map(code => ({
        code, value: get(activeYear, code, parts),
        color: mapSvg.querySelector('path[data-region="' + code + '"]').getAttribute("fill")
      })).sort((a, b) => config.ranking ? (a.value ?? Infinity) - (b.value ?? Infinity) : (b.value ?? -Infinity) - (a.value ?? -Infinity));
      const source = `Källa: ${config.source.split(",")[0]}${updated ? `. Senast uppdaterad ${updated}` : ""}`;
      exportStatus.textContent = "";
      try {
        await document.fonts.ready;
        const canvas = document.createElement("canvas");
        if (isMap) drawMapPng(canvas, entries, subtitle, source, limits, {config,geometry,regions,unit:unitFor(config,state.values),formatObservation});
        else if (culture) annualChartPng(canvas, model, config.title, subtitle, source);
        else if (isGrouped || isColumnChart) {
          const bars = svg.cloneNode(true);
          const keys = Array.from(bars.querySelectorAll(":scope > g:first-of-type > rect[height='10']"), rect => {
            const label = rect.nextElementSibling;
            const key = { name:label.textContent, color:rect.getAttribute("fill"), bar:true };
            label.remove();
            rect.remove();
            return key;
          });
          await chartPng(canvas,[bars],config.title,subtitle,source,keys,profile);
        } else await chartPng(canvas,[svg],config.title,subtitle,source,model.series,profile);
        const png = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
        if (!png) throw new Error("PNG saknas");
        download(png, "image/png", filename(config.title,isMap ? "karta" : "diagram","png"));
      } catch (error) {
        console.error(error);
        exportStatus.textContent = "Bilden kunde inte sparas. Försök igen.";
      }
      return;
    }
  }

  render();
  if (!culture && !isGrouped && !isColumnChart) mobileInspection(root,svg,mapSvg,sidePanel);
}

function renderCharts(root, config, data, geometry, id) {
  const url = new URL(location.href);
  const slug = url.searchParams.get("diagram");
  const chart = config.charts.find(item => item.slug === slug) ?? config.charts[0];
  const group = data.dimensions.Delomrade.indexOf(chart.group);
  const series = data.series.filter(row => row[1] === group).map(([code, , ...values]) => [code, ...values]);
  const dimensions = config.dimensions.slice(1).map(dim => ({ ...dim, default: chart.default }));
  document.title = chart.title + " – " + config.title;
  parsePage(root, { ...config, ...chart, full: {config,data}, dimensions, description: config.chartDescription },
    { ...data, series }, geometry, id + "-" + chart.slug);
  const header = root.querySelector("header");
  const heading = header.querySelector("h1");
  heading.textContent = config.title;
  const question = field(header, "Välj fråga", [], chart.slug, value => {
    url.searchParams.set("diagram", value);
    location.replace(url.href);
  });
  question.wrapper.classList.add("question-picker");
  heading.after(question.wrapper);
  const full = add(header, "p", chart.title, "question-text");
  question.wrapper.after(full);
  const compact = matchMedia("(max-width: 760px)");
  function updateOptions() {
    setOptions(question.input, config.charts.map(item => [item.slug, compact.matches ? item.group : item.title]));
    question.input.value = chart.slug;
    full.hidden = !compact.matches;
  }
  compact.addEventListener("change", updateOptions);
  updateOptions();
}

const root = document.querySelector("[data-indikator]");
try {
  const configs = await load(new URL("indikatorer.json" + new URL(import.meta.url).search, import.meta.url));
  const config = {
    ...configs[root.dataset.indikator],
    hideUnit: root.hasAttribute("data-hide-unit"),
    maxYears: Number(root.dataset.maxYears),
    seriesSwitch: root.hasAttribute("data-series-switch"),
    mapYearSlider: true
  };
  const response = await fetch(new URL("data.json", document.baseURI));
  if (config.awaitingFirstData && response.status === 404) {
    root.querySelector("[role=status]").textContent = config.awaitingMessage ?? "Statistiken visas här efter den första godkända hämtningen.";
    link(root, "Hämta data från förstakällan", config.sourceUrl);
  } else {
    if (!response.ok) throw new Error(`HTTP ${response.status} för ${response.url}`);
    const data = await response.json();
    const geometry = config.map ? await load(new URL(config.map, import.meta.url)) : null;
    const id = root.dataset.indikator.replaceAll("/", "-");
    if (config.powerBiView) {
      const { renderPowerBiPage } = await import("./powerbi.js?v=rus49");
      await renderPowerBiPage(root, config, data, id, {
        add, field, link, load, readData, setupEmbed, addMethodInfo, downloadControls, downloadCsv, button
      });
    } else if (config.charts) renderCharts(root, config, data, geometry, id);
    else parsePage(root, config, data, geometry, id);
  }
} catch (error) {
  const status = root.querySelector("[role=status]") ?? add(root, "p");
  status.textContent = "Statistiken kunde inte laddas. Ladda om sidan för att försöka igen.";
  status.setAttribute("role", "alert");
  console.error(error);
}

// Antal i de tre ömsesidigt uteslutande åldersgrupperna. Andelar för totalen
// beräknas mot hela befolkningen, så kvinnor och män inte båda får 100 %.
function addPopulationTotal(config, data) {
  const { Aldersgrupp: ages, Kon: sexes, Matt: measures } = data.dimensions;
  const total = ages.length;
  const count = measures.indexOf("Antal");
  Object.assign(config.dimensions[0], { total: "Totalt", totalLabel: "Totalt" });
  for (const code of Object.keys(data.regions)) {
    const sums = sexes.map((_, sex) => {
      const rows = data.series.filter(r => r[0] === code && r[2] === sex && r[3] === count);
      return data.years.map((_, i) => rows.length === total && rows.every(r => Number.isFinite(r[4][i]))
        ? rows.reduce((sum, r) => sum + r[4][i], 0) : null);
    });
    const all = sums[sexes.indexOf("Totalt")];
    sums.forEach((values, sex) => {
      data.series.push([code, total, sex, count, values],
        [code, total, sex, measures.indexOf("Andel"), values.map((n,i) =>
          n != null && all[i] > 0 ? 100 * n / all[i] : null)]);
    });
  }
  ages.push("Totalt");
}

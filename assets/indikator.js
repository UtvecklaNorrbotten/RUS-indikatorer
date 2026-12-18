import { datasetValueAxis, download, formatValue, groupedBarChart, groupedColumnChart, lineChart, profile, svgNode } from "./diagram.js?v=13";
import { municipalityMap } from "./kommunkarta.js?v=5";

const compareDimension = "__compare";
const colors = [profile.green, profile.orange, profile.ink, profile.lightGreen];
const dashes = ["none", "8 4", "3 4", "9 3 2 3", "12 4"];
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

  let fixedAxis;
  if (config.fixedValueAxis) {
    const values = packed ? data.series.flatMap(row => row[dimensions.length + 1])
      : data.rows.map(row => row.at(-1));
    fixedAxis = datasetValueAxis(values, config.lineAxisIntervals ?? 6,
      config.chartType === "groupedColumns");
  }

  if (packed) {
    const positions = new Map(years.map((year, i) => [year, i]));
    const values = new Map(data.series.map(([code, ...series]) => {
      const parts = config.dimensions.map((dim, i) => data.dimensions[dim.field][series[i]]);
      return [JSON.stringify([code, ...parts]), series.slice(dimensions.length)];
    }));
    const get = (year, code, parts, extra = false) =>
      values.get(JSON.stringify([code, ...parts]))?.[Number(extra)]?.[positions.get(year)];
    const available = new Map();
    if (config.availableFilters) {
      for (const [key, [observations]] of values) {
        if (!observations.some(Number.isFinite)) continue;
        const [code, ...parts] = JSON.parse(key);
        for (const [index, value] of parts.entries()) {
          const prefix = JSON.stringify([code, ...parts.slice(0, index)]);
          if (!available.has(prefix)) available.set(prefix, new Set());
          available.get(prefix).add(value);
        }
      }
    }
    return { years, dimensions, get, available, fixedAxis, quarter: Boolean(data.periods) };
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

function makeSeries(data, config, controls, regions) {
  const { values, region, comparison, comparisonRegion } = controls;
  const { dimensions, get } = data;
  const availableYears = config.firstYear ? data.years.filter(year => year >= config.firstYear) : data.years;
  // Välj samma årgångar innan geografi och kön filtreras.
  const years = config.maxYears ? availableYears.slice(-config.maxYears) : availableYears;
  const compared = values.indexOf(compareDimension);
  const regionStyle = config.seriesStyle === "region";
  const compareGeographies = Boolean(comparisonRegion);
  const compareWithCountry = !config.defaultComparisonRegion && comparison !== "none" && region !== "00" && regions["00"] &&
    (compared < 0 || regionStyle);
  const referenceRegion = compareGeographies ? comparisonRegion : compareWithCountry ? "00" : null;
  const codes = referenceRegion ? [region, referenceRegion] : [region];
  const dimension = dimensions[compared];
  const categories = dimension?.compareIncludesTotal
    ? [dimension.total, ...dimension.parts] : dimension?.parts;
  const parts = categories ? categories.map(part =>
    values.map((value, i) => i === compared ? part : value)) : [values];
  const gender = dimensions.findIndex(dim => dim.field === "Kon");
  const series = codes.flatMap(code => parts.map((part, i) => {
    const id = JSON.stringify([code, ...part]);
    const raw = new Map(years.map(year => [year, get(year, code, part)]));
    const category = compared < 0 ? null : categoryTitle(dimensions[compared], part[compared]);
    const genderColor = colors[["Totalt", "Män", "Kvinnor"].indexOf(part[gender])];
    return {
      id,
      name: category && (regionStyle || compareGeographies)
        ? `${regions[code]} · ${category}` : category ?? regions[code],
      region: code,
      regionName: regions[code],
      category,
      part,
      raw,
      values: raw,
      margins: config.uncertainty ? new Map(years.map(year => [year, get(year, code, part, true)])) : undefined,
      color: compareGeographies && genderColor ? genderColor
        : regionStyle ? (code === "00" ? profile.orange : profile.green)
        : compared < 0 && code === "00" ? profile.orange : colors[i % colors.length],
      dash: compareGeographies ? (code === referenceRegion ? "8 4" : "none")
        : regionStyle ? (part[gender] === "Kvinnor" ? "8 4" : "none")
        : compared < 0 && code === "00" ? "8 4" : dashes[i % dashes.length],
      triangle: regionStyle && part[gender] === "Kvinnor"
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
  const baseYear = comparison === "index" && series.length === 2 && compared < 0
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
  const hasMissingBase = comparison === "index" && series.length === 2 && compared < 0 && !usingIndex;
  const unit = unitFor(config, values);
  const keepMissingPeriods = config.keepMissingPeriods || config.maxYears;
  const periods = config.valueLabels || (present.length && keepMissingPeriods) ? years : present;
  return {
    years: usingIndex ? periods.filter(year => year >= baseYear) : config.periodType === "schoolYear"
      ? periods.filter(year => year <= present.at(-1)) : periods,
    valueLabels: config.valueLabels,
    series,
    unit: usingIndex ? `Index, ${baseYear} = 100` : unit,
    hideUnit: config.hideUnit && !usingIndex,
    integerTicks: usingIndex ? config.rounding?.indexStep === 1 : Boolean(config.rounding) || unit === "Antal personer",
    quarter: data.quarter,
    schoolYear: config.periodType === "schoolYear",
    seriesBreaks: config.seriesBreaks,
    lineAxisIntervals: config.lineAxisIntervals,
    fixedAxis: usingIndex ? undefined : data.fixedAxis,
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

function downloadControls(parent, exportChart, exportData, exportAll) {
  const useButton = parent.classList.contains("plot-actions") && parent.closest("[data-culture]");
  const downloadMenu = add(parent, useButton ? "div" : "details", "", "download-menu");
  const downloadToggle = useButton
    ? button(downloadMenu, "Ladda ned", () => setOpen(downloadOptions.hidden), "toggle download-toggle")
    : add(downloadMenu, "summary", "Ladda ned");
  const downloadOptions = add(downloadMenu, "div", "", "download-options");
  function setOpen(open) {
    if (!useButton) {
      downloadMenu.open = open;
      return;
    }
    downloadToggle.setAttribute("aria-expanded", String(open));
    downloadOptions.hidden = !open;
  }
  if (useButton) {
    downloadOptions.id = "culture-downloads";
    downloadToggle.setAttribute("aria-controls", downloadOptions.id);
    setOpen(false);
  }
  const isOpen = () => useButton ? !downloadOptions.hidden : downloadMenu.open;
  const svgButton = button(downloadOptions, "Diagram (SVG)", () => {
    closeDownloads();
    exportChart();
  }, "download-option");
  button(downloadOptions, "Valda data (CSV)", () => {
    closeDownloads();
    exportData();
  }, "download-option");

  if (typeof exportAll === "function") {
    button(downloadOptions, "Alla data (CSV)", () => {
      closeDownloads();
      exportAll();
    }, "download-option");
  }

  function closeDownloads() {
    setOpen(false);
    downloadToggle.focus({ preventScroll: true });
  }

  downloadMenu.addEventListener("keydown", event => {
    if (event.key === "Escape" && isOpen()) {
      event.preventDefault();
      closeDownloads();
    }
  });
  downloadMenu.addEventListener("focusout", event => {
    if (event.relatedTarget && !downloadMenu.contains(event.relatedTarget)) setOpen(false);
  });
  document.addEventListener("pointerdown", event => {
    if (isOpen() && !downloadMenu.contains(event.target)) setOpen(false);
  });

  return svgButton;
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
  const observations = readData(config, data);
  const { dimensions, get } = observations;
  const groupIndex = dimensions.findIndex(dim => dim.field === config.groupedBars);
  const isGrouped = groupIndex >= 0;
  const isColumnChart = config.chartType === "groupedColumns";
  const genderIndex = isGrouped ? dimensions.findIndex(dim => dim.field === "Kon") : -1;
  const groupDimension = dimensions[groupIndex];
  const legend = isGrouped ? dimensions[genderIndex].parts : [];
  const municipalityCodes = Object.keys(geometry?.features ?? {}).sort((a, b) => ordered(regions[a], regions[b]));
  const geoOptions = Object.keys(regions).sort((a, b) =>
    (b === config.region) - (a === config.region) || (b === "00") - (a === "00") || ordered(regions[a], regions[b])
  ).map(code => [code, regions[code]]);

  const defaultRegion = regions[config.region] ? config.region : geoOptions[0][0];
  const defaultView = geometry && config.defaultView === "map" ? "map" : "trend";
  const defaultValues = dimensions.map(dim => dim.default ?? dim.total ?? dim.parts[0]);
  const customComparison = Boolean(config.defaultComparisonRegion);
  const defaultComparison = config.comparison ?? (customComparison ? "level" : "none");
  const schoolYear = config.periodType === "schoolYear";
  const formatPeriod = year => config.fiveYearPeriods ? `${year - 4}–${year}`
    : schoolYear ? `${year - 1}/${year}` : String(year);
  const periodLabel = config.fiveYearPeriods ? "Femårsperiod"
    : observations.quarter ? "Kvartal" : schoolYear ? "Avgångsläsår" : "År";
  const state = {
    region: defaultRegion,
    comparison: defaultComparison,
    comparisonRegion: config.defaultComparisonRegion ?? "",
    values: [...defaultValues],
    pinnedYear: null,
    highlight: null,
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
  const geographyComparison = config.geographyComparison && field(
    controlPanel, "Jämför med", [["", "Ingen jämförelse"]], "", code => {
      state.comparisonRegion = code;
      filterChanged();
    }
  );
  if (geographyComparison) {
    if (config.defaultComparisonRegion && regions["00"]) {
      geographyComparison.input.append(new Option(regions["00"], "00"));
    }
    const sortedGeographies = Object.entries(regions).sort((a, b) => ordered(a[1], b[1]));
    for (const [label, codeLength] of [["Kommuner i Norrbotten", 4], ["Län", 2]]) {
      const group = add(geographyComparison.input, "optgroup");
      group.label = label;
      for (const [code, name] of sortedGeographies) {
        if (code !== "00" && code.length === codeLength) group.append(new Option(name, code));
      }
    }
  }
  const dimensionOptions = dim => {
    const options = dim.parts.map(part => [part, categoryTitle(dim, part)]);
    if (dim.compare && !(customComparison && state.view === "map")) options.unshift([compareDimension, dim.compare]);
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
  const comparisonOptions = customComparison
    ? [["level", "Nivå"]]
    : [["none", "Ingen jämförelse"], ["level", "Nivå"]];
  if (!config.uncertainty && config.seriesStyle !== "region") {
    comparisonOptions.splice(1, 0, ["index", "Utveckling (index)"]);
  }
  const comparisonField = !isGrouped && field(controlPanel, culture ? "Jämförelse" : customComparison ? "Visning" : "Jämförelse med riket", comparisonOptions, state.comparison, value => {
    if (culture) {
      const [mode, code] = value.split("-");
      state.comparisonRegion = code ?? "";
      state.comparison = mode;
    } else state.comparison = value;
    filterChanged();
  });

  const toolbar = (geometry || !config.hideReset) && add(root, "div", "", "toolbar");
  const views = geometry && add(toolbar, "div", "", "view-switch");
  const trendButton = geometry && button(views, "Tidsserie", () => changeView("trend"), "toggle");
  const mapButton = geometry && button(views, "Karta", () => changeView("map"), "toggle");
  if (!config.hideReset) {
    button(toolbar, "Återställ urval", () => {
      state.region = defaultRegion;
      state.comparison = defaultComparison;
      state.comparisonRegion = config.defaultComparisonRegion ?? "";
      state.values = [...defaultValues];
      state.view = defaultView;
      filterChanged();
    });
  }

  if (culture) {
    controlPanel.id = "culture-filters";
    controlPanel.hidden = true;
    const filters = button(views, "Filter", () => {
      controlPanel.hidden = !controlPanel.hidden;
      filters.setAttribute("aria-expanded", String(!controlPanel.hidden));
    }, "toggle filters");
    filters.setAttribute("aria-controls", controlPanel.id);
    filters.setAttribute("aria-expanded", "false");
    controlPanel.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        controlPanel.hidden = true;
        filters.setAttribute("aria-expanded", "false");
        filters.focus();
      }
    });
    comparisonField.wrapper.classList.add("reference");
    controlPanel.append(toolbar.querySelector(".button"));
    toolbar.after(controlPanel);
  }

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
  const empty = add(plotCard, "p", "Värden saknas för det här urvalet.", "selection-note");
  const mapSvg = geometry && svgNode(plotCard, "svg", {
    class: "map", role: "group", "aria-label": "Kommuner i Norrbottens län"
  });
  const updateMap = geometry && municipalityMap(mapSvg, geometry, showMunicipalityTrend, formatObservation);
  const sidePanel = add(visual, "section", "", "panel");
  const yearField = field(isGrouped ? controlPanel : sidePanel, periodLabel, [], "", value => {
    state.pinnedYear = observations.quarter ? value : Number(value);
    if (isGrouped) render();
    else displayYear(state.pinnedYear);
  });
  const mapScale = add(sidePanel, "div", "", "map-scale");
  mapScale.toggleAttribute("data-reversed", Boolean(config.ranking));
  const minimum = add(mapScale, "span", "0");
  const maximum = add(mapScale, "span");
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

  const footer = add(root, "footer");
  const withTable = root.hasAttribute("data-table-view");
  const actions = withTable ? add(culture ? toolbar : plotHeader, "div", "", "plot-actions") : plotHeader;
  const toggle = withTable && button(actions, "Visa som tabell", () => {
    visual.classList.toggle("table-mode");
    render();
  }, "table-toggle");
  const svgButton = downloadControls(actions, exportChart, exportData, culture ? () => {
    downloadCsv(selectedRecords(true), id, `${config.title} - alla data.csv`);
  } : null);
  const exportStatus = culture && add(root, "div", "", "export-status");
  if (culture) exportStatus.setAttribute("role", "status");
  const grid = withTable && add(plotCard, "div", "", "data-grid");
  const yearChoice = withTable && add(plotCard, "label", "Kartår", "table-year");
  const yearSelect = withTable && add(yearChoice, "select");
  if (withTable) {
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
    yearChoice.hidden = !open || !isMap;
    toggle.textContent = !open ? "Visa som tabell" : isMap ? "Visa karta" : "Visa diagram";
    if (culture && isMap) selectionNote.hidden = open;
    if (!isMap) svg.setAttribute("aria-label", (plotTitle.dataset.description || plotTitle.textContent) + ", " +
      trend.unit + ", " + years[0] + "–" + years.at(-1) + ". Alla värden finns via Visa som tabell.");
    if (!open) return;
    if (isMap) {
      setOptions(yearSelect, years.map(y => [y, formatPeriod(y)]));
      yearSelect.value = activeYear;
    }
    const [headers, ...records] = selectedRecords();
    const columns = isMap ? [2, 4] : [0, 2, 3, 4];
    if (culture && !isMap) {
      // Konstanta uppgifter står redan i rubriken.
      for (const index of [2, 3]) {
        if (new Set(records.map(row => row[index])).size === 1) columns.splice(columns.indexOf(index), 1);
      }
    }
    if (!isMap && trend.baseYear !== undefined) columns.push(5);
    grid.replaceChildren();
    const result = add(grid, "table");
    add(result, "caption", config.title + " · " + plotTitle.textContent +
      (isMap ? " · " + activeYear : " · " + years[0] + "–" + years.at(-1))).setAttribute("aria-live", "polite");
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
        } else if (i >= 4) {
          cell.className = "amount";
          cell.textContent = Number.isFinite(record[i]) ? formatValue(record[i]) : "Uppgift saknas";
        } else cell.textContent = record[i];
      }
    }
  }

  const updated = /^\d{4}-\d{2}-\d{2}$/.test(data.updated ?? "") ? data.updated : null;
  const meta = add(footer, "p", "", "metadata");
  meta.append("Källa: ");
  link(meta, config.source, config.sourceUrl);
  for (const source of config.sources ?? []) {
    meta.append(" · ");
    link(meta, source.label, source.url);
  }
  if (updated) meta.append(`. Senast uppdaterad ${updated}.`);
  const snapshotInfo = data.snapshots && add(meta, "span");
  if (geometry) {
    meta.append(" Kartunderlag: ");
    link(meta, "SCB, RegSO 2025", "https://www.scb.se/vara-tjanster/oppna-data/oppna-geodata/regso/");
    meta.append(".");
  }
  const method = add(footer, "p", config.note, "metadata");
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
    state.highlight = null;
    changeView("trend");
    plotTitle.focus({ preventScroll: true });
    plotTitle.scrollIntoView({ block: "nearest" });
  }

  function changeView(view) {
    const enteringMap = view === "map" && state.view !== "map";
    if (view === "map") state.values = coordinatesForMap();
    state.view = view;
    state.pinnedYear = config.mapYearSlider && enteringMap ? null : activeYear;
    render();
  }

  function filterChanged(keepYear = false) {
    state.highlight = null;
    if (!keepYear) state.pinnedYear = null;
    render();
  }

  function coordinatesForMap() {
    return state.values.map((value, i) =>
      value === compareDimension ? dimensions[i].total ?? dimensions[i].parts[0] : value);
  }

  function renderGroupedBars() {
    const years = observations.years;
    activeYear = years.includes(state.pinnedYear) ? state.pinnedYear : years.at(-1);
    setOptions(yearField.input, years.map(year => [year, formatPeriod(year)]));
    yearField.input.value = activeYear;
    const categories = dimensions.flatMap((dim, index) => [groupIndex, genderIndex].includes(index)
      ? [] : [categoryTitle(dim, state.values[index])]);
    plotTitle.textContent = [regions[state.region], activeYear, ...categories].join(" · ");
    selectionNote.hidden = true;
    groups = groupDimension.parts.map(group => {
      const parts = legend.map(gender => state.values.map((value, index) => {
        if (index === groupIndex) return group;
        if (index === genderIndex) return gender;
        return value;
      }));
      return {
        name: categoryTitle(groupDimension, group),
        parts,
        values: parts.map(part => get(activeYear, state.region, part))
      };
    });
    const present = groups.some(group => group.values.some(Number.isFinite));
    svg.toggleAttribute("hidden", !present);
    empty.hidden = present;
    svgButton.disabled = !present;
    if (present) chart.render({ groups, legend, unit: config.unit });
    caption.textContent = `${activeYear} · ${config.unit}`;
    rows.replaceChildren();
    for (const group of groups) {
      const row = add(rows, "tr");
      add(row, "th", group.name).scope = "row";
      for (const value of group.values) add(row, "td", formatObservation(value));
    }
  }

  function render() {
    const isMap = state.view === "map";
    if (customComparison) {
      geography.wrapper.hidden = isMap;
      geographyComparison.wrapper.hidden = isMap;
    }
    geography.input.value = state.region;
    if (geographyComparison) {
      for (const option of geographyComparison.input.options) {
        option.disabled = option.value === state.region;
      }
      geographyComparison.input.value = state.comparisonRegion;
    }
    dimensionFields.forEach((f, i) => {
      if (!f) return;
      const dim = dimensions[i];
      if (customComparison && dim.compare) setOptions(f.input, dimensionOptions(dim));
      if (config.availableFilters) {
        const codes = isMap ? municipalityCodes : [state.region];
        const available = new Set(codes.flatMap(code => {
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
        if (!options.some(([value]) => value === state.values[i])) {
          state.values[i] = options[0]?.[0];
        }
      }
      f.input.value = state.values[i] ?? "";
    });
    if (isGrouped) {
      renderGroupedBars();
      return;
    }
    const isComparingDimension = state.values.includes(compareDimension);
    comparisonField.wrapper.hidden = customComparison
      ? isMap || !state.comparisonRegion || isComparingDimension
      : state.region === "00" || isMap || !regions["00"] ||
        (isComparingDimension && config.seriesStyle !== "region");
    if (culture) {
      geography.wrapper.hidden = isMap;
      const input = comparisonField.input;
      input.replaceChildren(new Option("Ingen jämförelse", "none"));
      for (const [code, label] of [["00", "Riket"], ["25", "Länet"]]) {
        if (code === "25" && state.region.length !== 4) continue;
        const group = add(input, "optgroup");
        group.label = label;
        group.append(new Option("Utveckling (index)", "index-" + code), new Option("Nivå", "level-" + code));
      }
      if (state.region.length !== 4 && state.comparisonRegion === "25") state.comparisonRegion = "";
      if (!state.comparisonRegion && state.comparison !== "none") state.comparisonRegion = "00";
      input.value = state.comparison === "none" ? "none" : state.comparison + "-" + state.comparisonRegion;
      const selected = input.selectedOptions[0];
      const label = selected.closest("optgroup")?.label;
      input.title = label ? label + " · " + selected.text : selected.text;
    } else comparisonField.input.value = state.comparison;
    if (geometry) {
      trendButton.setAttribute("aria-pressed", String(!isMap));
      mapButton.setAttribute("aria-pressed", String(isMap));
      mapSvg.toggleAttribute("hidden", !isMap);
    }
    const model = makeSeries(observations, config, culture && comparisonField.wrapper.hidden
      ? { ...state, comparison: "none", comparisonRegion: "" } : state, regions);
    if (culture && !isComparingDimension) {
      for (const line of model.series) {
        const reference = line.region === model.referenceRegion;
        line.color = line.region === "00" ? profile.orange : reference ? "#253f8e" : profile.green;
        line.dash = reference ? "8 4" : "none";
      }
    }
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
      mapYearControl.hidden = !isMap;
      yearField.wrapper.hidden = isMap;
      mapYearOptions = isMap ? years : [];
      mapYearSlider.max = String(Math.max(0, mapYearOptions.length - 1));
      mapYearSlider.disabled = mapYearOptions.length < 2;
    }
    empty.hidden = years.length > 0;
    svgButton.disabled = years.length === 0;
    svgButton.textContent = (isMap ? "Karta" : "Diagram") + (culture ? " (PNG)" : " (SVG)");

    if (isMap) {
      plotTitle.textContent = ["Kommuner i Norrbottens län", ...dimensions.map((dim, i) => categoryTitle(dim, mapParts[i]))].join(" · ");
      selectionNote.textContent = mapRange
        ? "Välj en kommun för att visa dess tidsserie. Färgskalan är densamma för alla år."
        : "Välj en kommun för att visa dess tidsserie.";
    } else {
      const reference = model.referenceRegion === "00" ? "riket" : regions[model.referenceRegion];
      const geoLabel = reference ? `${regions[state.region]} och ${reference}` : regions[state.region];
      const categories = dimensions.map((dim, i) => state.values[i] === compareDimension
        ? dim.compare : categoryTitle(dim, state.values[i]));
      plotTitle.textContent = culture && reference ? categories.join(" · ") : [geoLabel, ...categories].join(" · ");
      if (culture) plotTitle.dataset.description = [geoLabel, ...categories].join(" · ");
      selectionNote.textContent = model.hasMissingBase
        ? "Index saknar gemensamt startår med positiva värden. Diagrammet visar nivåer."
        : model.baseYear !== undefined ? `Båda serierna sätts till 100 för år ${model.baseYear}.` : "";
      if (years.length) chart.render({ ...trend, year: activeYear, selected: state.highlight });
    }
    selectionNote.hidden = !selectionNote.textContent;
    displayYear(activeYear, true);
    if (withTable) updateTable(isMap, years);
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
    caption.textContent = isMap || !trend.hideUnit
      ? `${formatPeriod(year)} · ${isMap ? unitFor(config, state.values) : trend.unit}` : formatPeriod(year);
    const focused = document.activeElement?.dataset?.series;
    const mapParts = coordinatesForMap();
    const mapValues = isMap ? Object.fromEntries(municipalityCodes.map(code => [code, get(year, code, mapParts)])) : {};
    const items = isMap
      ? municipalityCodes.map(code => ({ id: code, name: regions[code], value: mapValues[code] }))
      : trend.series.map(line => ({ ...line, value: line.values.get(year), margin: line.margins?.get(year) }));
    if (isMap) {
      minimum.textContent = formatObservation(mapRange?.[0] ?? 0);
      maximum.textContent = formatObservation(updateMap({
        year, regions, values: mapValues, active: config.mapYearSlider ? null : state.region, unit: unitFor(config, state.values), range: mapRange, reverseColors: config.ranking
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
      const choice = button(heading, "", () => {
        if (isMap) showMunicipalityTrend(item.id);
        else {
          state.highlight = state.highlight === item.id ? null : item.id;
          state.pinnedYear = activeYear;
          render();
          if (withTable) Array.from(rows.querySelectorAll("button")).find(b => b.dataset.series === String(item.id))?.focus();
        }
      }, "series-button");
      choice.dataset.series = item.id;
      choice.setAttribute("aria-pressed", String(item.id === (isMap ? (config.mapYearSlider ? null : state.region) : state.highlight)));
      if (item.color && !isColumnChart) {
        const swatch = svgNode(choice, "svg", { class: "swatch", viewBox: "0 0 34 9", "aria-hidden": "true" });
        svgNode(swatch, "line", {
          x1: 0, x2: 34, y1: 4.5, y2: 4.5, stroke: item.color,
          "stroke-width": 3, "stroke-dasharray": item.dash
        });
      }
      add(choice, "span", item.name);
      const label = indexed ? formatValue(roundValue(item.value, rounding?.indexStep)) : formatObservation(item.value);
      add(row, "td", Number.isFinite(item.margin) ? `${label} ± ${formatValue(item.margin)}` : label);
      if (focused === item.id) choice.focus({ preventScroll: true });
    }
  }

  function exportData() {
    downloadCsv(selectedRecords(), id, culture ? `${config.title} - valda data.csv` : undefined);
  }

  function selectedRecords(all = false) {
    const isMap = state.view === "map";
    const indexed = !all && !isGrouped && trend.baseYear !== undefined && !isMap;
    const csvUnit = unitFor(config, state.values).replaceAll("₂", "2");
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

    if (all) {
      for (const year of observations.years) {
        for (const [code] of geoOptions) {
          for (const part of dimensions[0].parts) {
            const value = get(year, code, [part]);
            if (Number.isFinite(value)) addRecord(year, code, [part], value);
          }
        }
      }
    } else if (isGrouped) {
      for (const group of groups) {
        group.parts.forEach((part, i) => addRecord(activeYear, state.region, part, group.values[i]));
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
    const original = isMap ? mapSvg : svg;
    const plotWidth = Math.round(original.getBoundingClientRect().width);
    // Mät etiketterna i exportens typsnitt så att endast den bredd som behövs reserveras.
    const labels = [];
    let legendWidth = 335;
    if (culture && !isMap) {
      const ctx = document.createElement("canvas").getContext("2d");
      ctx.font = '300 16px "' + profile.bodyFont + '", Arial, sans-serif';
      const measure = text => Math.ceil(ctx.measureText(text).width);
      for (const line of trend.series) {
        const rows = [];
        let row = "";
        for (const word of line.name.split(/\s+/)) {
          const next = row ? row + " " + word : word;
          if (row && measure(next) > 154) {
            rows.push(row);
            row = word;
          } else row = next;
        }
        labels.push([...rows, row]);
      }
      legendWidth = 12 + 48 + Math.max(...labels.flat().map(measure)) + 16;
    }
    const w = culture ? (isMap ? Math.max(1050, plotWidth + 335) : Math.max(370, plotWidth) + legendWidth)
      : Math.max(790, plotWidth);
    const h = Math.round(original.getBoundingClientRect().height);
    const exported = document.createElementNS(svg.namespaceURI, "svg");
    const headerHeight = 65;
    const exportHeight = h + headerHeight + 26 + (culture ? 0 : isMap ? 22 : isGrouped || isColumnChart ? 0 : trend.series.length * 24);
    exported.setAttribute("font-family", profile.bodyFont);
    exported.setAttribute("font-weight", 300);
    exported.setAttribute("fill", profile.ink);
    exported.setAttribute("viewBox", `0 0 ${w} ${exportHeight}`);
    exported.setAttribute("width", w);
    exported.setAttribute("height", exportHeight);
    svgNode(exported, "rect", { width: w, height: exportHeight, fill: profile.white });
    svgNode(exported, "text", {
      x: 16, y: 27, "font-family": profile.headingFont, "font-size": 24,
      "font-weight": 700, fill: profile.black
    }, config.title);
    svgNode(exported, "text", { x: 16, y: 52, "font-size": 19 }, plotTitle.textContent);
    const figure = original.cloneNode(true);
    figure.setAttribute("x", 0);
    figure.setAttribute("y", headerHeight);
    figure.setAttribute("width", culture ? w - legendWidth : w);
    figure.setAttribute("height", h);
    exported.append(figure);
    if (culture) {
      exportStatus.textContent = "";
      figure.querySelectorAll("g[opacity]").forEach(node => node.setAttribute("opacity", "1"));
      // Årsmarkören och kommunens kontur är enbart interaktiva hjälpmedel.
      figure.querySelectorAll('g[aria-hidden="true"][pointer-events="none"], [data-touch-outline], [data-map-outline]').forEach(node => node.remove());
      const x = w - legendWidth + (isMap ? 20 : 12);
      const middle = headerHeight + h / 2;
      if (isMap) {
        svgNode(exported, "text", { x, y: middle - 34, "font-size": 18 }, activeYear + " · " + config.unit);
        const gradient = svgNode(svgNode(exported, "defs"), "linearGradient", { id: "scale" });
        [profile.paleGreen, profile.lightGreen, profile.green].forEach((color, i) =>
          svgNode(gradient, "stop", { offset: i / 2, "stop-color": color }));
        svgNode(exported, "rect", { x, y: middle - 15, width: 250, height: 20, fill: "url(#scale)" });
        svgNode(exported, "text", { x, y: middle + 28, "font-size": 16 }, minimum.textContent);
        svgNode(exported, "text", { x: x + 250, y: middle + 28, "font-size": 16, "text-anchor": "end" }, maximum.textContent);
        svgNode(exported, "text", { x, y: middle + 68, "font-size": 14 }, "Kartunderlag SCB, RegSO 2025");
      } else {
        // Raka streckändar bevarar mellanrummen även för den kortstreckade serien.
        figure.querySelectorAll("path[stroke-dasharray]").forEach(path => {
          path.setAttribute("stroke-linecap", "butt");
          path.setAttribute("stroke-width", "3");
        });
        let top = middle - labels.reduce((sum, rows) => sum + rows.length * 20 + 12, 0) / 2;
        trend.series.forEach((line, i) => {
          const rows = labels[i];
          const y = top + 16;
          svgNode(exported, "line", { x1: x, x2: x + 38, y1: y, y2: y, stroke: line.color,
            "stroke-width": 3, "stroke-linecap": "butt", "stroke-dasharray": line.dash });
          rows.forEach((row, index) => svgNode(exported, "text", {
            x: x + 48, y: y + 5 + 20 * index, "font-size": 16
          }, row));
          top += rows.length * 20 + 12;
        });
      }
    } else if (isMap) {
      svgNode(exported, "text", { x: 16, y: h + headerHeight + 16, "font-size": 16 },
        `${activeYear} · ${unitFor(config, state.values)} · Skala ${minimum.textContent}–${maximum.textContent} · Kartunderlag SCB, RegSO 2025`);
    } else if (!isGrouped && !isColumnChart) {
      trend.series.forEach((line, i) => {
        const y = h + headerHeight + 16 + i * 24;
        svgNode(exported, "line", {
          x1: 16, y1: y - 4, x2: 36, y2: y - 4, stroke: line.color, "stroke-width": 3,
          "stroke-dasharray": line.dash
        });
        svgNode(exported, "text", { x: 44, y, "font-size": 16 }, line.name);
      });
    }
    const snapshot = data.snapshots?.[isMap ? activeYear : trend.years.at(-1)];
    svgNode(exported, "text", { x: 16, y: exportHeight - 8, "font-size": 14 },
      culture ? `Källa: SCB${updated ? `. Senast uppdaterad ${updated}` : ""}` :
      `Källa: ${config.source}${updated ? ` · Senast uppdaterad ${updated}` : ""}` +
      (snapshot ? ` · ${snapshot.date} via ${snapshot.via}` : ""));
    const fonts = [
      { family: "Roboto", filename: "roboto.woff2", weight: "300 600", license: "Roboto-OFL.txt" },
      { family: "Titillium Web", filename: "titillium-web-bold.woff2", weight: "700", license: "Titillium-Web-OFL.txt" }
    ];
    // Bädda in typsnitten så att en fristående SVG kan visas med webbprofilen.
    const embedded = await Promise.allSettled(fonts.map(async font => {
      const [asset, license] = await Promise.all([font.filename, font.license].map(filename =>
        fetch(new URL(`fonts/${filename}`, import.meta.url))));
      if (!asset.ok || !license.ok) throw new Error("Typsnittet eller dess licens kunde inte laddas.");
      const encoded = btoa(String.fromCharCode(...new Uint8Array(await asset.arrayBuffer())));
      return {
        rule: `@font-face{font-family:"${font.family}";font-weight:${font.weight};src:url(data:font/woff2;base64,${encoded}) format("woff2")}`,
        license: await license.text()
      };
    }));
    for (const result of embedded) {
      if (result.status !== "fulfilled") continue;
      svgNode(exported, "style", {}, result.value.rule);
      svgNode(exported, "metadata", {}, result.value.license);
    }
    const xml = new XMLSerializer().serializeToString(exported);
    if (!culture) return download(xml, "image/svg+xml;charset=utf-8", `RUS-${id}.svg`);
    const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }));
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = w * 2;
      canvas.height = exportHeight * 2;
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      const png = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      if (!png) throw new Error("PNG saknas");
      download(png, "image/png", `${config.title} - ${isMap ? "karta" : "diagram"}.png`);
    } catch (error) {
      console.error(error);
      exportStatus.textContent = "Bilden kunde inte sparas. Försök igen.";
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  render();
}

function renderCharts(root, config, data, geometry, id) {
  const overviewUrl = new URL(window.location.href);
  const slug = overviewUrl.searchParams.get("diagram");
  overviewUrl.searchParams.delete("diagram");
  overviewUrl.hash = "";
  const selected = config.charts.find(chart => chart.slug === slug);
  if (slug !== null && !selected) {
    const status = root.querySelector("[role=status]");
    status.textContent = "Diagrammet finns inte. ";
    link(status, "Visa alla diagram", overviewUrl);
    return;
  }

  if (selected) {
    document.title = `${selected.title} – RUS-indikatorer`;
  } else {
    root.replaceChildren();
    const header = add(root, "header");
    add(header, "h1", config.title);
    add(header, "p", [config.description, config.chartDescription].filter(Boolean).join(" "));
  }

  for (const chart of selected ? [selected] : config.charts) {
    const group = data.dimensions.Delomrade.indexOf(chart.group);
    const series = data.series.filter(row => row[1] === group).map(([code, , ...values]) => [code, ...values]);
    const dimensions = config.dimensions.slice(1).map(dim => ({ ...dim, default: chart.default }));
    const container = selected ? root : add(root, "section", "", "indicator-section");
    parsePage(container, { ...config, ...chart, dimensions, description: selected ? config.chartDescription : undefined },
      { ...data, series }, geometry, `${id}-${chart.slug}`, !selected);
    if (!selected) {
      const chartUrl = new URL(overviewUrl);
      chartUrl.searchParams.set("diagram", chart.slug);
      link(add(container.querySelector("footer"), "p", "", "metadata"), "Öppna diagrammet separat", chartUrl);
    }
  }
  if (!selected) setupEmbed(root, add(root, "footer"));
}

const root = document.querySelector("[data-indikator]");
try {
  const configs = await load(new URL("indikatorer.json" + new URL(import.meta.url).search, import.meta.url));
  const config = {
    ...configs[root.dataset.indikator],
    hideUnit: root.hasAttribute("data-hide-unit"),
    fixedValueAxis: root.hasAttribute("data-fixed-value-axis"),
    maxYears: Number(root.dataset.maxYears),
    seriesSwitch: root.hasAttribute("data-series-switch"),
    geographyComparison: root.hasAttribute("data-geography-comparison"),
    mapYearSlider: root.hasAttribute("data-map-year-slider")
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
      const { renderPowerBiPage } = await import("./powerbi.js?v=5");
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

import { download, formatValue, lineChart, svgNode } from "./diagram.js";
import { municipalityMap } from "./kommunkarta.js";

const compareDimension = "__compare";
const colors = ["#487629", "#346987", "#944b34", "#74508d", "#8a670d", "#236a65", "#945b80", "#514a96", "#446336", "#9d3e61", "#47647e"];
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
    ? data.years
    : [...new Set(data.rows.map(row => row[0]))].sort((a, b) => a - b);

  const dimensions = config.dimensions.map((dim, i) => {
    const categories = packed
      ? data.dimensions[dim.field]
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

  if (packed) {
    const positions = new Map(years.map((year, i) => [year, i]));
    const values = new Map(data.series.map(([code, ...series]) => {
      const parts = config.dimensions.map((dim, i) => data.dimensions[dim.field][series[i]]);
      return [JSON.stringify([code, ...parts]), series.at(-1)];
    }));
    const get = (year, code, parts) => values.get(JSON.stringify([code, ...parts]))?.[positions.get(year)];
    return { years, dimensions, get };
  }

  // Äldre datapaket kan ligga kvar i webbläsarens cache efter en publicering.
  const values = new Map(data.rows.map(row => [JSON.stringify(row.slice(0, -1)), row.at(-1)]));
  const get = (year, code, parts) => values.get(JSON.stringify([year, code, ...parts]));
  return { years, dimensions, get };
}

function categoryTitle(dim, name) {
  if (name === dim.total) return dim.totalLabel;
  return dim.labels?.[name] ?? name;
}

function makeSeries(data, config, controls, regions) {
  const { values, region, comparison } = controls;
  const { years, dimensions, get } = data;
  const compared = values.indexOf(compareDimension);
  const codes = comparison !== "none" && region !== "00" && compared < 0 ? [region, "00"] : [region];
  const parts = compared < 0 ? [values] : dimensions[compared].parts.map(part =>
    values.map((value, i) => i === compared ? part : value));
  const series = codes.flatMap(code => parts.map((part, i) => {
    const id = JSON.stringify([code, ...part]);
    const raw = new Map(years.map(year => [year, get(year, code, part)]));
    return {
      id,
      name: compared < 0 ? regions[code] : categoryTitle(dimensions[compared], part[compared]),
      region: code,
      part,
      raw,
      values: raw,
      color: compared < 0 && code === "00" ? "#F5C55C" : colors[i % colors.length],
      dash: compared < 0 && code === "00" ? "8 4" : dashes[i % dashes.length]
    };
  }));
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
  return {
    years: usingIndex ? present.filter(year => year >= baseYear) : present,
    series,
    unit: usingIndex ? `Index, ${baseYear} = 100` : config.unit,
    baseYear, hasMissingBase
  };
}

function parsePage(root, config, data, geometry) {
  const { regions } = data;
  const observations = readData(config, data);
  const { dimensions, get } = observations;
  const municipalityCodes = Object.keys(geometry?.features ?? {}).sort((a, b) => ordered(regions[a], regions[b]));
  const geoOptions = Object.keys(regions).sort((a, b) =>
    (b === config.region) - (a === config.region) || (b === "00") - (a === "00") || ordered(regions[a], regions[b])
  ).map(code => [code, regions[code]]);

  const state = {
    region: config.region,
    comparison: "none",
    values: dimensions.map(dim => dim.total ?? dim.parts[0]),
    pinnedYear: null,
    highlight: null,
    view: "trend"
  };
  let trend;
  let activeYear;
  const id = root.dataset.indikator.replace("/", "-");

  root.replaceChildren();
  const header = add(root, "header");
  add(header, "h1", config.title);
  add(header, "p", config.description);

  const controlPanel = add(root, "div", "", "controls");
  const geography = field(controlPanel, "Geografi", geoOptions, state.region, changeRegion);
  const dimensionFields = dimensions.map((dim, i) => {
    const options = dim.parts.map(part => [part, categoryTitle(dim, part)]);
    if (dim.compare) options.unshift([compareDimension, dim.compare]);
    if (dim.total) options.unshift([dim.total, dim.totalLabel]);
    return field(controlPanel, dim.label, options, state.values[i], value => {
      if (value === compareDimension) {
        state.values = state.values.map((current, position) =>
          current === compareDimension ? dimensions[position].total : current);
      }
      state.values[i] = value;
      filterChanged();
    });
  });
  const comparisonField = field(controlPanel, "Jämförelse med riket", [
    ["none", "Ingen jämförelse"], ["index", "Utveckling (index)"], ["level", "Nivå"]
  ], state.comparison, value => {
    state.comparison = value;
    filterChanged();
  });

  const toolbar = add(root, "div", "", "toolbar");
  const views = add(toolbar, "div", "", "view-switch");
  const trendButton = geometry && button(views, "Tidsserie", () => changeView("trend"), "toggle");
  const mapButton = geometry && button(views, "Karta", () => changeView("map"), "toggle");
  button(toolbar, "Återställ urval", () => {
    state.region = config.region;
    state.comparison = "none";
    state.values = dimensions.map(dim => dim.total ?? dim.parts[0]);
    state.view = "trend";
    filterChanged();
  });

  const selectionNote = add(root, "p", "", "selection-note");
  const visual = add(root, "div", "", "visual");
  const plotCard = add(visual, "section", "", "plot-card");
  const plotTitle = add(plotCard, "h2");
  const svg = svgNode(plotCard, "svg", { class: "chart", role: "img", "aria-label": "Statistik som tidsserie" });
  const empty = add(plotCard, "p", "Värden saknas för det här urvalet.", "selection-note");
  const mapSvg = geometry && svgNode(plotCard, "svg", {
    class: "map", role: "group", "aria-label": "Kommuner i Norrbottens län"
  });
  const updateMap = geometry && municipalityMap(mapSvg, geometry, changeRegion);
  const sidePanel = add(visual, "section", "", "panel");
  const yearField = field(sidePanel, "År", [], "", value => {
    state.pinnedYear = Number(value);
    displayYear(state.pinnedYear);
  });
  const mapScale = add(sidePanel, "div", "", "map-scale");
  add(mapScale, "span", "0");
  const maximum = add(mapScale, "span");
  const scroll = add(sidePanel, "div", "", "values-scroll");
  const table = add(scroll, "table");
  const caption = add(table, "caption");
  const rows = add(table, "tbody");
  const chart = lineChart(svg, (year, pin) => {
    if (pin) state.pinnedYear = year;
    displayYear(year);
  }, () => displayYear(state.pinnedYear ?? trend.years.at(-1)));

  const footer = add(root, "footer");
  const downloads = add(footer, "div", "", "downloads");
  const svgButton = button(downloads, "Ladda ned diagram (SVG)", exportChart);
  button(downloads, "Ladda ned valda data (CSV)", exportData);
  const updated = /^\d{4}-\d{2}-\d{2}$/.test(data.updated ?? "") ? data.updated : null;
  const meta = add(footer, "p", "", "metadata");
  meta.append("Källa: ");
  link(meta, config.source, config.sourceUrl);
  if (updated) meta.append(`. Senast uppdaterad ${updated}.`);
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

  if (window.parent !== window) {
    link(downloads, "Öppna i eget fönster", window.location.href);
    let lastHeight = 0;
    new ResizeObserver(() => {
      const height = Math.ceil(root.getBoundingClientRect().height);
      if (lastHeight !== height) {
        lastHeight = height;
        window.parent.postMessage({ type: "rus:height", height }, "*");
      }
    }).observe(root);
  }

  function changeRegion(code) {
    if (state.region === code && state.view === "map") code = config.region;
    state.region = code;
    filterChanged(state.view === "map");
  }

  function changeView(view) {
    state.view = view;
    state.pinnedYear = activeYear;
    render();
  }

  function filterChanged(keepYear = false) {
    state.highlight = null;
    if (!keepYear) state.pinnedYear = null;
    render();
  }

  function coordinatesForMap() {
    return state.values.map((value, i) => value === compareDimension ? dimensions[i].total : value);
  }

  function render() {
    const isMap = state.view === "map";
    const isComparingDimension = state.values.includes(compareDimension);
    geography.input.value = state.region;
    dimensionFields.forEach((f, i) => { f.input.value = state.values[i]; });
    comparisonField.wrapper.hidden = state.region === "00" || isComparingDimension || isMap || !regions["00"];
    comparisonField.input.value = state.comparison;
    if (geometry) {
      trendButton.setAttribute("aria-pressed", String(!isMap));
      mapButton.setAttribute("aria-pressed", String(isMap));
      mapSvg.toggleAttribute("hidden", !isMap);
    }
    const model = makeSeries(observations, config, state, regions);
    const mapParts = coordinatesForMap();
    const availableMapYears = observations.years.filter(year =>
      municipalityCodes.some(code => Number.isFinite(get(year, code, mapParts))));
    const years = isMap ? availableMapYears : model.years;
    activeYear = years.includes(state.pinnedYear) ? state.pinnedYear : years.at(-1);
    trend = model;
    setOptions(yearField.input, years.map(year => [year, String(year)]));
    yearField.input.disabled = years.length === 0;
    svg.toggleAttribute("hidden", isMap || years.length === 0);
    mapScale.hidden = !isMap;
    empty.hidden = years.length > 0;
    svgButton.disabled = years.length === 0;
    svgButton.textContent = isMap ? "Ladda ned karta (SVG)" : "Ladda ned diagram (SVG)";

    if (isMap) {
      plotTitle.textContent = `Kommuner i Norrbottens län · ${dimensions.map((dim, i) => categoryTitle(dim, mapParts[i])).join(" · ")}`;
      selectionNote.textContent = municipalityCodes.includes(state.region)
        ? `${regions[state.region]} vald. Öppna tidsserien för att se kommunens utveckling.`
        : "Välj en kommun på kartan eller i tabellen för att följa dess utveckling.";
    } else {
      const geoLabel = model.series.length === 2 && !isComparingDimension
        ? `${regions[state.region]} och riket` : regions[state.region];
      const categories = dimensions.map((dim, i) => state.values[i] === compareDimension
        ? dim.compare : categoryTitle(dim, state.values[i]));
      plotTitle.textContent = [geoLabel, ...categories].join(" · ");
      selectionNote.textContent = model.hasMissingBase
        ? "Index saknar gemensamt startår med positiva värden. Diagrammet visar nivåer."
        : model.baseYear !== undefined ? `Båda serierna sätts till 100 år ${model.baseYear}, sitt första gemensamma år med positiva värden.` : "";
      if (years.length) chart.render({ ...trend, year: activeYear, selected: state.highlight });
    }
    selectionNote.hidden = !selectionNote.textContent;
    displayYear(activeYear, true);
  }

  function displayYear(year, force = false) {
    if (!force && (year === activeYear || state.view === "map" && !yearField.input.querySelector(`option[value="${year}"]`))) return;
    activeYear = year;
    yearField.input.value = year ?? "";
    if (!year) {
      table.hidden = true;
      return;
    }
    table.hidden = false;
    const isMap = state.view === "map";
    caption.textContent = `${year} · ${isMap ? config.unit : trend.unit}`;
    const focused = document.activeElement?.dataset?.series;
    const mapParts = coordinatesForMap();
    const mapValues = isMap ? Object.fromEntries(municipalityCodes.map(code => [code, get(year, code, mapParts)])) : {};
    const items = isMap
      ? municipalityCodes.map(code => ({ id: code, name: regions[code], value: mapValues[code] }))
      : trend.series.map(line => ({ ...line, value: line.values.get(year) }));
    if (isMap) {
      maximum.textContent = formatValue(updateMap({ year, regions, values: mapValues, active: state.region, unit: config.unit }));
    } else {
      chart.focus(year);
    }
    items.sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity) || ordered(a.name, b.name));
    rows.replaceChildren();
    for (const item of items) {
      const row = add(rows, "tr");
      const heading = add(row, "th");
      heading.scope = "row";
      const choice = button(heading, "", () => {
        if (isMap) changeRegion(item.id);
        else {
          state.highlight = state.highlight === item.id ? null : item.id;
          state.pinnedYear = activeYear;
          render();
        }
      }, "series-button");
      choice.dataset.series = item.id;
      choice.setAttribute("aria-pressed", String(item.id === (isMap ? state.region : state.highlight)));
      if (item.color) {
        const swatch = add(choice, "span", "", `swatch${item.dash === "none" ? "" : " dashed"}`);
        swatch.style.setProperty("--swatch", item.color);
        swatch.setAttribute("aria-hidden", "true");
      }
      add(choice, "span", item.name);
      add(row, "td", formatValue(item.value));
      if (focused === item.id) choice.focus({ preventScroll: true });
    }
  }

  function exportData() {
    const isMap = state.view === "map";
    const indexed = trend.baseYear !== undefined && !isMap;
    const header = ["År", "Regionkod", "Region", ...dimensions.map(dim => dim.label), config.unit];
    if (indexed) header.push(trend.unit);
    const records = [header];
    if (isMap) {
      const parts = coordinatesForMap();
      for (const code of municipalityCodes) {
        records.push([activeYear, code, regions[code],
          ...parts.map((part, i) => categoryTitle(dimensions[i], part)), get(activeYear, code, parts)]);
      }
    } else {
      for (const year of trend.years) {
        for (const line of trend.series) {
          const record = [year, line.region, regions[line.region],
            ...line.part.map((part, i) => categoryTitle(dimensions[i], part)), line.raw.get(year)];
          if (indexed) record.push(line.values.get(year));
          records.push(record);
        }
      }
    }
    const csv = records.map(record => record.map(value => {
      const str = typeof value === "number" ? String(value).replace(".", ",") : String(value ?? "");
      return `"${str.replaceAll('"', '""')}"`;
    }).join(";")).join("\r\n");
    download("\uFEFF" + csv, "text/csv;charset=utf-8", `RUS-${id}.csv`);
  }

  function exportChart() {
    const isMap = state.view === "map";
    const original = isMap ? mapSvg : svg;
    const w = Math.max(790, Math.round(original.getBoundingClientRect().width));
    const h = Math.round(original.getBoundingClientRect().height);
    const exported = document.createElementNS(svg.namespaceURI, "svg");
    const exportHeight = h + 75 + (isMap ? 26 : trend.series.length * 22);
    exported.setAttribute("font-family", "Segoe UI, Arial, sans-serif");
    exported.setAttribute("viewBox", `0 0 ${w} ${exportHeight}`);
    exported.setAttribute("width", w);
    exported.setAttribute("height", exportHeight);
    svgNode(exported, "rect", { width: w, height: exportHeight, fill: "#fff" });
    svgNode(exported, "text", { x: 16, y: 25, "font-size": 17, "font-weight": 650 }, config.title);
    svgNode(exported, "text", { x: 16, y: 46, "font-size": 13 }, plotTitle.textContent);
    const figure = original.cloneNode(true);
    figure.setAttribute("x", 0);
    figure.setAttribute("y", 55);
    figure.setAttribute("width", w);
    figure.setAttribute("height", h);
    exported.append(figure);
    if (isMap) {
      svgNode(exported, "text", { x: 16, y: h + 70, "font-size": 13 },
        `${activeYear} · ${config.unit} · Skala 0–${maximum.textContent} · Kartunderlag SCB, RegSO 2025`);
    } else {
      trend.series.forEach((line, i) => {
        const y = h + 69 + i * 22;
        svgNode(exported, "line", {
          x1: 16, y1: y - 4, x2: 36, y2: y - 4, stroke: line.color, "stroke-width": 3,
          "stroke-dasharray": line.dash
        });
        svgNode(exported, "text", { x: 44, y, "font-size": 13 }, line.name);
      });
    }
    svgNode(exported, "text", { x: 16, y: exportHeight - 8, "font-size": 12 },
      `Källa: ${config.source}${updated ? ` · Senast uppdaterad ${updated}` : ""}`);
    download(new XMLSerializer().serializeToString(exported), "image/svg+xml;charset=utf-8", `RUS-${id}.svg`);
  }

  render();
}

const root = document.querySelector("[data-indikator]");
try {
  const [configs, data] = await Promise.all([
    load(new URL("indikatorer.json", import.meta.url)), load(new URL("data.json", document.baseURI))
  ]);
  const config = configs[root.dataset.indikator];
  const geometry = config.map ? await load(new URL(config.map, import.meta.url)) : null;
  parsePage(root, config, data, geometry);
} catch (error) {
  root.replaceChildren();
  add(root, "p", "Statistiken kunde inte laddas. Ladda om sidan för att försöka igen.").setAttribute("role", "alert");
  console.error(error);
}

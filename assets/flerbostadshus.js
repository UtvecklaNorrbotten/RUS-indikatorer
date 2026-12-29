import { comparisonMenu, geographyColor } from "./jamforelse.js?v=1";
import {specialControls} from "./export.js?v=rus48";
import {yearRange,filename,chartPng} from "./standard.js?v=rus48";
import { download, formatValue, profile, svgNode } from "./diagram.js?v=rus48";

const root = document.querySelector("[data-indikator]");
const add = (parent, tag, text = "", cls = "") => {
  const node = document.createElement(tag);
  node.textContent = text;
  if (cls) node.className = cls;
  parent.append(node);
  return node;
};
async function load(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}
try {
  const [configs, data] = await Promise.all([
    load(new URL("indikatorer.json?v=10", import.meta.url)), load("data.json")
  ]);
  const config = configs["4.4/3"];
  if (data.version !== 2 || data.dataset !== config.dataset) throw new Error("Fel dataset");
  const measures = data.dimensions.Matt;
  const values = new Map(data.series.map(([code, measure, values]) => [`${code}:${measure}`, values]));
  const get = (code, measure, year) => values.get(`${code}:${measures.indexOf(measure)}`)?.[data.years.indexOf(year)];
  const state = { region: "", reference: "", year: 2023, measure: "kWh per kvadratmeter" };
  const unit = () => config.dimensions[0].units[state.measure];
  root.replaceChildren();
  const header = add(root, "header");
  add(header, "h1", config.title);
  add(header, "p", config.description);
  const controls = add(root, "div", "", "controls");
  const field = (label, entries, value, changed) => {
    const wrapper = add(controls, "label", "", "field");
    add(wrapper, "span", label);
    const select = add(wrapper, "select");
    for (const [key, name] of entries) select.add(new Option(name, key));
    select.value = value;
    select.addEventListener("change", () => { changed(select.value); render(); });
    return select;
  };

  field("Mått", measures.map(m => [m, m]), state.measure, m => { state.measure = m; });
  const regions = Object.entries(data.regions).sort((a,b) => a[1].localeCompare(b[1],"sv"));
  field("Geografi", [["","Alla geografier"], ...regions], "", code => { state.region = code; });
  const comparison = field("Jämför med", [], "", code => { state.reference = code; });
  const note = add(root, "p", "", "selection-note");
  const plot = add(root, "section", "", "plot-card");
  const plotHeader = add(plot, "div", "", "plot-header");
  const title = add(plotHeader, "h2");
  const svg = svgNode(plot, "svg", { class: "chart", role: "img", "aria-label": "Länsjämförelse" });
  let bars;
  function drawBars() {
    if (!bars) return;
    const width = svg.getBoundingClientRect().width;
    if (width < 100) return;
    const mobile = width < 650;
    const spacing = mobile ? 48 : 32;
    const left = mobile ? 12 : 175;
    const right = width - 70;
    const top = 35;
    const height = top + spacing * bars.length + 38;
    const maxValue = Math.max(1, ...data.years.flatMap(year => regions.map(([code]) => get(code,state.measure,year))).filter(Number.isFinite));
    const rough = maxValue / 4;
    const magnitude = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map(x => x * magnitude).find(x => x >= rough);
    const max = Math.ceil(maxValue / step) * step;
    const x = value => left + value / max * (right - left);
    svg.style.height = `${height}px`;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("font-family", profile.bodyFont);
    svg.setAttribute("font-size", mobile ? "13" : "15");
    svg.replaceChildren();
    svgNode(svg, "rect", { width, height, fill: profile.white });
    svgNode(svg, "title", {}, `${config.title}, ${state.year}, ${unit()}. Norrbotten i mörkgrönt, riket i gult.`);
    svgNode(svg, "text", { x: left, y: 18, fill: profile.ink }, unit());
    for (let tick = 0; tick <= max; tick += step) {
      svgNode(svg, "line", { x1: x(tick), x2: x(tick), y1: top, y2: height - 30, stroke: profile.lightGray });
      svgNode(svg, "text", { x: x(tick), y: height - 9, "text-anchor": "middle", fill: profile.ink }, formatValue(tick));
    }
    bars.forEach((item, i) => {
      const y = top + i * spacing;
      const group = svgNode(svg, "g", { tabindex: 0, role: "img", "aria-label": `${item.name}: ${formatValue(item.value)} ${unit()}` });
      svgNode(group, "title", {}, `${item.name}: ${formatValue(item.value)} ${unit()}`);
      svgNode(group, "text", { x: mobile ? left : left - 9, y: y + (mobile ? 13 : 18), "text-anchor": mobile ? "start" : "end", fill: profile.ink, "font-weight": item.code === "25" ? 600 : 300 }, item.name);
      if (Number.isFinite(item.value)) {
        svgNode(group, "rect", { x: left, y: y + (mobile ? 20 : 5), width: x(item.value) - left, height: 13,
          fill: state.region ? geographyColor(item.code,state.reference,profile) : item.code === "00" ? profile.orange : item.code === "25" ? profile.green : profile.lightGreen });
      }
      svgNode(group, "text", { x: Number.isFinite(item.value) ? x(item.value) + 5 : left + 5, y: y + (mobile ? 31 : 17), fill: profile.ink }, formatValue(item.value));
    });
  }
  new ResizeObserver(drawBars).observe(svg);
  document.fonts.ready.then(drawBars);
  yearRange(root,data.years,state.year,y => { state.year=y; render(); });
  const panel = add(root, "section", "", "data-grid");
  const toolbar=add(header,"div","","toolbar");
  const views=add(toolbar,"div","","view-switch");
  const refresh=specialControls(toolbar,views,controls,panel,config.title,render,
    canvas=>chartPng(canvas,[svg],config.title,title.textContent,"Källa: "+config.source.split(",")[0]+
      (data.updated?". Senast uppdaterad "+data.updated:""),[],profile),
    ()=>exportCsv(false),()=>exportCsv(true));
  const table = add(panel, "table");
  const caption = add(table, "caption");
  const head = add(add(table, "thead"), "tr");
  add(head, "th", "Län").scope = "col";
  const valueHeading = add(head, "th");
  valueHeading.scope = "col";
  const rows = add(table, "tbody");
  const footer = add(root, "footer");
  add(footer, "p", config.note, "metadata");
  const link = add(add(footer, "p", "Källa: ", "metadata"), "a", config.source);
  if (data.updated) link.parentNode.append(". Senast uppdaterad " + data.updated + ".");
  link.href = config.sourceUrl;
  link.target = "_blank";
  link.rel = "noopener";
  let items;
  function render() {
    state.reference = comparisonMenu(comparison,data.regions,state.region,state.reference,code =>
      Boolean(state.region) && Number.isFinite(get(code,state.measure,state.year)));
    comparison.parentElement.hidden = !state.region || comparison.options.length < 2;
    refresh();
    plot.hidden=!panel.hidden;
    items = regions.filter(([code]) => !state.region || [state.region,state.reference].includes(code)).map(([code, name]) => ({ code, name, value: get(code, state.measure, state.year) }))
      .sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity) || a.name.localeCompare(b.name, "sv"));
    title.textContent = `${state.region ? items.map(i => i.name).join(" och ") : "Län och riket"}, ${state.year}, ${unit()}`;
    note.textContent = state.year === 2023
      ? "2023 är en modellskattning utifrån 2022 års undersökning."
      : "2024 bygger på en ny undersökning med ändrat urval. Skillnader mot 2023 påverkas även av metodändringen.";
    bars = items;
    if(panel.hidden) drawBars();
    caption.textContent = `${state.year}, Faktisk användning, ${unit()}`;
    valueHeading.textContent = unit();
    rows.replaceChildren();
    for (const item of items) {
      const row = add(rows, "tr");
      if (item.code === "25") row.style.fontWeight = "600";
      add(row, "th", item.name).scope = "row";
      const cell = add(row, "td", formatValue(item.value));
      cell.dataset.value = item.value ?? "";
    }
    window.parent.postMessage({ type: "rus:height", height: document.documentElement.scrollHeight }, "*");
  }
  function exportCsv(all) {
    const records=[["År","Regionkod","Region","Mått","Enhet","Värde","Underlag"]];
    for (const y of all ? data.years : [state.year])
      for (const m of all ? measures : [state.measure])
        for (const item of all ? regions.map(([code,name]) => ({code,name})) : items) records.push([y,item.code,item.name,m,config.dimensions[0].units[m],get(item.code,m,y),
          y===2023?"Modellskattning från 2022":"Enkätundersökning, ändrat urval"]);
    const csv=records.map(row=>row.map(value=>'"'+String(typeof value==="number"?String(value).replace(".",","):value??"").replaceAll('"','""')+'"').join(";")).join("\r\n");
    download("\uFEFF"+csv,"text/csv;charset=utf-8",filename(config.title,all?"alla data":"valda data","csv"));
  }
  new ResizeObserver(() => window.parent.postMessage({ type: "rus:height", height: document.documentElement.scrollHeight }, "*")).observe(root);
  render();
} catch (error) {
  const status = root.querySelector("[role=status]") ?? add(root, "p");
  status.textContent = "Statistiken kunde inte laddas. Ladda om sidan för att försöka igen.";
  status.setAttribute("role", "alert");
  console.error(error);
}

const svgNamespace = "http://www.w3.org/2000/svg";
const numberFormat = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 2 });

export function formatValue(value) {
  if (!Number.isFinite(value)) return "Saknas";
  if (value > 0 && value < 0.01) return value.toLocaleString("sv-SE", { maximumSignificantDigits: 2 });
  return numberFormat.format(value);
}

export function svgNode(parent, tag, attributes = {}, text = "") {
  const node = document.createElementNS(svgNamespace, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text) node.textContent = text;
  parent.append(node);
  return node;
}

function yAxis(maximum) {
  const interval = (maximum || 1) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(interval));
  const step = ([1, 2, 2.5, 5, 10].find(factor => factor * magnitude >= interval)) * magnitude;
  const bound = Math.floor(maximum / step) + 1;
  return { max: bound * step, ticks: Array.from({ length: bound + 1 }, (_, i) => i * step) };
}

function yearTicks(years, scale, minimumGap) {
  const ticks = [years[0]];
  const end = years.at(-1);
  for (const year of years.slice(1, -1)) {
    if (scale(year) - scale(ticks.at(-1)) >= minimumGap &&
        scale(end) - scale(year) >= minimumGap) ticks.push(year);
  }
  if (end !== ticks[0]) ticks.push(end);
  return ticks;
}

export function lineChart(svg, onYear, onLeave) {
  let model;
  let focusLayer;
  let scales;
  const observer = new ResizeObserver(draw);
  observer.observe(svg);

  svg.addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") pointYear(e);
  });
  svg.addEventListener("click", e => pointYear(e, true));
  svg.addEventListener("pointerleave", onLeave);

  function pointYear(event, pin = false) {
    if (!scales) return;
    const rect = svg.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (x < scales.left - 10 || x > scales.right + 10 || y < scales.top || y > scales.bottom) {
      if (!pin) onLeave();
      return;
    }
    const nearest = model.years.reduce((best, year) =>
      Math.abs(scales.x(year) - x) < Math.abs(scales.x(best) - x) ? year : best);
    onYear(nearest, pin);
  }

  function draw() {
    const { width, height } = svg.getBoundingClientRect();
    if (!model || width < 100 || height < 100) return;
    const { years, series, unit, selected } = model;
    svg.replaceChildren();
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("font-family", "Segoe UI, Arial, sans-serif");
    svgNode(svg, "rect", { width, height, fill: "#fff" });
    svgNode(svg, "title", {}, `Tidsserie. ${unit}`);

    const top = 36;
    const bottom = height - 33;
    const right = width - 25;
    const maximum = Math.max(0, ...series.flatMap(line =>
      years.map(year => line.values.get(year)).filter(Number.isFinite)));
    const axis = yAxis(maximum);
    const left = Math.max(45, formatValue(axis.max).length * 7.5 + 15);
    const first = years[0];
    const last = years.at(-1);
    const x = year => last === first ? (right + left) / 2 : left + (year - first) / (last - first) * (right - left);
    const y = value => bottom - value / axis.max * (bottom - top);
    scales = { x, y, top, bottom, left, right };

    const labels = svgNode(svg, "g", { fill: "#545a50", "font-size": 13 });
    svgNode(labels, "text", { x: 8, y: 17, "font-weight": 600 }, unit);
    for (const tick of axis.ticks) {
      const row = y(tick);
      svgNode(labels, "line", {
        x1: left, y1: row, x2: right, y2: row, stroke: tick === 0 ? "#a4ad9e" : "#e5e9e2"
      });
      svgNode(labels, "text", { x: left - 9, y: row + 4, "text-anchor": "end" }, formatValue(tick));
    }
    for (const year of yearTicks(years, x, 48)) {
      svgNode(labels, "text", { x: x(year), y: height - 9, "text-anchor": "middle" }, String(year));
    }

    const ordered = [...series].sort((a, b) => Number(a.id === selected) - Number(b.id === selected));
    for (const line of ordered) {
      const group = svgNode(svg, "g", { opacity: selected && selected !== line.id ? 0.18 : 1 });
      const segments = [];
      let penDown = false;
      for (const year of years) {
        const value = line.values.get(year);
        if (!Number.isFinite(value)) {
          penDown = false;
          continue;
        }
        segments.push(`${penDown ? "L" : "M"}${x(year)},${y(value)}`);
        penDown = true;
        svgNode(group, "circle", { cx: x(year), cy: y(value), r: 2.7, fill: line.color });
      }
      svgNode(group, "path", {
        d: segments.join(" "), fill: "none", stroke: line.color,
        "stroke-width": selected === line.id ? 3.8 : 2.8,
        "stroke-linecap": "round", "stroke-linejoin": "round", "stroke-dasharray": line.dash
      });
    }
    focusLayer = svgNode(svg, "g", { "aria-hidden": "true", "pointer-events": "none" });
    focus(model.year);
  }

  function focus(year) {
    model.year = year;
    if (!focusLayer || !scales) return;
    const { x, y, top, bottom } = scales;
    focusLayer.replaceChildren();
    if (!model.years.includes(year)) return;
    svgNode(focusLayer, "line", {
      x1: x(year), x2: x(year), y1: top, y2: bottom,
      stroke: "#7b8675", "stroke-dasharray": "4 4"
    });
    for (const line of model.series) {
      const value = line.values.get(year);
      if (Number.isFinite(value)) {
        svgNode(focusLayer, "circle", {
          cx: x(year), cy: y(value), r: 5, fill: line.color,
          stroke: "#fff", "stroke-width": 1.6,
          opacity: model.selected && model.selected !== line.id ? 0.28 : 1
        });
      }
    }
  }

  return {
    render(nextModel) { model = nextModel; draw(); },
    focus
  };
}

export function download(contents, type, filename) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

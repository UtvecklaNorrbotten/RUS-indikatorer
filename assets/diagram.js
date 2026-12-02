const svgNamespace = "http://www.w3.org/2000/svg";
const numberFormat = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 2 });

const rootStyle = getComputedStyle(document.documentElement);
const variable = name => rootStyle.getPropertyValue(`--${name}`).trim();

export const profile = {
  bodyFont: variable("body-font"),
  headingFont: variable("heading-font"),
  black: variable("black"),
  ink: variable("ink"),
  lightGray: variable("light-gray"),
  white: variable("white"),
  green: variable("green"),
  lightGreen: variable("light-green"),
  paleGreen: variable("pale-green"),
  orange: variable("orange")
};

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

function yAxis(maximum, integerTicks) {
  const interval = Math.max(integerTicks ? 1 : 0, (maximum || 1) / 4);
  const magnitude = 10 ** Math.floor(Math.log10(interval));
  const step = [1, 2, 2.5, 5, 10].map(factor => factor * magnitude)
    .find(step => step >= interval && (!integerTicks || Number.isInteger(step)));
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
  document.fonts.ready.then(draw);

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
    const { years, series, unit, selected, valueLabels, quarter, seriesBreaks = [] } = model;
    svg.replaceChildren();
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("font-family", profile.bodyFont);
    svg.setAttribute("font-weight", 300);
    svgNode(svg, "rect", { width, height, fill: profile.white });
    svgNode(svg, "title", {}, `Tidsserie. ${unit}`);

    const fontSize = parseFloat(getComputedStyle(svg).fontSize);
    const top = fontSize + 19;
    const bottom = height - fontSize - 20;
    const maximum = Math.max(0, ...series.flatMap(line => years.map(year => {
      const value = line.values.get(year);
      return Number.isFinite(value) ? value + (line.margins?.get(year) ?? 0) : 0;
    })));
    const valueTicks = valueLabels && Object.keys(valueLabels).map(Number).sort((a, b) => a - b);
    const axis = valueTicks ? { min: valueTicks[0] - 0.3, max: valueTicks.at(-1) + 0.3, ticks: valueTicks }
      : { min: 0, ...yAxis(maximum, model.integerTicks) };
    const tickLabel = tick => valueLabels?.[tick] ?? formatValue(tick);
    const labels = svgNode(svg, "g", { fill: profile.ink, "font-size": fontSize });
    const textWidth = svgNode(labels, "text");
    const tickWidths = axis.ticks.map(tick => {
      textWidth.textContent = tickLabel(tick);
      return textWidth.getComputedTextLength();
    });
    const periodLabel = period => quarter ? period.replace("K", " K") : String(period);
    textWidth.textContent = periodLabel(years.at(-1));
    const yearWidth = textWidth.getComputedTextLength();
    textWidth.remove();
    const left = Math.max(45, ...tickWidths.map(tickWidth => tickWidth + 18));
    const right = width - Math.max(25, yearWidth / 2 + 5);
    const position = period => {
      if (!quarter) return period;
      const [year, quarterOfYear] = period.split("K").map(Number);
      return year * 4 + quarterOfYear;
    };
    const first = position(years[0]);
    const last = position(years.at(-1));
    const x = year => last === first ? (right + left) / 2 : left + (position(year) - first) / (last - first) * (right - left);
    const y = value => bottom - (value - axis.min) / (axis.max - axis.min) * (bottom - top);
    scales = { x, y, top, bottom, left, right };

    svgNode(labels, "text", {
      x: 8, y: fontSize + 2, "font-family": profile.headingFont, "font-weight": 700
    }, unit);
    for (const tick of axis.ticks) {
      const row = y(tick);
      svgNode(labels, "line", {
        x1: left, y1: row, x2: right, y2: row, stroke: tick === 0 ? profile.ink : profile.lightGray,
        "stroke-opacity": tick === 0 ? 0.32 : 1
      });
      svgNode(labels, "text", { x: left - 9, y: row + fontSize / 3, "text-anchor": "end" }, tickLabel(tick));
    }
    for (const year of yearTicks(years, x, Math.max(48, yearWidth + 12))) {
      svgNode(labels, "text", { x: x(year), y: height - 9, "text-anchor": "middle" }, periodLabel(year));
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
        if (seriesBreaks.includes(year)) penDown = false;
        segments.push(`${penDown ? "L" : "M"}${x(year)},${y(value)}`);
        penDown = true;
        const margin = line.margins?.get(year);
        if (Number.isFinite(margin)) {
          const center = x(year);
          const upper = y(value + margin);
          const lower = y(Math.max(axis.min, value - margin));
          svgNode(group, "path", {
            d: `M${center - 3},${upper}h6 M${center},${upper}V${lower} M${center - 3},${lower}h6`,
            stroke: line.color, "stroke-width": 1.4, "stroke-opacity": 0.75, fill: "none"
          });
        }
        svgNode(group, "circle", { cx: x(year), cy: y(value), r: 2.7, fill: line.color });
      }
      if (!valueLabels) svgNode(group, "path", {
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
      stroke: profile.ink, "stroke-opacity": 0.55, "stroke-dasharray": "4 4"
    });
    for (const line of model.series) {
      const value = line.values.get(year);
      if (Number.isFinite(value)) {
        svgNode(focusLayer, "circle", {
          cx: x(year), cy: y(value), r: 5, fill: line.color,
          stroke: profile.white, "stroke-width": 1.6,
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

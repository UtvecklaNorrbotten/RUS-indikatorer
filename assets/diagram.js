import { lineWidth } from "./linjer.js?v=rus48";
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

function valueAxis(maximum, integerTicks, minimum = 0, intervals = 4) {
  const interval = Math.max(integerTicks ? 1 : 0, ((maximum - minimum) || 1) / intervals);
  const magnitude = 10 ** Math.floor(Math.log10(interval));
  const step = [1, 2, 2.5, 5, 10].map(factor => factor * magnitude)
    .find(step => step >= interval && (!integerTicks || Number.isInteger(step)));
  const first = Math.floor(minimum / step);
  const last = Math.floor(maximum / step) + 1;
  return { min: first * step, max: last * step, ticks: Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step) };
}

export function datasetValueAxis(values, intervals, zeroBaseline) {
  let minimum = Infinity;
  let maximum = -Infinity;
  for (const value of values) {
    if (!Number.isFinite(value)) continue;
    minimum = Math.min(minimum, value);
    maximum = Math.max(maximum, value);
  }
  if (minimum === Infinity) return undefined;

  const padding = maximum === minimum ? Math.max(Math.abs(maximum) * 0.04, 0.5)
    : (maximum - minimum) * 0.04;
  const min = zeroBaseline ? 0 : minimum >= 0 ? Math.max(0, minimum - padding) : minimum - padding;
  const max = maximum + padding;
  const { ticks } = valueAxis(max, false, min, intervals);
  return { min, max, ticks: ticks.filter(tick => tick >= min && tick <= max) };
}

// Kvartalsserier kan även ha ett eller två kvartal mellan etiketterna.
export function timeSteps(span, quarterly = false) {
  const steps = quarterly ? [1, 2] : [];
  for (let unit = quarterly ? 4 : 1; steps.at(-1) == null || steps.at(-1) <= span; unit *= 10) {
    steps.push(unit, 2 * unit, 5 * unit);
  }
  return steps;
}

// Förankra steget i sista perioden. Första datapunkten finns kvar även utan etikett.
function yearTicks(years, scale, minimumGap, position = Number) {
  if (years.length < 2) return years;
  const end = years.at(-1);
  const span = position(end) - position(years[0]);
  const width = scale(end) - scale(years[0]);
  if (width <= 0 || !span) return [end];
  const quarterly = typeof end === "string" && end.includes("K");
  const steps = timeSteps(span, quarterly);
  const step = steps.find(n => n * width >= minimumGap * span) ?? steps.at(-1);
  // En tidsaxel kan omfatta år utan mätvärden, exempelvis utsläpp före 2020.
  const ticks = [];
  for (let offset = 0; offset <= span; offset += step) {
    const n = position(end) - offset;
    ticks.push(quarterly
      ? Math.floor((n - 1) / 4) + "K" + ((n - 1) % 4 + 1) : n);
  }
  return ticks.reverse();
}

export function groupedBarChart(svg) {
  let model;
  new ResizeObserver(draw).observe(svg);
  document.fonts.ready.then(draw);

  function draw() {
    const { width } = svg.getBoundingClientRect();
    if (!model || width < 100) return;
    if (model.points) return model.draw(svg,width,model);
    const { groups, legend, unit } = model;
    const stackedLabels = width < 550 || groups.some(g => g.name.length * 8 > width / 2);
    const spacing = stackedLabels ? 53 : 36;
    const fontSize = Math.min(15, parseFloat(getComputedStyle(svg).fontSize));
    const top = 60;
    const height = top + groups.length * spacing + 27;
    svg.style.height = `${height}px`;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("font-family", profile.bodyFont);
    svg.setAttribute("font-weight", 300);
    svg.replaceChildren();
    svgNode(svg, "rect", { width, height, fill: profile.white });
    svgNode(svg, "title", {}, `Grupperat stapeldiagram. ${unit}`);

    const colors = [profile.green, profile.orange];
    const labels = svgNode(svg, "g", { fill: profile.ink, "font-size": fontSize });
    svgNode(labels, "text", { x: 8, y: 17, "font-weight": 600 }, unit);
    let legendX = 8;
    for (const [index, label] of legend.entries()) {
      svgNode(labels, "rect", { x: legendX, y: 30, width: 14, height: 10, fill: colors[index] });
      const name = svgNode(labels, "text", { x: legendX + 19, y: 40 }, label);
      legendX += 37 + name.getComputedTextLength();
    }
    const testLabel = svgNode(labels, "text");
    const widestLabel = Math.max(...groups.map(group => {
      testLabel.textContent = group.name;
      return testLabel.getComputedTextLength();
    }));
    const largest = Math.max(0, ...groups.flatMap(group => group.values.filter(Number.isFinite)));
    const axis = valueAxis(largest, true, 0, width < 380 ? 3 : 4);
    testLabel.textContent = formatValue(axis.max);
    const right = width - Math.max(15, testLabel.getComputedTextLength() / 2 + 5);
    testLabel.remove();
    const left = stackedLabels ? 9 : Math.ceil(widestLabel) + 18;
    const x = value => left + value / axis.max * (right - left);
    const bottom = top + groups.length * spacing;
    for (const tick of axis.ticks) {
      const position = x(tick);
      svgNode(labels, "line", {
        x1: position, y1: top - 8, x2: position, y2: bottom,
        stroke: profile.lightGray
      });
      svgNode(labels, "text", { x: position, y: bottom + 18, "text-anchor": "middle" }, formatValue(tick));
    }

    for (const [index, group] of groups.entries()) {
      const y = top + index * spacing;
      if (stackedLabels) {
        svgNode(labels, "rect", { x: 0, y: y - 9, width, height: 21, fill: profile.white });
      }
      svgNode(labels, "text", {
        x: stackedLabels ? 8 : left - 8,
        y: y + (stackedLabels ? 7 : 20),
        "text-anchor": stackedLabels ? "start" : "end"
      }, group.name);
      const labelNode = labels.lastElementChild;
      if (stackedLabels && labelNode.getComputedTextLength() > width - 16) {
        labelNode.setAttribute("textLength", width - 16);
        labelNode.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
      for (const [position, value] of group.values.entries()) {
        const label = `${group.name}, ${legend[position]}: ${formatValue(value)}`;
        const row = y + (stackedLabels ? 15 : 4) + position * 13;
        const mark = Number.isFinite(value)
          ? svgNode(svg, "rect", { x: left, y: row, width: Math.max(1, x(value) - left), height: 10, fill: colors[position] })
          : svgNode(labels, "text", { x: left + 3, y: row + 9 }, "–");
        svgNode(mark, "title", {}, label);
      }
    }
  }

  return { render(next) { model = next; draw(); } };
}

export function groupedColumnChart(svg, onYear, onLeave) {
  const palette = ["#118DFF", "#12239E", "#E66C37", "#6B007B", "#E044A7", "#744EC2", "#D9B300", "#D64550"];
  let model;
  new ResizeObserver(draw).observe(svg);
  document.fonts.ready.then(draw);

  function inspect(event, pin = false) {
    const year = Number(event.target.closest("[data-year]")?.dataset.year);
    if (model?.years.includes(year)) onYear(year, pin);
  }
  svg.addEventListener("pointermove", event => inspect(event));
  svg.addEventListener("pointerleave", onLeave);
  svg.addEventListener("click", event => inspect(event, true));

  function draw() {
    const { width, height } = svg.getBoundingClientRect();
    if (!model || width < 100 || height < 100) return;
    const { years, series, unit, selected } = model;
    const fontSize = Math.min(15, parseFloat(getComputedStyle(svg).fontSize));
    const max = Math.max(0, ...series.flatMap(line => [...line.values.values()].filter(Number.isFinite)));
    const axis = model.fixedAxis ?? valueAxis(max, false, 0, 5);
    const left = 39;
    const right = width - 8;
    const step = (right - left) / series.length;
    const slot = Math.min(42, step * 0.88 / years.length);
    const maxLegendColumns = Math.max(1, Math.floor((right - left) / 58));
    const legendColumns = Math.min(years.length, maxLegendColumns);
    const legendRows = Math.ceil(years.length / legendColumns);
    const top = 29 + legendRows * 20;
    const bottom = height - fontSize * 2 - 20;
    const y = value => bottom - value * (bottom - top) / axis.max;

    svg.replaceChildren();
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("font-family", profile.bodyFont);
    svg.setAttribute("font-weight", 300);
    svgNode(svg, "rect", { width, height, fill: profile.white });
    svgNode(svg, "title", {}, `Grupperat stapeldiagram. ${unit}`);
    const labels = svgNode(svg, "g", { fill: profile.ink, "font-size": fontSize });
    svgNode(labels, "text", {
      x: 8, y: fontSize + 2, "font-family": profile.headingFont, "font-weight": 700
    }, unit);
    for (const [i, year] of years.entries()) {
      const row = Math.floor(i / legendColumns);
      const columns = Math.min(legendColumns, years.length - row * legendColumns);
      const x = (width - 54 * columns) / 2 + i % legendColumns * 54;
      const labelY = 26 + row * 20;
      svgNode(labels, "rect", { x, y: labelY, width: 10, height: 10, fill: palette[i % palette.length] });
      svgNode(labels, "text", { x: x + 14, y: labelY + 10 }, String(year));
    }

    for (const tick of axis.ticks) {
      const position = y(tick);
      svgNode(labels, "line", {
        x1: left, y1: position, x2: right, y2: position,
        stroke: tick === 0 ? profile.ink : profile.lightGray,
        "stroke-opacity": tick === 0 ? 0.32 : 1
      });
      svgNode(labels, "text", {
        x: left - 8, y: position + fontSize / 3, "text-anchor": "end"
      }, formatValue(tick));
    }

    const geographies = [];
    const compactValue = new Intl.NumberFormat("sv-SE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    for (const [group, line] of series.entries()) {
      const center = left + (group + 0.5) * step;
      const previous = geographies.at(-1);
      if (previous?.id === line.region) {
        previous.end = center;
      } else {
        geographies.push({ id: line.region, name: line.regionName.replace(/^Norrbottens län$/, "Norrbotten"),
          start: center, end: center });
      }
      if (line.category) svgNode(labels, "text", {
        x: center, y: bottom + fontSize + 3, "text-anchor": "middle"
      }, line.category);
      const marks = svgNode(svg, "g", { opacity: selected?.size && !selected.has(line.id) ? 0.23 : 1 });
      for (const [i, year] of years.entries()) {
        const value = line.values.get(year);
        if (!Number.isFinite(value)) continue;
        const gap = Math.min(2, slot / 3);
        const x = center + (i - years.length / 2) * slot + gap / 2;
        const barTop = Math.min(bottom - 1, y(value));
        const bar = svgNode(marks, "rect", {
          x, y: barTop, width: slot - gap, height: bottom - barTop,
          fill: palette[i % palette.length], "data-year": year
        });
        svgNode(bar, "title", {}, `${line.name}, ${year}: ${formatValue(value)}${model.baseYear == null ? " %" : ""}`);
        if (slot >= 16) svgNode(marks, "text", {
          x: x + (slot - gap) / 2, y: barTop - 5, "text-anchor": "middle",
          fill: profile.ink, "font-size": Math.min(fontSize, Math.max(9, slot / 1.9)), "pointer-events": "none"
        }, compactValue.format(value));
      }
    }
    for (const { name, start, end } of geographies) {
      const label = svgNode(labels, "text", {
        x: (start + end) / 2, y: height - 7, "text-anchor": "middle", "font-weight": 500
      }, name);
      const maximumWidth = end - start + step - 4;
      if (label.getComputedTextLength() > maximumWidth) {
        label.setAttribute("textLength", maximumWidth);
        label.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
    }
  }

  return { render(next) { model = next; draw(); } };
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
  // Embedded touch views can inspect the whole horizontal plot range without
  // synthesizing mouse clicks or depending on visible tick labels.
  svg.addEventListener("rus:inspect-year", event => {
    if (!scales || !model?.years.length || !Number.isFinite(event.detail?.clientX)) return;
    const rect = svg.getBoundingClientRect();
    const x = Math.max(scales.left, Math.min(scales.right, event.detail.clientX - rect.left));
    const nearest = model.years.reduce((best, year) =>
      Math.abs(scales.x(year) - x) < Math.abs(scales.x(best) - x) ? year : best);
    onYear(nearest, true);
  });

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
    const { years, series, unit, hideUnit, selected, valueLabels, quarter, schoolYear, seriesBreaks = [] } = model;
    svg.replaceChildren();
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("font-family", profile.bodyFont);
    svg.setAttribute("font-weight", 300);
    svgNode(svg, "rect", { width, height, fill: profile.white });
    svgNode(svg, "title", {}, hideUnit ? "Tidsserie" : `Tidsserie. ${unit}`);

    const fontSize = parseFloat(getComputedStyle(svg).fontSize);
    const top = fontSize + (hideUnit ? 0 : 19);
    const bottom = height - fontSize - 20;
    const maximum = Math.max(0, ...series.flatMap(line => years.map(year => {
      const value = line.values.get(year);
      return Number.isFinite(value) ? value + (line.margins?.get(year) ?? 0) : 0;
    })));
    const minimum = Math.min(model.lineAxisIntervals ? Infinity : 0, ...series.flatMap(line =>
      years.map(year => line.values.get(year)).filter(Number.isFinite)
    ));
    const valueTicks = valueLabels && Object.keys(valueLabels).map(Number).sort((a, b) => a - b);
    const axis = model.fixedAxis ?? (model.ranking
      ? { min: 1, max: 290, ticks: [1, 50, 100, 150, 200, 250, 290] }
      : valueTicks
        ? { min: valueTicks[0] - 0.3, max: valueTicks.at(-1) + 0.3, ticks: valueTicks }
        : valueAxis(maximum, model.integerTicks, minimum, model.lineAxisIntervals));
    const tickLabel = tick => valueLabels?.[tick] ?? formatValue(tick);
    const labels = svgNode(svg, "g", { fill: profile.ink, "font-size": fontSize });
    const textWidth = svgNode(labels, "text");
    const tickWidths = axis.ticks.map(tick => {
      textWidth.textContent = tickLabel(tick);
      return textWidth.getComputedTextLength();
    });
    const periodLabel = period => quarter ? period.replace("K", " K") : schoolYear ? `${period - 1}/${period}` : String(period);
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
    const y = value => model.ranking
      ? top + (value - axis.min) / (axis.max - axis.min) * (bottom - top)
      : bottom - (value - axis.min) / (axis.max - axis.min) * (bottom - top);
    // Separera sammanfallande punkter för kategoriska värden (bostadsmarknadsläge).
    const spacing = valueLabels && series.length > 1
      ? Math.min(7, (right-left)/Math.max(1,last-first)/series.length*0.8) : 0;
    const offsets = new Map(series.map((line,i)=>[line.id,(i-(series.length-1)/2)*spacing]));
    const pointX = (year,id)=>x(year)+offsets.get(id);
    scales = { x, pointX, y, top, bottom, left, right };

    if (!hideUnit) {
      svgNode(labels, "text", {
        x: 8, y: fontSize + 2, "font-family": profile.headingFont, "font-weight": 700
      }, unit);
    }
    for (const tick of axis.ticks) {
      const row = y(tick);
      svgNode(labels, "line", {
        x1: left, y1: row, x2: right, y2: row, stroke: tick === 0 ? profile.ink : profile.lightGray,
        "stroke-opacity": tick === 0 ? 0.32 : 1
      });
      svgNode(labels, "text", { x: left - 9, y: row + fontSize / 3, "text-anchor": "end" }, tickLabel(tick));
    }
    for (const year of yearTicks(years, x, Math.max(48, yearWidth + 12), position)) {
      svgNode(labels, "text", { x: x(year), y: height - 9, "text-anchor": "middle" }, periodLabel(year));
    }

    const ordered = [...series].sort((a, b) => Number(selected?.has(a.id)) - Number(selected?.has(b.id)));
    for (const line of ordered) {
      const group = svgNode(svg, "g", { opacity: selected?.size && !selected.has(line.id) ? 0.18 : 1 });
      const segments = [];
      let penDown = false;
      for (const year of years) {
        const value = line.values.get(year);
        if (!Number.isFinite(value)) {
          penDown = false;
          continue;
        }
        if (seriesBreaks.includes(year)) penDown = false;
        segments.push(`${penDown ? "L" : "M"}${pointX(year,line.id)},${y(value)}`);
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
        const px = pointX(year,line.id);
        const py = y(value);
        svgNode(group, "circle", { "data-line": line.id, cx: px, cy: py, r: 2.7, fill: line.color });
      }
      svgNode(group, "path", {
        "data-line": line.id, d: segments.join(" "), fill: "none", stroke: line.color,
        "stroke-width": selected?.has(line.id) ? lineWidth + 1 : lineWidth,
        "stroke-linecap": "round", "stroke-linejoin": "round", "stroke-dasharray": line.dash
      });
    }
    focusLayer = svgNode(svg, "g", { "aria-hidden": "true", "pointer-events": "none" });
    focus(model.year);
  }

  function focus(year) {
    model.year = year;
    if (!focusLayer || !scales) return;
    const { x, pointX, y, top, bottom } = scales;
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
          cx: pointX(year,line.id), cy: y(value), r: 5, fill: line.color,
          stroke: profile.white, "stroke-width": 1.6,
          opacity: model.selected?.size && !model.selected.has(line.id) ? 0.28 : 1
        });
      }
    }
  }

  return {
    render(nextModel) { model = nextModel; draw(); },
    focus
  };
}

// Årsserier för kulturkostnad. Bildens proportioner är oberoende av fönsterbredden.
export function annualChartPng(canvas, model, title, subtitle, source) {
  const { years, series, unit } = model;
  const width = 800, height = 500, scale = 2;
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  ctx.fillStyle = profile.white;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = profile.black;
  ctx.font = '700 24px ' + profile.headingFont;
  ctx.fillText(title, 14, 30);
  ctx.fillStyle = profile.ink;
  const body = size => '300 ' + size + 'px ' + profile.bodyFont;
  ctx.font = body(18);
  ctx.fillText(subtitle, 14, 54);
  ctx.font = '700 17px ' + profile.headingFont;
  ctx.fillText(unit, 14, 89);
  ctx.font = body(14);
  ctx.fillText(source, 14, height - 14);

  ctx.font = body(15);
  const measure = text => Math.ceil(ctx.measureText(text).width);
  const labels = series.map(line => {
    const rows = [];
    let row = "";
    for (const word of line.name.split(/\s+/)) {
      const next = row ? row + " " + word : word;
      if (row && measure(next) > 140) {
        rows.push(row);
        row = word;
      } else row = next;
    }
    return [...rows, row];
  });
  const labelX = width - 14 - Math.max(...labels.flat().map(measure));
  const keyX = labelX - 42;
  const right = keyX - 22;
  const values = series.flatMap(line => years.map(year => line.values.get(year))).filter(Number.isFinite);
  const axis = model.fixedAxis ?? valueAxis(Math.max(0, ...values), model.integerTicks,
    Math.min(0, ...values), model.lineAxisIntervals);
  ctx.font = body(16);
  const left = Math.max(...axis.ticks.map(tick => measure(formatValue(tick)))) + 23;
  const top = 108, bottom = 427;
  const x = year => years.length === 1 ? (left + right) / 2 :
    left + (year - years[0]) / (years.at(-1) - years[0]) * (right - left);
  const y = value => bottom - (value - axis.min) / (axis.max - axis.min) * (bottom - top);
  ctx.textAlign = "right";
  for (const tick of axis.ticks) {
    ctx.fillText(formatValue(tick), left - 10, y(tick) + 5);
    ctx.strokeStyle = tick === 0 ? "#bdbdbd" : profile.lightGray;
    ctx.beginPath();
    ctx.moveTo(left, y(tick));
    ctx.lineTo(right, y(tick));
    ctx.stroke();
  }
  ctx.textAlign = "center";
  for (const year of yearTicks(years, x, measure(String(years.at(-1))) + 12)) {
    ctx.fillText(String(year), x(year), bottom + 24);
  }

  // Samma pensel för kurvan och linjeprovet. Punkter får inte fylla i streckens mellanrum.
  function stroke(line, points) {
    if (points.length === 0) return;
    if (points.length === 1) {
      ctx.fillStyle = line.color;
      ctx.beginPath();
      ctx.arc(...points[0], 3, 0, 2 * Math.PI);
      ctx.fill();
      return;
    }
    ctx.lineWidth = lineWidth;
    ctx.lineCap = "butt";
    ctx.lineJoin = "round";
    ctx.strokeStyle = line.color;
    ctx.setLineDash(line.dash === "none" ? [] : line.dash.split(" ").map(Number));
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.stroke();
  }
  ctx.textAlign = "left";
  ctx.font = body(15);
  let rowY = (top + bottom - labels.reduce((sum, rows) => sum + rows.length * 19 + 14, 0)) / 2;
  series.forEach((line, i) => {
    let points = [];
    for (const year of years) {
      const value = line.values.get(year);
      if (!Number.isFinite(value) || model.seriesBreaks?.includes(year)) {
        stroke(line, points);
        points = [];
      }
      if (Number.isFinite(value)) points.push([x(year), y(value)]);
    }
    stroke(line, points);
    const center = rowY + 16;
    stroke(line, [[keyX, center], [labelX - 8, center]]);
    ctx.fillStyle = profile.ink;
    labels[i].forEach((text, index) => ctx.fillText(text, labelX, center + 5 + index * 19));
    rowY += labels[i].length * 19 + 14;
  });
}

export function download(contents, type, filename) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

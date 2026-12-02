import { formatValue, svgNode } from "./diagram.js";

function shade(value, top) {
  if (!Number.isFinite(value)) return "#d9ddd7";
  const ratio = top > 0 ? value / top : 0;
  const from = [232, 240, 228];
  const to = [55, 102, 43];
  return `rgb(${from.map((color, i) => Math.round(color + ratio * (to[i] - color))).join(",")})`;
}

export function municipalityMap(svg, geometry, selectRegion) {
  const [x, y, width, height] = geometry.viewBox;
  const margin = 35;
  svg.setAttribute("viewBox", `${x - margin} ${y - margin} ${width + 2 * margin} ${height + 2 * margin}`);
  const title = svgNode(svg, "title");
  const paths = new Map(Object.entries(geometry.features).map(([code, value]) => {
    const path = svgNode(svg, "path", {
      d: value, "fill-rule": "evenodd", tabindex: 0, role: "button", "data-region": code,
      stroke: "#fff", "stroke-width": 1.2, "vector-effect": "non-scaling-stroke"
    });
    path.addEventListener("click", () => selectRegion(code));
    path.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        selectRegion(code);
      }
    });
    return [code, { path, label: svgNode(path, "title") }];
  }));

  return function render({ year, regions, values, active, unit }) {
    title.textContent = `Kommuner i Norrbottens län, ${year}`;
    const top = Math.max(0, ...Object.values(values).filter(Number.isFinite));
    for (const [code, { path, label }] of paths) {
      const value = values[code];
      label.textContent = Number.isFinite(value)
        ? `${regions[code]}, ${formatValue(value)} ${unit.toLowerCase()}`
        : `${regions[code]}, värde saknas`;
      path.setAttribute("aria-label", label.textContent);
      path.setAttribute("aria-pressed", String(code === active));
      path.setAttribute("fill", shade(value, top));
      path.setAttribute("stroke", code === active ? "#172c11" : "#fff");
      path.setAttribute("stroke-width", code === active ? "3" : "1.2");
    }
    return top;
  };
}

import { profile, svgNode } from "./diagram.js?v=rus49";

const mapColors = [profile.paleGreen, profile.lightGreen, profile.green].map(hex =>
  hex.match(/[0-9a-f]{2}/gi).map(channel => parseInt(channel, 16))
);

function shade(value, minimum, maximum) {
  if (!Number.isFinite(value)) return profile.lightGray;
  const ratio = maximum > minimum ? Math.max(0, Math.min(1, (value - minimum) / (maximum - minimum))) : 0;
  const step = ratio < 0.5 ? 0 : 1;
  const from = mapColors[step];
  const to = mapColors[step + 1];
  const blend = ratio * 2 - step;
  return `rgb(${from.map((color, i) => Math.round(color + blend * (to[i] - color))).join(",")})`;
}

export function municipalityMap(svg, geometry, selectRegion, formatObservation) {
  const [x, y, width, height] = geometry.viewBox;
  const margin = 35;
  svg.setAttribute("viewBox", `${x - margin} ${y - margin} ${width + 2 * margin} ${height + 2 * margin}`);
  const title = svgNode(svg, "title");
  const paths = new Map(Object.entries(geometry.features).map(([code, value]) => {
    const path = svgNode(svg, "path", {
      d: value, "fill-rule": "evenodd", tabindex: 0, role: "button", "data-region": code,
      stroke: profile.white, "stroke-width": 1.2, "vector-effect": "non-scaling-stroke"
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

  return function render({ year, regions, values, active, unit, range, colors, reverseColors = false }) {
    title.textContent = `Kommuner i Norrbottens län, ${year}`;
    const [minimum, maximum] = range ?? [0, Math.max(0, ...Object.values(values).filter(Number.isFinite))];
    for (const [code, { path, label }] of paths) {
      const value = values[code];
      label.textContent = Number.isFinite(value)
        ? `${regions[code]}, ${formatObservation(value)}${colors ? "" : " " + unit.toLowerCase()}`
        : `${regions[code]}, värde saknas`;
      path.setAttribute("aria-label", label.textContent);
      path.setAttribute("aria-pressed", String(code === active));
      path.setAttribute("fill", colors ? (colors[value] ?? profile.lightGray) : shade(reverseColors && Number.isFinite(value) ? maximum + minimum - value : value, minimum, maximum));
      path.setAttribute("stroke", code === active ? profile.black : profile.white);
      path.setAttribute("stroke-width", code === active ? "3" : "1.2");
    }
    return maximum;
  };
}

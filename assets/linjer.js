// Ordningen utgår från alla kategorier, även när en serie döljs.
const patterns = [
  "none", "8 4", "2 4", "10 4 2 4", "16 5", "8 4 2 4 2 4",
  "4 4", "12 4 5 4", "2 3 2 8", "6 7", "14 4 2 4 2 4",
  "5 3 5 8", "10 8", "4 3 2 3", "12 3 4 3 4 3", "2 7"
];

export function lineDash(index) {
  return patterns[index] ?? `8 4 ${index + 1} 5`;
}

export function vegaDash(index) {
  return index === 0 ? [1, 0] : lineDash(index).split(" ").map(Number);
}

export const symbols = {
  circle: "M-2.7 0a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0",
  triangle: "M0 -4L3.8 3H-3.8Z",
  square: "M-3 -3H3V3H-3Z",
  diamond: "M0 -4L3.5 0L0 4L-3.5 0Z"
};

export function marker(parent, shape, color, x, y) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", "path");
  node.setAttribute("d", symbols[shape]);
  node.setAttribute("transform", `translate(${x} ${y})`);
  node.setAttribute("fill", color);
  parent.append(node);
}

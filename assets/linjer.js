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

export const lineWidth = 2.8;
export const legendWidth = 4;

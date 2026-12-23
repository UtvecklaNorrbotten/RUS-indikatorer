// Återanvänd samma ordning även för underlag utan riks- eller länsvärden.
export function comparisonMenu(select, regions, primary, selected, available) {
  select.replaceChildren(new Option("Ingen jämförelse", ""));
  const codes = Object.keys(regions).filter(code => code !== primary && available(code))
    .sort((a, b) => regions[a].localeCompare(regions[b], "sv"));
  if (codes.includes("00")) select.add(new Option("Riket", "00"));
  for (const [label, length] of [["Län", 2], ["Kommuner i Norrbotten", 4]]) {
    const group = document.createElement("optgroup");
    group.label = label;
    for (const code of codes) {
      if (code !== "00" && code.length === length) group.append(new Option(regions[code], code));
    }
    if (group.children.length) select.append(group);
  }
  select.value = codes.includes(selected) ? selected : "";
  return select.value;
}

export function geographyColor(code, reference, profile) {
  if (code === "00") return profile.orange;
  if (code === "25") return profile.green;
  return code === reference ? "#db6962" : "#253f8e";
}

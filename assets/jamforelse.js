// Återanvänd samma ordning även för underlag utan riks- eller länsvärden.
export function comparisonMenu(select, regions, primary, selected, available) {
  select.replaceChildren(new Option("Ingen jämförelse", ""));
  geographyOptions(select, regions, code => code !== primary && available(code));
  select.value = Array.from(select.options).some(option => option.value === selected) ? selected : "";
  return select.value;
}

export function geographyOptions(select, regions, available) {
  const codes = Object.keys(regions).filter(available)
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
}

export function geographyColor(code, reference, profile) {
  if (code === "00") return profile.orange;
  if (code === "25") return profile.green;
  return code === reference ? "#db6962" : "#253f8e";
}

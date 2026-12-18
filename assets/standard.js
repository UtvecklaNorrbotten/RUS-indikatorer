// Gemensamma funktioner för indikatorer, även för separata diagram i samma sida.
export function filename(title, kind, extension) {
  return title.replace(/[\\/:*?"<>|]/g, "-") + " - " + kind + "." + extension;
}

export function filterPanel(panel, views, id, button) {
  panel.id = "filters-" + id;
  panel.hidden = true;
  const toggle = button(views, "Filter", () => show(panel.hidden), "toggle filters");
  toggle.setAttribute("aria-controls", panel.id);
  function show(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  }
  show(false);
  panel.addEventListener("keydown", event => {
    if (event.key === "Escape") { show(false); toggle.focus(); }
  });
  return () => {
    let count = 0;
    for (const select of panel.querySelectorAll("select")) {
      const field = select.closest(".field");
      const enabled = Array.from(select.options).filter(option => !option.disabled);
      field.classList.toggle("no-choice", enabled.length < 2);
      if (!field.hidden && enabled.length > 1) count++;
      const option = select.selectedOptions[0];
      const group = option?.closest("optgroup")?.label;
      select.title = (group ? group + " · " : "") + (option?.text ?? "");
      if (field.classList.contains("reference") && !panel.closest("[data-culture]")) {
        let label = field.querySelector(".choice-label");
        if (!label) {
          label = document.createElement("span");
          label.className = "choice-label";
          label.setAttribute("aria-hidden", "true");
          field.append(label);
        }
        label.textContent = select.title;
      }
    }
    toggle.hidden = !count;
    if (!count) show(false);
  };
}

// Packade serier innehåller även kombinationer som inte ingår i aktuellt urval.
export function allRecords(config, data, period, formatPeriod, categoryTitle, unitFor) {
  const dims = config.dimensions;
  const headings = [period, "Regionkod", "Region", ...dims.map(d => d.label), "Värde", "Enhet"];
  if (config.uncertainty) headings.push("Osäkerhetsmarginal (procentenheter)");
  if (data.snapshots) headings.push("Mätdatum", "Hämtat via");
  if (config.ranking) headings.push("Källa", "Källänk");
  const rows = [headings];
  for (const [code,...series] of data.series) {
    const parts = dims.map((d,i) => data.dimensions[d.field][series[i]]);
    const labels = dims.map((d,i) => categoryTitle(d,parts[i]));
    const unit = unitFor(config,parts);
    series[dims.length].forEach((value,i) => {
      if (!Number.isFinite(value)) return;
      const year = (data.periods ?? data.years)[i];
      const row = [formatPeriod(year),code,data.regions[code],...labels,config.valueLabels?.[value] ?? value,unit];
      if (config.uncertainty) row.push(series[dims.length+1]?.[i]);
      if (data.snapshots) row.push(data.snapshots[year]?.date,data.snapshots[year]?.via);
      if (config.ranking) row.push(config.source,config.sourceUrl);
      rows.push(row);
    });
  }
  return rows;
}

export function outlineMap(map) {
  const border = document.createElementNS(map.namespaceURI,"path");
  for (const [name,value] of Object.entries({"data-map-outline":"","aria-hidden":"true","vector-effect":"non-scaling-stroke","pointer-events":"none"})) border.setAttribute(name,value);
  map.append(border);
  let hover, focus;
  const paint = () => border.setAttribute("d",(hover || focus)?.getAttribute("d") ?? "");
  map.addEventListener("pointerover",e=>{ hover=e.target.closest("[data-region]"); paint(); });
  map.addEventListener("pointerout",()=>{ hover=null; paint(); });
  map.addEventListener("focusin",e=>{ hover=null; focus=e.target.closest("[data-region]"); paint(); });
  map.addEventListener("focusout",()=>{ focus=null; paint(); });
}

// Behåll originalets skalor, kategorier och osäkerhetsintervall i specialdiagram.
export async function chartPng(canvas, charts, title, subtitle, source, legend, profile) {
  canvas.width=1600;
  canvas.height=1000;
  const ctx=canvas.getContext("2d");
  ctx.scale(2,2);
  ctx.fillStyle="#fff"; ctx.fillRect(0,0,800,500);
  ctx.fillStyle=profile.ink;
  ctx.font="700 23px "+profile.headingFont;
  ctx.fillText(title,14,28,772);
  ctx.font="300 17px "+profile.bodyFont;
  ctx.fillText(subtitle,14,53,772);
  ctx.font="300 14px "+profile.bodyFont;
  ctx.fillText(source,14,486,772);
  const width = legend.length ? 583 : 778;
  const height = 404 / charts.length;
  let scale = 1;
  for (const [i,el] of charts.entries()) {
    const svg=el.cloneNode(true);
    svg.querySelectorAll('g[aria-hidden="true"][pointer-events="none"],.vega-bindings').forEach(n=>n.remove());
    svg.querySelectorAll("path[stroke-dasharray]").forEach(n=>n.setAttribute("stroke-linecap","butt"));
    svg.querySelectorAll("g[opacity]").forEach(n=>n.setAttribute("opacity","1"));
    svg.removeAttribute("class");
    svg.style.removeProperty("height");
    const box = svg.viewBox.baseVal;
    if (box.width && box.height) scale = Math.min(width/box.width,height/box.height);
    svg.setAttribute("width",width*2);
    svg.setAttribute("height",height*2);
    const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:"image/svg+xml"}));
    try {
      const image=new Image();
      image.src=url;
      await image.decode();
      ctx.drawImage(image,8,62+i*height,width,height);
    } finally { URL.revokeObjectURL(url); }
  }
  const lines=legend.map(item=>{
    const rows=[""];
    for(const word of item.name.split(/\s+/)){
      const next=(rows.at(-1)+" "+word).trim();
      if(rows.at(-1) && ctx.measureText(next).width>148) rows.push(word);
      else rows[rows.length-1]=next;
    }
    return rows;
  });
  const count=lines.reduce((n,r)=>n+r.length+0.65,0);
  const dy=Math.min(18,390/Math.max(1,count));
  let y=265-count*dy/2+dy;
  ctx.font="400 "+Math.min(14,dy*0.9)+"px "+profile.bodyFont;
  legend.forEach(({color,dash,bar},i)=>{
    ctx.strokeStyle=color; ctx.lineWidth=bar ? 10 : 2.8*scale;
    const pattern = Array.isArray(dash) ? dash : !dash || dash==="none" ? [] : dash.split(" ").map(Number);
    ctx.setLineDash(pattern.map(n => n*scale));
    ctx.beginPath(); ctx.moveTo(598,y-4); ctx.lineTo(630,y-4); ctx.stroke();
    for(const row of lines[i]) { ctx.fillText(row,637,y,150); y+=dy; }
    y+=dy*0.65;
  });
}

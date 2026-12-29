import { legendWidth } from "./linjer.js?v=rus49";
// Gemensamma funktioner för indikatorer, även för separata diagram i samma sida.
export function filename(title, kind, extension) {
  return title.replace(/[\\/:*?"<>|]/g, "-") + " - " + kind + "." + extension;
}

export function filterPanel(panel, views, id, button) {
  panel.id = "filters-" + id;
  panel.hidden = true;
  const toggle = button(views, "Filter", () => show(panel.hidden), "toggle filters");
  toggle.setAttribute("aria-controls", panel.id);
  panel.classList.add("floating-filters");
  const toolbar = views.closest(".toolbar");
  let listeners;

  function place() {
    if (panel.hidden) return;
    const rect = toolbar.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom - 14;
    const above = rect.top - 14;
    const style = panel.style;
    style.width = rect.width + "px";
    style.left = rect.left + "px";
    style.maxHeight = Math.max(0, above, below) + "px";
    const up = below < panel.scrollHeight + 2 && above > below;
    style.top = (up ? rect.top - 6 - panel.offsetHeight : rect.bottom + 6) + "px";
  }

  const observer = new ResizeObserver(place);
  function show(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    listeners?.abort();
    observer.disconnect();
    if (!open) return;

    place();
    observer.observe(toolbar);
    observer.observe(panel);
    listeners = new AbortController();
    const options = { signal: listeners.signal };
    window.addEventListener("resize", place, options);
    window.addEventListener("scroll", place, options);
    function closeOutside(event) {
      if (!panel.contains(event.target) && !toggle.contains(event.target)) show(false);
    }
    document.addEventListener("click", closeOutside, options);
    document.addEventListener("focusin", closeOutside, options);
    document.addEventListener("keydown", event => {
      if (event.key === "Tab" && !event.shiftKey && event.target === toggle) {
        const first = Array.from(panel.querySelectorAll("select, button"))
          .find(field => !field.disabled && field.getClientRects().length);
        if (first) {
          event.preventDefault();
          first.focus();
        }
      }
      if (event.key === "Escape") {
        show(false);
        toggle.focus();
      }
    }, options);
  }
  show(false);
  return () => {
    let count = 0;
    for (const select of panel.querySelectorAll("select")) {
      const field = select.closest(".field");
      const enabled = Array.from(select.options).filter(option => !option.disabled);
      field.classList.toggle("no-choice", enabled.length < 2);
      if (!field.hidden && enabled.length > 1) count++;
      const option = select.selectedOptions[0];
      const group = option?.closest("optgroup")?.label;
      select.title = (group ? group + ", " : "") + (option?.text ?? "");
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
  const width = legend.length ? 583 : 778;
  const gap = 10;
  const top = subtitle ? 66 : 41;
  // Behåll skalan för varje figur men ta bort tomrummet som SVG annars
  // lägger ovanför och nedanför när bredden begränsar storleken.
  const limit = (404 - gap*(charts.length-1)) / charts.length;
  const heights = charts.map(chart => {
    const box = chart.viewBox.baseVal;
    return box.width && box.height ? Math.min(limit, width*box.height/box.width) : limit;
  });
  const plotsHeight = heights.reduce((sum,h)=>sum+h,0) + gap*(charts.length-1);
  const ctx=canvas.getContext("2d");
  ctx.font="300 14px "+profile.bodyFont;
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
  const contentHeight = Math.ceil(Math.max(plotsHeight, count*dy));
  const bottom = top + contentHeight;
  canvas.width=1600;
  canvas.height=2*(bottom+30);
  ctx.scale(2,2);
  ctx.fillStyle="#fff"; ctx.fillRect(0,0,800,bottom+30);
  ctx.fillStyle=profile.ink;
  ctx.font="700 23px "+profile.headingFont;
  ctx.fillText(title,14,28,772);
  ctx.font="300 17px "+profile.bodyFont;
  if (subtitle) ctx.fillText(subtitle,14,53,772);
  ctx.font="300 14px "+profile.bodyFont;
  ctx.fillText(source,14,bottom+18,772);
  let plotY = top + (contentHeight-plotsHeight)/2;
  let scale = 1;
  for (const [i,el] of charts.entries()) {
    const height=heights[i];
    const svg=el.cloneNode(true);
    svg.querySelectorAll('g[aria-hidden="true"][pointer-events="none"],.vega-bindings').forEach(n=>n.remove());
    svg.querySelectorAll("path[stroke-dasharray]").forEach(n=>n.setAttribute("stroke-linecap","butt"));
    svg.querySelectorAll("g[opacity]").forEach(n=>n.setAttribute("opacity","1"));
    svg.removeAttribute("class");
    svg.style.removeProperty("height");
    const box = svg.viewBox.baseVal;
    if (box.width && box.height) scale = Math.min(width/box.width,height/box.height);
    svg.setAttribute("width",width*2);
    svg.setAttribute("height",Math.ceil(height*2));
    const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:"image/svg+xml"}));
    try {
      const image=new Image();
      image.src=url;
      await image.decode();
      ctx.drawImage(image,8,plotY,width,height);
      plotY += height+gap;
    } finally { URL.revokeObjectURL(url); }
  }
  let y=top+(contentHeight-count*dy)/2+dy;
  ctx.font="400 "+Math.min(14,dy*0.9)+"px "+profile.bodyFont;
  legend.forEach(({color,dash,bar},i)=>{
    ctx.strokeStyle=color; ctx.lineWidth=bar ? 10 : legendWidth*scale;
    const pattern = Array.isArray(dash) ? dash : !dash || dash==="none" ? [] : dash.split(" ").map(Number);
    ctx.setLineDash(pattern.map(n => n*scale));
    ctx.beginPath(); ctx.moveTo(598,y-4); ctx.lineTo(630,y-4); ctx.stroke();
    for(const row of lines[i]) { ctx.fillText(row,637,y,150); y+=dy; }
    y+=dy*0.65;
  });
}


// Samma pekinteraktion som för kulturkostnad i diagram med årsvis avläsning.
export function mobileInspection(root, chart, map, panel) {
  const mobile = matchMedia('(max-width: 700px)');
  root.classList.add('touch-series');
  const mapTip = document.createElement('div');
  mapTip.className = 'map-touch-tip';
  mapTip.hidden = true;
  const mapValue = document.createElement('div');
  mapValue.setAttribute('role', 'status');
  const trendLink = document.createElement('button');
  trendLink.type = 'button';
  trendLink.className = 'button';
  trendLink.textContent = 'Visa tidsserie';
  trendLink.style.marginTop = '6px';
  trendLink.style.width = '100%';
  mapTip.append(mapValue, trendLink);
  let selectedPath = null;
  let mapOutline = null;
  let navigateFromTip = false;
  trendLink.addEventListener('click', () => {
    if (!selectedPath) return;
    const path = selectedPath;
    hideMap();
    navigateFromTip = true;
    try { path.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }
    finally { navigateFromTip = false; }
  });
  panel.parentElement.append(mapTip);
  const hideMap = () => {
    mapTip.hidden = true;
    selectedPath = null;
    mapOutline?.remove();
    mapOutline = null;
  };
  const showMap = event => {
    if (navigateFromTip || !mobile.matches || !map || map.hasAttribute("hidden")) return;
    const path = event.target.closest('path[data-region]');
    if (!path) { hideMap(); return; }
    event.preventDefault();
    event.stopImmediatePropagation();
    hideMap();
    selectedPath = path;
    // SVG paints later siblings on top: use a separate, non-interactive outline
    // so neighbouring white municipal borders cannot cover the selection.
    mapOutline = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    for (const attr of ['d', 'transform', 'fill-rule', 'vector-effect']) {
      if (path.hasAttribute(attr)) mapOutline.setAttribute(attr, path.getAttribute(attr));
    }
    mapOutline.setAttribute('data-touch-outline', '');
    mapOutline.setAttribute('aria-hidden', 'true');
    mapOutline.setAttribute('pointer-events', 'none');
    map.append(mapOutline);
    const year = panel.querySelector('select')?.selectedOptions[0]?.textContent;
    const value = path.getAttribute('aria-label') || 'Värde saknas';
    mapValue.textContent = year ? year + ', ' + value : value;
    mapTip.hidden = false;
    const rect = map.getBoundingClientRect();
    const visual = panel.parentElement.getBoundingClientRect();
    const h = mapTip.offsetHeight;
    // Keep the map tooltip above the map, never below the colour scale.
    const y = Math.max(0, rect.top - h - 6);
    mapTip.style.top = (y - visual.top) + 'px';
  };
  map?.addEventListener('click', showMap, true);
  map?.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') showMap(e);
  }, true);
  const refreshMapTip = () => {
    if (!selectedPath || mapTip.hidden || map.hasAttribute("hidden")) return;
    const year = panel.querySelector('select')?.selectedOptions[0]?.textContent;
    const value = selectedPath.getAttribute('aria-label') || 'Värde saknas';
    mapValue.textContent = year ? year + ', ' + value : value;
    const rect = map.getBoundingClientRect();
    const visual = panel.parentElement.getBoundingClientRect();
    mapTip.style.top = (Math.max(0, rect.top - mapTip.offsetHeight - 6) - visual.top) + 'px';
  };
  root.addEventListener('change', e => {
    if (e.target.closest('.map-year-control')) refreshMapTip();
    else hideMap();
  });
  root.addEventListener('input', e => {
    if (e.target.closest('.map-year-control')) refreshMapTip();
  });
  document.addEventListener('pointerdown', e => {
    if (!map?.contains(e.target) && !mapTip.contains(e.target) && !e.target.closest('.map-year-control')) hideMap();
  });
  mobile.addEventListener('change', hideMap);
  let active = null;
  const release = () => {
    const pointer = active;
    active = null;
    if (pointer !== null && chart.hasPointerCapture(pointer)) chart.releasePointerCapture(pointer);
  };
  const hide = () => { panel.classList.remove('mobile-open'); release(); };
  const place = () => {
    if (!panel.classList.contains('mobile-open')) return;
    const visual = panel.parentElement.getBoundingClientRect();
    const rect = chart.getBoundingClientRect();
    const h = panel.offsetHeight;
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop ?? 0;
    const bottom = top + (viewport?.height ?? innerHeight);
    const above = rect.top - Math.max(top, 0);
    const below = bottom - rect.bottom;
    const y = above >= h + 6 || (above > below && below < h + 6)
      ? rect.top - h - 6 : rect.bottom + 6;
    panel.style.top = Math.max(top, Math.min(y, bottom - h)) - visual.top + 'px';
  };
  const show = e => {
    if (!mobile.matches || chart.hasAttribute("hidden")) return;
    chart.dispatchEvent(new CustomEvent('rus:inspect-year', { detail: { clientX: e.clientX } }));
    panel.classList.add('mobile-open');
    place();
  };
  let startX, startY, dragged;
  chart.addEventListener('pointerdown', e => {
    if (!mobile.matches || !e.isPrimary || active !== null || e.button !== 0) return;
    startX = e.clientX;
    startY = e.clientY;
    dragged = false;
    e.preventDefault();
    active = e.pointerId;
    chart.setPointerCapture(active);
    show(e);
  });
  chart.addEventListener('pointermove', e => {
    if (active !== e.pointerId) return;
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 6) dragged = true;
    e.preventDefault();
    show(e);
  });
  chart.addEventListener('pointerup', e => {
    if (active !== e.pointerId) return;
    show(e);
    release();
  });
  chart.addEventListener('pointercancel', e => {
    if (active === e.pointerId) release();
  });
  chart.addEventListener('lostpointercapture', e => {
    if (active === e.pointerId) active = null;
  });
  chart.addEventListener('click', e => {
    if (!mobile.matches || (!dragged && chart.querySelector('path[data-line]'))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  document.addEventListener('pointerdown', e => { if (!chart.contains(e.target)) hide(); });
  mobile.addEventListener('change', hide);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { hide(); hideMap(); }
  });
  window.addEventListener('resize', place);
  window.addEventListener('scroll', place, {passive: true});

  root.querySelector(".toolbar").addEventListener("click", () => { hide(); hideMap(); });
}

// Mät innan en tabell öppnas. Även årval och radbrytningar tar plats i inbäddningen.
document.addEventListener("click", event => {
  const toggle = event.target.closest(".table-toggle");
  if (!toggle) return;
  const root = toggle.closest(".indicator-section, main");
  const grid = root?.querySelector(".data-grid");
  if (!grid) return;
  const height = root.getBoundingClientRect().height;
  grid.style.maxHeight = "";
  toggle.addEventListener("click", () => {
    if (grid.hidden) return;
    const reserve = root.getBoundingClientRect().height - grid.getBoundingClientRect().height;
    grid.style.maxHeight = Math.max(0, Math.floor(height - reserve)) + "px";
  }, { once:true });
}, true);

export function yearRange(parent, years, value, change) {
  const label = document.createElement("label");
  label.className = "map-year-control year-range";
  const text = document.createElement("span");
  const input = document.createElement("input");
  input.type = "range";
  input.min = 0;
  input.max = years.length - 1;
  input.setAttribute("aria-label", "År");
  function set(year) {
    input.value = years.indexOf(year);
    text.textContent = input.title = "År " + year;
    input.setAttribute("aria-valuetext", year);
  }
  input.oninput = () => {
    const year = years[+input.value];
    set(year);
    change(year);
  };
  set(value);
  label.hidden = years.length < 2;
  label.append(text, input);
  parent.append(label);
  return set;
}

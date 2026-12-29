import {profile,download} from "./diagram.js?v=rus48";
import {filename,filterPanel} from "./standard.js?v=rus48";

function add(parent, tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  parent.append(node);
  return node;
}

function button(parent, label, onClick, className = "button") {
  const node = add(parent, "button", label, className);
  node.type = "button";
  node.addEventListener("click", onClick);
  return node;
}

export function downloadControls(parent, exportChart, exportData, exportAll) {
  const useButton = parent.classList.contains("plot-actions");
  const downloadMenu = add(parent, useButton ? "div" : "details", "", "download-menu");
  const downloadToggle = useButton
    ? button(downloadMenu, "Ladda ned", () => setOpen(downloadOptions.hidden), "toggle download-toggle")
    : add(downloadMenu, "summary", "Ladda ned");
  const downloadOptions = add(downloadMenu, "div", "", "download-options");
  function setOpen(open) {
    if (!useButton) {
      downloadMenu.open = open;
      return;
    }
    downloadToggle.setAttribute("aria-expanded", String(open));
    downloadOptions.hidden = !open;
  }
  if (useButton) {
    downloadOptions.id = "downloads-" + document.querySelectorAll(".download-menu").length;
    downloadToggle.setAttribute("aria-controls", downloadOptions.id);
    setOpen(false);
  }
  const isOpen = () => useButton ? !downloadOptions.hidden : downloadMenu.open;
  const svgButton = button(downloadOptions, "Diagram (SVG)", () => {
    closeDownloads();
    exportChart();
  }, "download-option");
  button(downloadOptions, "Valda data (CSV)", () => {
    closeDownloads();
    exportData();
  }, "download-option");

  if (typeof exportAll === "function") {
    button(downloadOptions, "Alla data (CSV)", () => {
      closeDownloads();
      exportAll();
    }, "download-option");
  }

  function closeDownloads() {
    setOpen(false);
    downloadToggle.focus({ preventScroll: true });
  }

  downloadMenu.addEventListener("keydown", event => {
    if (event.key === "Escape" && isOpen()) {
      event.preventDefault();
      closeDownloads();
    }
  });
  downloadMenu.addEventListener("focusout", event => {
    if (event.relatedTarget && !downloadMenu.contains(event.relatedTarget)) setOpen(false);
  });
  document.addEventListener("pointerdown", event => {
    if (isOpen() && !downloadMenu.contains(event.target)) setOpen(false);
  });

  return svgButton;
}

export function drawMapPng(canvas, entries, subtitle, source, limits, {config, geometry, regions, unit, formatObservation}) {
    canvas.width = 1600;
    canvas.height = 1000;
    const ctx = canvas.getContext("2d", {willReadFrequently:true});
    ctx.scale(2, 2);
    ctx.fillStyle = profile.white;
    ctx.fillRect(0, 0, 800, 500);
    ctx.fillStyle = profile.black;
    ctx.font = "700 24px " + profile.headingFont;
    ctx.fillText(config.title, 14, 30, 770);
    ctx.fillStyle = profile.ink;
    ctx.font = "300 18px " + profile.bodyFont;
    ctx.fillText(subtitle, 14, 54, 770);
    ctx.font = "300 14px " + profile.bodyFont;
    ctx.fillText(source, 14, 486, 770);

    const [x, y, width, height] = geometry.viewBox;
    const scale = Math.min(425 / width, 392 / height);
    ctx.save();
    ctx.translate(256 - (x + width / 2) * scale, 267 - (y + height / 2) * scale);
    ctx.scale(scale, scale);
    ctx.lineWidth = 1.15 / scale;
    ctx.strokeStyle = profile.white;
    ctx.lineJoin = "round";
    for (const entry of entries) {
      const path = new Path2D(geometry.features[entry.code]);
      ctx.fillStyle = entry.color;
      ctx.fill(path, "evenodd");
      ctx.stroke(path);
    }
    ctx.restore();

    const left = 490, right = config.mapColors ? 770 : 675;
    ctx.font = "700 17px " + profile.headingFont;
    ctx.fillText(unit, left, 88, 286);
    if (config.mapColors) {
      const colors = [...config.mapColors, profile.lightGray];
      const step = (right - left) / colors.length;
      ctx.font = "300 14px " + profile.bodyFont;
      ctx.textAlign = "center";
      colors.forEach((color, i) => {
        const x = left + i * step;
        ctx.fillStyle = profile.ink;
        ctx.fillText(config.valueLabels[i] ?? "Saknas", x + step / 2, 111);
        ctx.fillStyle = color;
        ctx.fillRect(x, 117, step, 11);
      });
    } else {
      const gradient = ctx.createLinearGradient(left, 0, right, 0);
      [profile.paleGreen, profile.lightGreen, profile.green].forEach((color, i) => gradient.addColorStop(config.ranking ? 1-i/2 : i/2, color));
      ctx.fillStyle = gradient;
      ctx.fillRect(left, 117, right - left, 11);
      ctx.fillStyle = profile.ink;
      ctx.font = "300 14px " + profile.bodyFont;
      ctx.fillText(limits[0], left, 111);
      ctx.textAlign = "right";
      ctx.fillText(limits[1], right, 111);
    }
    ctx.font = "400 15px " + profile.bodyFont;
    entries.forEach((entry, i) => {
      const baseline = 152 + i * 23.5;
      ctx.fillStyle = profile.ink;
      ctx.textAlign = "left";
      ctx.fillText(regions[entry.code], left, baseline);
      ctx.textAlign = "right";
      ctx.fillText(Number.isFinite(entry.value) ? entry.label ?? formatObservation(entry.value) : "Saknas", right, baseline);
    });
  }


export function specialControls(toolbar,views,controls,grid,title,render,image,selected,all) {
  toolbar.after(controls);
  const refresh = filterPanel(controls,views,"special",button);
  const actions = add(toolbar,"div","","plot-actions");
  const toggle = button(actions,"Visa som tabell",()=>{
    grid.hidden=!grid.hidden;
    render();
  },"table-toggle");
  const status=add(toolbar,"span","","export-status");
  status.setAttribute("role","status");
  const png = downloadControls(actions,async()=>{
    status.textContent="";
    try {
      const canvas=document.createElement("canvas");
      await document.fonts.ready;
      await image(canvas);
      const file=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
      if (!file) throw new Error("PNG saknas");
      download(file,"image/png",filename(title,png.textContent.startsWith("Karta")?"karta":"diagram","png"));
    } catch(e) {
      console.error(e);
      status.textContent="Bilden kunde inte sparas. Försök igen.";
    }
  },selected,all);
  grid.hidden=true;
  grid.tabIndex=0;
  grid.setAttribute("role","region");
  grid.setAttribute("aria-label",title);
  return (map=false)=>{
    refresh();
    toggle.textContent=grid.hidden?"Visa som tabell":map?"Visa karta":"Visa diagram";
    png.hidden=!grid.hidden;
    png.textContent=map?"Karta (PNG)":"Diagram (PNG)";
  };
}

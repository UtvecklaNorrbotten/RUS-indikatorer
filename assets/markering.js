// Samma urval för linjer, datapunkter och knappar i teckenförklaringen.
export function seriesSelection(onChange) {
  const selected = new Set();
  const key = /Mac/.test(navigator.platform) ? "⌘" : "Ctrl";
  let tip;
  function hide() {
    tip?.remove();
    tip = null;
  }
  function clear() {
    hide();
    selected.clear();
  }
  // Serien kan ritas om under klicket. Identifiera därför händelsen, inte DOM-noden.
  const seriesClicks = new WeakSet();
  function clearOutside(event) {
    if (!selected.size || seriesClicks.has(event)) return;
    clear();
    onChange(null, event);
  }
  document.addEventListener("click", clearOutside);

  function choose(id, event) {
    seriesClicks.add(event);
    hide();
    const wasSelected = selected.has(id);
    if (event.ctrlKey || event.metaKey) {
      if (wasSelected) selected.delete(id);
      else selected.add(id);
    } else {
      const reset = wasSelected && selected.size === 1;
      selected.clear();
      if (!reset) selected.add(id);
    }
    onChange(id, event);
  }
  function hint(id, event) {
    if (id == null || !selected.size || selected.has(id) || event.pointerType === "touch") return hide();
    if (!tip) {
      tip = document.createElement("div");
      tip.setAttribute("role", "tooltip");
      tip.textContent = key + " + klick för att markera fler serier";
      tip.style.cssText = "position:fixed;z-index:10000;pointer-events:none;background:#252423;color:white;padding:6px 10px;border-radius:4px;font:14px/1.35 system-ui;max-width:85vw";
      document.body.append(tip);
    }
    tip.style.left = Math.max(4, Math.min(event.clientX + 12, innerWidth - tip.offsetWidth - 5)) + "px";
    tip.style.top = (event.clientY > tip.offsetHeight + 16 ? event.clientY - tip.offsetHeight - 10 : event.clientY + 12) + "px";
  }
  function legend(button, id) {
    button.setAttribute("aria-pressed", String(selected.has(id)));
    button.setAttribute("aria-description", key + " + klick lägger till eller tar bort en serie.");
    button.addEventListener("pointerenter", event => hint(id, event));
    button.addEventListener("pointerleave", hide);
  }
  function bind(plot, identify) {
    const cache = new WeakMap();
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.lineCap = "round";
    // Testa hela kurvan även mellan strecken. Välj den närmaste vid täta linjer.
    function hit(event) {
      const svg = event.target.closest("svg");
      if (!svg || !plot.contains(svg)) return;
      const dot = event.target.closest("circle[data-line]");
      if (dot) return dot.dataset.line;
      const paths = svg.querySelectorAll("path[data-line], .mark-line path");
      const point = new DOMPoint(event.clientX, event.clientY);
      let nearest;
      let radius = 6;
      for (const path of paths) {
        const transform = path.getScreenCTM();
        if (!transform) continue;
        const {x,y} = point.matrixTransform(transform.inverse());
        const d = path.getAttribute("d") || "";
        if (cache.get(path)?.d !== d) cache.set(path, { d, curve: new Path2D(d) });
        const { curve } = cache.get(path);
        for (let distance = 1; distance <= radius; distance++) {
          ctx.lineWidth = distance * 2;
          if (!ctx.isPointInStroke(curve,x,y)) continue;
          nearest = identify(path);
          radius = distance;
          break;
        }
      }
      return nearest;
    }
    plot.addEventListener("pointermove", event => {
      if (event.pointerType === "touch") return;
      const id = hit(event);
      plot.style.cursor = id == null ? "" : "pointer";
      hint(id, event);
    });
    plot.addEventListener("pointerleave", hide);
    plot.addEventListener("click", event => {
      const id = hit(event);
      if (id != null) choose(id, event);
    });
  }
  return { selected, clear, choose, legend, bind };
}

import { svgNode, formatValue, profile } from "./diagram.js?v=rus49";

function sum(values) {
  return values.length && values.every(Number.isFinite) ? values.reduce((a,b) => a+b, 0) : null;
}

export function asShares(groups) {
  // Varje kön och geografi har sin egen nämnare inom aktuellt urval.
  return groups.map(group => {
    const same = groups.filter(other => other.code === group.code);
    const values = group.values.map((n,i) => {
      const total = sum(same.map(other => other.values[i]));
      return total > 0 ? 100*n/total : null;
    });
    return { ...group, values };
  });
}

export function distribution(get, dimensions, year, region) {
  const [branches, education, sexes] = dimensions;
  function stats(parts) {
    const cells = parts.flatMap(branch => education.parts.flatMap(level =>
      sexes.parts.map(sex => ({ level, sex, n: get(year,region,[branch,level,sex]) }))));
    const total = sum(cells.map(c => c.n));
    if (!(total > 0)) return null;
    const percent = test => 100*sum(cells.filter(test).map(c => c.n))/total;
    return { total, x:percent(c => c.sex === "Kvinnor"), y:percent(c => c.level.startsWith("eftergymnasial")) };
  }
  const points = branches.parts.filter(code => code !== "US").map(code =>
    ({ code, name:branches.labels[code], ...stats([code]) })).filter(p => p.total);
  return { draw: drawDistribution, points, reference:stats(branches.parts) };
}

export function drawDistribution(svg,width,{points,reference,info}) {
  // En ändring av enbart höjden får inte ersätta cirklar under pågående tryck.
  if (info.firstChild && svg.dataset.scatterWidth === String(width) && svg.querySelector("circle")) return;
  svg.dataset.scatterWidth = String(width);
  const height = Math.min(540, Math.max(360, width * .8));
  svg.style.height = height + "px";
  svg.setAttribute("viewBox",`0 0 ${width} ${height}`);
  svg.replaceChildren();
  const x = n => 36 + n*(width-60)/100;
  const y = n => height-52 - n*(height-105)/100;
  const label = (x,y,text,anchor="middle") => svgNode(svg,"text",
    {x,y,"font-size":13,"text-anchor":anchor,fill:profile.ink},text);
  label(6,19,"Eftergymnasial utbildning (%)","start");
  label(width/2,height-6,"Kvinnor (%)");
  for (const n of [0,20,40,60,80,100]) {
    label(x(n),y(0)+24,n);
    label(27,y(n)+4,n,"end");
    svgNode(svg,"path",{d:`M${x(n)} ${y(0)}V${y(100)} M${x(0)} ${y(n)}H${x(100)}`,stroke:"#ddd"});
  }
  svgNode(svg,"path",{d:`M${x(reference.x)} ${y(0)}V${y(100)} M${x(0)} ${y(reference.y)}H${x(100)}`,
    stroke:"#333","stroke-dasharray":"5 4","stroke-width":1.6});
  const max = Math.max(...points.map(p => p.total));
  const marks = [];
  let active;
  const clear = () => {
    active?.dot.setAttribute("fill", profile.green);
    active = null;
    info.textContent = "Tryck på en cirkel eller för pekaren över den för att se näringsgren och värden.";
  };
  function show(mark) {
    if (active === mark) return;
    clear();
    active = mark;
    const { dot, p } = mark;
    dot.setAttribute("fill", "#c35b10");
    const title = document.createElement("strong");
    title.textContent = p.name;
    info.replaceChildren(title);
    for (const line of [formatValue(p.x) + " % kvinnor",
      formatValue(p.y) + " % med eftergymnasial utbildning",
      formatValue(p.total) + " sysselsatta"]) {
      info.append(document.createElement("br"), line);
    }
  }
  clear();
  for (const p of [...points].sort((a,b)=>b.total-a.total)) {
    const tip = p.name + ", " + formatValue(p.x) + " % kvinnor, " + formatValue(p.y) +
      " % eftergymnasial utbildning, " + formatValue(p.total) + " sysselsatta";
    const r = Math.min(23,width/20)*Math.sqrt(p.total/max);
    const dot = svgNode(svg,"circle",{cx:x(p.x),cy:y(p.y),r,
      fill:profile.green,"fill-opacity":.73,stroke:"#254320",tabindex:0,role:"img","aria-label":tip});
    const mark = { dot, p, x:x(p.x), y:y(p.y), r };
    marks.push(mark);
    dot.onfocus = () => show(mark);
    dot.onblur = () => { if (active === mark) clear(); };
    label(mark.x,mark.y-5,p.code).setAttribute("pointer-events","none");
  }
  // Ett tryck nära en liten cirkel väljer närmaste centrum. Låt sidan rulla naturligt.
  function inspect(event, touch) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const pos = new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    const distance = m => Math.hypot(pos.x-m.x,pos.y-m.y);
    const closest = marks.filter(m => distance(m) <= Math.max(m.r, touch ? 24 : 9))
      .sort((a,b) => distance(a)-distance(b))[0];
    if (closest) show(closest);
    else clear();
  }
  svg.onpointermove = e => { if (e.pointerType === "mouse") inspect(e,false); };
  svg.onpointerleave = e => { if (e.pointerType === "mouse") clear(); };
  svg.onclick = e => inspect(e,true);
  svg.onkeydown = e => { if (e.key === "Escape") clear(); };
}

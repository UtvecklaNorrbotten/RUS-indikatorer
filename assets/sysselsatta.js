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

export function drawDistribution(svg,width,{points,reference}) {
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
  const readout = label(6,37,"","start");
  for (const p of [...points].sort((a,b)=>b.total-a.total)) {
    const tip = p.name + ", " + formatValue(p.x) + " % kvinnor, " + formatValue(p.y) +
      " % eftergymnasial utbildning, " + formatValue(p.total) + " sysselsatta";
    const dot = svgNode(svg,"circle",{cx:x(p.x),cy:y(p.y),r:Math.min(23,width/20)*Math.sqrt(p.total/max),
      fill:profile.green,"fill-opacity":.73,stroke:"#254320",tabindex:0,role:"img","aria-label":tip});
    svgNode(dot,"title",{},tip);
    dot.onfocus = dot.onpointerenter = dot.onclick = () => {
      readout.textContent = p.code + "   " + formatValue(p.x) + " % / " + formatValue(p.y) + " %   (" + formatValue(p.total) + ")";
      dot.setAttribute("fill","#c35b10");
    };
    dot.onblur = dot.onpointerleave = () => { readout.textContent=""; dot.setAttribute("fill",profile.green); };
    label(x(p.x),y(p.y)-5,p.code).setAttribute("pointer-events","none");
  }
}

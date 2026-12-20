import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const configs = JSON.parse(await readFile("assets/indikatorer.json"));
for(const [id,c] of Object.entries(JSON.parse(await readFile("assets/dokumentindikatorer.json"))))
  configs[id]={...c,defaultView:c.map?"map":"trend"};
const browser = await chromium.launch({channel:"chrome"});
const failures = [];
const pages = Object.entries(configs).flatMap(([path,config])=>{
  const slugs = config.charts?.map(c=>c.slug) ?? (path==="3.2/1" ? ["utveckling"] : []);
  return [path+"/",...slugs.map(slug=>path+"/?diagram="+slug)].map(id=>[id,config]);
});
for (const [id, config] of pages) {
  const page = await browser.newPage({viewport:{width:1120,height:840}});
  page.setDefaultTimeout(5000);
  page.on("pageerror", e => failures.push([id,e.message]));
  page.on("console", msg=>{if(msg.type()==="error") console.log(id,msg.text().slice(0,320))});
  try {
    await page.goto("http://127.0.0.1:8080/"+id);
    const button = name=>page.getByRole("button",{name,exact:true}).first();
    await button("Visa som tabell").waitFor();
    await page.waitForFunction(()=>document.querySelector(".data-grid") && !document.querySelector(".download-option").disabled,null,{timeout:6000});
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    assert.equal(await page.locator(".controls:visible").count(),0);
    if(await button("Filter").isVisible()){
      await button("Filter").press("Enter");
      assert(await page.locator(".controls select:visible").count()>0);
      assert(await page.locator(".controls select:visible").evaluateAll(nodes=>nodes.every(n=>n.querySelectorAll("option:not(:disabled)").length>1)));
      await button("Filter").click();
    }
    const save = async name=>{
      console.log(id,name);
      await button("Ladda ned").click();
      await button(name).waitFor();
      const [d] = await Promise.all([page.waitForEvent("download",{timeout:15000}),button(name).click()]);
      const data = await readFile(await d.path());
      if(name.includes("PNG")) {
        assert.equal(data.readUInt32BE(16),1600);
        const height = data.readUInt32BE(20);
        console.log("PNG",id,height);
        if (name.startsWith("Karta")) assert.equal(height,1000);
        else assert(height>200 && height<=1000);
        if(id==="2.2/5/" && page.viewportSize().width===1600) assert(height<900);
      } else assert(data.length>50);
    };
    await save(config.defaultView==="map"?"Karta (PNG)":"Diagram (PNG)");
    await save("Valda data (CSV)");
    await save("Alla data (CSV)");
    if(id==="2.2/5/"){
      await page.setViewportSize({width:1600,height:950});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))));
      await save("Diagram (PNG)");
    }
    if(config.map){
      if(config.defaultView==="map"){
        await button("Tidsserie").click();
        await save("Diagram (PNG)");
      }
      await button(config.mapLabel??"Karta").click();
      const slider=page.locator(".map-year-control input:visible");
      if (await slider.count()) {
        await slider.press("Home");
        assert.equal(await slider.inputValue(),"0");
      }
      if(id==="1.1/1/" || !config.dimensions.length) assert(!await button("Filter").isVisible());
      await save("Karta (PNG)");
      assert.equal(await page.locator("svg.map:visible path[data-region]").count(),14);
    }
    await page.setViewportSize({width:360,height:740});
    await page.mouse.move(0,0);
    assert.equal(await page.locator("table:visible").count(),0,"Tabell synlig före val");
    assert(await page.locator("svg:visible").count()>0,"Figuren saknas");
    await button("Visa som tabell").click();
    assert(await page.locator(".data-grid:visible tbody tr").count()>0);
    await page.setViewportSize({width:360,height:740});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if (config.map) {
      await button("Visa karta").click();
      const path=page.locator("svg.map path[data-region]").first();
      await path.focus();
      await path.press("Enter");
      await page.locator(".map-touch-tip:visible").waitFor();
      await button("Visa tidsserie").click();
      await page.locator("svg.chart:visible").first().waitFor();
    }
    await page.reload();
    await button("Visa som tabell").waitFor();
    await page.waitForFunction(()=>document.querySelector(".data-grid") && !document.querySelector(".download-option").disabled);
    assert.equal(await page.locator("table:visible").count(),0,"Synlig tabell vid mobilstart");
    assert.equal(await page.locator(".controls:visible").count(),0);
    assert(await page.locator("svg.chart:visible,svg.map:visible,.powerbi-plots svg:visible").count()>0);
    await button("Visa som tabell").click();
    assert(await page.locator(".data-grid:visible tbody tr").count()>0);
    console.log("OK",id);
  } catch(e) { failures.push([id,e.message.slice(0,320)]); }
  await page.close();
}
await browser.close();
console.log(JSON.stringify(failures));
assert.equal(failures.length,0);

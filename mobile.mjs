import { chromium } from 'playwright';
import fs from 'node:fs';
const browser=await chromium.launch({channel:'chrome'});
const errors=[];
const paths=fs.readdirSync('.', {recursive:true}).filter(p=>/^\d\.\d\/\d.*\/index\.html$/.test(p));
for(const width of [375,320,430]){
 const page=await browser.newPage({viewport:{width,height:800},hasTouch:true,isMobile:true});
 page.setDefaultTimeout(5000);
 page.on('pageerror',e=>errors.push(String(e)));
 for(const path of width===375?paths:['2.2/1/index.html']){
 if(path==='4.4/2/index.html')continue;
 try{
 await page.goto('http://127.0.0.1:8080/'+path);
 const btn=name=>page.getByRole('button',{name,exact:true}).first();
 await btn('Visa som tabell').waitFor();
 await page.evaluate(()=>document.fonts.ready.then(()=>true));
 if(path==='2.2/1/index.html'){
 await btn('Fyrfältare').tap();
 const dots=page.locator('svg.chart circle');
 await dots.first().waitFor();await page.waitForTimeout(200);
 if(await dots.count()!==15)throw Error('circles');
 for(const dot of await dots.all()){
 await dot.scrollIntoViewIfNeeded();
 const box=await dot.boundingBox();
 await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
 await page.waitForTimeout(100);
 const name=await page.locator('.branch-info strong').innerText();
 if(!(await dot.getAttribute('aria-label')).startsWith(name+','))errors.push([width,path,name,await dot.getAttribute('aria-label')]);
 }
 }
 const size=()=>page.evaluate(()=>[document.querySelector('main').offsetHeight,document.documentElement.scrollWidth]);
 const before=await size();await btn('Visa som tabell').tap();const after=await size();
 if(before[1]>width+1||after[1]>width+1||after[0]>before[0]+1)errors.push([width,path,before,after]);
 console.log(width,path,before,after);
 }catch(e){errors.push([width,path,String(e).slice(0,160)])}
 }
 await page.close();
}
await browser.close();
console.log('RESULTS',JSON.stringify(errors));
if(errors.length)process.exitCode=1;

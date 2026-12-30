import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
for(const width of [320,375,768,1120]){
 const page=await browser.newPage({viewport:{width,height:820},hasTouch:width<700,isMobile:width<700});
 page.setDefaultTimeout(5000);
 const base='http://127.0.0.1:8080/';
 async function check(){
 await page.getByText('Visa som tabell',{exact:true}).waitFor();
 const size=await page.evaluate(()=>[document.documentElement.scrollWidth,document.querySelectorAll('svg.chart').length,document.querySelector('h1').innerText]);
 console.log(width,...size);assert(size[0]<=width+1);assert.equal(size[1],1);
 }
 for(const [id,a,b] of [['3.1/3','Nystartade företag','Konkurser'],['4.2/3','Godshantering','Ankommande fartyg']]){
 await page.goto(base+id+'/');await check();
 for(const name of [b,a]){
 await page.getByRole('link',{name,exact:true}).click();
 await page.locator('nav [aria-current=page]').getByText(name,{exact:true}).or(page.locator('nav [aria-current=page]').filter({hasText:name})).first().waitFor();
 await check();
 }}
 await page.goto(base+'2.1/1/');await check();
 const select=page.getByLabel('Välj fråga',{exact:true});
 for(const value of ['rekryteringsutfall','anstallningsplaner','rekryteringsaktivitet']){
 await select.selectOption(value);await page.waitForURL('**/?diagram='+value);await check();assert.equal(await select.inputValue(),value);
 assert(await page.locator('.question-text').isVisible() || await select.evaluate(el=>el.selectedOptions[0].text.endsWith('?')));
 }
 await page.close();
}
await browser.close();
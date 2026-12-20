"""Verifierar diagram, kommunval, hamnjämförelse och CSV mot publicerat datapaket."""
import os,csv,io,json,math,http.server,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
    browser=p.chromium.launch(**({'executable_path':os.environ['RUS_CHROMIUM']} if os.environ.get('RUS_CHROMIUM') else {}))
    for width in [1400,390]:
        for indicator in ['4.1/3','4.2/2','4.2/3','4.2/3/fartyg']:
            page=browser.new_page(viewport={'width':width,'height':1000},accept_downloads=True)
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{server.server_port}/{indicator}/')
            page.wait_for_selector('tbody tr',state='attached')
            assert not page.evaluate('document.documentElement.scrollWidth > innerWidth'),(width,indicator)
            if indicator=='4.1/3':
                assert page.locator('svg.map path[data-region]').count()==14
                page.locator('svg.map path[data-region="2580"]').dispatch_event('click')
                if width<=700:page.get_by_role('button',name='Visa tidsserie').click()
            else:
                page.get_by_role('button',name='Filter',exact=True).click()
                assert page.get_by_role('combobox',name='Flygplats' if indicator=='4.2/2' else 'Hamn',exact=True).input_value()=='__compare'
                assert page.locator('tbody tr').count()==(5 if indicator=='4.2/2' else 2)
            data=json.loads(Path(indicator,'data.json').read_text());dims=list(data['dimensions']);expected={}
            config=json.loads(Path('assets/indikatorer.json').read_text())[indicator]
            for s in data['series']:
                parts=tuple((config['dimensions'][i].get('totalLabel') if data['dimensions'][d][s[i+1]]==config['dimensions'][i].get('total') else data['dimensions'][d][s[i+1]]) for i,d in enumerate(dims))
                for year,v in zip(data['years'],s[-1]):expected[(str(year),s[0],*parts)]=v
            page.get_by_text('Ladda ned',exact=True).click()
            with page.expect_download() as download:page.get_by_role('button',name='Valda data (CSV)',exact=True).click()
            records=list(csv.reader(io.StringIO(Path(download.value.path()).read_text(encoding='utf-8-sig')),delimiter=';'))
            for row in records[1:]:
                key=(row[0],row[1],*row[3:3+len(dims)]);v=expected[key];actual=row[3+len(dims)]
                assert (actual=='' if v is None else math.isclose(float(actual.replace(',','.')),v,abs_tol=1e-8)),(key,v,actual)
            assert not errors,errors
            print('OK',width,indicator,len(records)-1)
            page.close()
    browser.close()
server.shutdown()

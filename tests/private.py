import io
import threading
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import os
import shutil
import zipfile
from playwright.sync_api import sync_playwright
from datetime import datetime, timedelta, timezone

def xml():
    items=[]
    for i in range(14):
        day=datetime.now(timezone.utc)-timedelta(days=i+1)
        for t,source in [('SleepAnalysis','Zepp Demo'),('HeartRate','Phone Demo')]:
            key='HKCategoryTypeIdentifier' if t=='SleepAnalysis' else 'HKQuantityTypeIdentifier'
            value='HKCategoryValueSleepAnalysisAsleep' if t=='SleepAnalysis' else '60'
            items.append(f'<Record type="{key}{t}" sourceName="{source}" startDate="{day:%Y-%m-%d} 02:00:00 +0100" endDate="{day:%Y-%m-%d} 09:00:00 +0100" value="{value}" unit="count/min"/>')
    return ('<HealthData>'+''.join(items)+'</HealthData>').encode()

with sync_playwright() as pw:
    if os.getenv('PULSO_WEBKIT')=='1':
        browser=pw.webkit.launch()
        c=browser.new_context(**pw.devices['iPhone 11'])
    else:
        browser=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'))
        c=browser.new_context(viewport={'width':414,'height':896})
    p=c.new_page()
    errors=[]
    calls=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    c.on('request',lambda r:calls.append((r.method,r.url)))
    p.set_default_timeout(10000)
    # Un servidor independiente permite probar también WebKit sin simular red
    # a través del protocolo de automatización.
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory='dist'))
    origin='http://127.0.0.1:'+str(server.server_port)+'/'
    threading.Thread(target=server.serve_forever,daemon=True).start()
    p.goto(origin+'real/')
    p.evaluate('navigator.serviceWorker.ready.then(() => true)')
    p.reload()
    p.wait_for_selector('#file',state='attached')
    assert p.evaluate('Boolean(navigator.serviceWorker.controller)')
    f=io.BytesIO()
    with zipfile.ZipFile(f,'w',zipfile.ZIP_DEFLATED) as z:
        z.writestr('apple_health_export/export.xml',xml())
        z.writestr('apple_health_export/export_cda.xml','<ClinicalDocument/>')
        z.writestr('apple_health_export/routes/test.gpx','<gpx/>')
    server.shutdown()
    server.server_close()
    if os.getenv('PULSO_WEBKIT')!='1':
        c.set_offline(True)
    p.reload()
    p.set_input_files('#file',{'name':'synthetic.zip','mimeType':'application/zip','buffer':f.getvalue()})
    try:
        p.wait_for_selector('#source')
    except Exception:
        print(p.inner_text('#status'),errors,flush=True)
        raise
    p.select_option('#source','0')
    p.wait_for_selector('#results')
    assert '7 h 0 min' in p.inner_text('#overview')
    assert 'Sin dato' in p.inner_text('#overview')
    p.select_option('#question','activity')
    assert 'no aporta pasos' in p.inner_text('#answer')
    assert 'Zepp' not in p.inner_text('#diagnostic')
    assert 'Zepp' not in p.evaluate('JSON.stringify(localStorage)')
    for i in range(10):
        p.locator('#sleep select').nth(i).select_option('yes' if i<5 else 'no')
    assert 'causalidad' in p.inner_text('#impact')
    for w in [320,375,414,1280]:
        p.set_viewport_size(dict(width=w,height=896))
        assert p.evaluate('document.documentElement.scrollWidth')<=w
    p.select_option('#source','1')
    p.wait_for_selector('text=Sin sueño interpretable')
    assert '60 lpm' in p.inner_text('#metrics')
    p.click('#clear')
    assert p.is_hidden('#results') and 'Zepp Demo' not in p.content()
    assert not errors,errors
    assert all(m=='GET' and url.startswith((origin,'blob:'+origin)) and '?' not in url for m,url in calls),calls
    print('OK · Importación privada sin red')

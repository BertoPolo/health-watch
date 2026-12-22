import shutil
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox'])
 c=b.new_context(viewport={'width':414,'height':896},permissions=['clipboard-write','clipboard-read'])
 p=c.new_page()
 errors=[]; requests=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.on('request',lambda r:requests.append(r.url))
 p.set_default_timeout(3000)
 p.goto('http://127.0.0.1:4182/')
 p.wait_for_selector('#insight-title:not(:empty)')
 print(errors,p.locator('#insight-title').inner_text(),flush=True)
 p.wait_for_function('navigator.serviceWorker.controller !== null')
 for w in [320,375,414,1280]:
  p.set_viewport_size(dict(width=w,height=896))
  for tab in ['sleep','health','history','ai','journal','reader','summary']:
   p.click('[data-tab='+tab+']')
   assert p.evaluate('document.documentElement.scrollWidth')<=w,(w,tab,p.evaluate('document.documentElement.scrollWidth'))
 p.set_viewport_size(dict(width=414,height=896))
 for id in p.locator('#scenario option').evaluate_all('(a)=>a.map(x=>x.value)'):
  p.select_option('#scenario',id)
  print(id,p.inner_text('#insight-title'))
 p.select_option('#scenario','brief')
 p.click('[data-tab=sleep]')
 assert p.locator('#timeline .awake').count()==6
 p.select_option('#scenario','extended')
 assert p.locator('#timeline .awake').count()==1
 p.select_option('#scenario','unknown')
 assert p.is_hidden('#timeline')
 p.select_option('#scenario','stress')
 p.click('[data-tab=health]')
 p.select_option('#feeling','calm')
 assert 'tranquilo' in p.inner_text('#context')
 p.select_option('#scenario','long')
 p.click('[data-tab=history]')
 p.select_option('#window','30')
 assert p.locator('.history-line').count()==3
 p.click('[data-tab=ai]')
 p.select_option('#question','1')
 assert 'causalidad' in p.inner_text('#answer')
 p.click('[data-tab=summary]')
 p.select_option('#scenario','pattern')
 p.click('#exclude')
 p.reload()
 p.select_option('#scenario','pattern')
 assert p.is_disabled('#copy')
 p.click('#exclude')
 p.click('[data-tab=journal]')
 p.fill('#journal-note','PRUEBA PRIVADA <b>HTML</b>')
 p.click('#journal-form button')
 c.set_offline(True)
 p.reload()
 assert 'PRUEBA PRIVADA' in p.text_content('#journal-entries')
 p.click('[data-tab=ai]')
 p.click('#copy')
 assert 'SIMULACIÓN' in p.evaluate('navigator.clipboard.readText()') and 'PRUEBA PRIVADA' not in p.evaluate('navigator.clipboard.readText()')
 assert not errors,errors
 assert all(url.startswith('http://127.0.0.1:4182/') and '/api/' not in url for url in requests),requests
 print('OK')

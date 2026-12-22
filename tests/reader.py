"""Prueba integral de OCR local sobre una imagen sintética creada en memoria."""
import base64
import shutil
from playwright.sync_api import sync_playwright


def capture(page, lines, dark=True):
    encoded = page.evaluate("""([lines,dark])=>{
        const c=document.createElement('canvas');
        c.width=960; c.height=lines.length*110+60;
        const ctx=c.getContext('2d');
        ctx.fillStyle=dark?'#212327':'white';ctx.fillRect(0,0,c.width,c.height);
        ctx.font='bold 34px Arial';ctx.fillStyle=dark?'#dfdfdf':'#151515';
        lines.forEach((s,i)=>ctx.fillText(s,48,90+110*i));
        return c.toDataURL('image/jpeg',.9).split(',')[1];
    }""", [lines,dark])
    return {"name":"demo.jpg","mimeType":"image/jpeg","buffer":base64.b64decode(encoded)}


def scan(page, source):
    page.set_input_files('#photo',source)
    page.wait_for_function("!document.querySelector('#photo').disabled")
    status=page.inner_text('#ocr-status')
    assert not status.startswith('No se pudo'),status
    return page.inner_text('#readings')


def check(pw):
    browser=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'))
    context=browser.new_context(viewport={'width':414,'height':896})
    page=context.new_page()
    errors=[]
    calls=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    context.on('request',lambda r:calls.append((r.method,r.url)))
    page.goto('http://127.0.0.1:4182/')
    page.wait_for_function('navigator.serviceWorker.controller !== null')
    page.click('[data-tab=reader]')
    page.set_default_timeout(60000)
    lines=['NUMBER 12345678901234','FIRMWARE VERSION 2.4.0.1','CYBER SECURITY VERSION 1.2.3.4']
    result=scan(page,capture(page,lines))
    print(result)
    assert '2.4.0.1' in result and '1.2.3.4' in result and '123456789' not in result
    assert page.evaluate('document.documentElement.scrollWidth')<=414
    page.click('#forget')
    assert not page.inner_text('#readings')
    context.set_offline(True)
    page.reload()
    page.click('[data-tab=reader]')
    assert not page.inner_text('#readings')
    result=scan(page,capture(page,['HEART RATE 64 BPM','WASO 25 MIN','HRV 47 MS'],False))
    print(result)
    assert all(v in result for v in ['64 lpm','25 min','47 ms'])
    assert not scan(page,capture(page,['NUMBER 12345678901234','READ ME']))
    assert not errors,errors
    assert all(method=='GET' and url.startswith('http://127.0.0.1:4182/') for method,url in calls),calls
    assert '2.4.0.1' not in page.evaluate('JSON.stringify(localStorage)')
    browser.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        check(pw)

"""Usage: python ask-benchmark.py path/to/Hop-On-Ask-Test-Set.json > observations.json
Start the corresponding keyless release first. No model, credentials or recorded sessions.
"""
import hashlib,json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
raw=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(raw).hexdigest()=='4d055b64706c622924703ffe9578c80e5f7295bef615d9344e1c0567dea75f28'
cases=json.loads(raw)['cases']
assert len(cases)==44
origin='http://localhost:8787/'
observations={}
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None)
    page=browser.new_page()
    errors=[]
    page.on('pageerror',lambda _:errors.append('script'))
    def guard(route):
        url=route.request.url
        if url.startswith(origin) and not url.startswith((origin+'api/ask',origin+'api/steam')):
            return route.continue_()
        errors.append('network')
        return route.abort()
    page.route('**/*',guard)
    page.goto(origin)
    page.wait_for_selector('body[data-catalog=ready]')
    page.locator('header [data-act=ask]').click()
    assert page.locator('#aiMode').is_hidden()
    sample=False
    for c in cases:
        crew=c['group']=='crew' or c['id'] in ('C05','C06')
        if crew!=sample:
            page.locator('[data-act=sampleScope]').click()
            sample=crew
        page.fill('#crewQuestion',c['text'])
        page.press('#crewQuestion','Enter')
        if not c['text']:
            observations[c['id']]=[page.inner_text('#crewHint'),'','']
            continue
        reply=page.locator('#reply')
        assert reply.is_visible()
        out=reply.evaluate("""r=>[r.querySelector('p.sm').innerText,r.querySelector('#resultCount').innerText,
          [...r.querySelectorAll(':scope > p:not(.sm)')].map(p=>p.innerText).join(' ')]""")
        assert 'Local search' in out[0]
        observations[c['id']]=out
    browser.close()
    assert not errors
print(json.dumps(observations,ensure_ascii=False,indent=1))

"""Synthetic Gemini-only local backend. No provider requests, keys or browser profiles reused."""
import hashlib, os, secrets, subprocess
from playwright.sync_api import sync_playwright, expect

def check():
    origin = 'http://localhost:8787/'
    token, fixture = secrets.token_hex(32), secrets.token_hex(32)
    tester = hashlib.sha256(('tester:'+token).encode()).hexdigest()
    env = dict(os.environ, STEAM_API_KEY='', GEMINI_API_KEY=fixture, GEMINI_TESTERS=tester, NODE_OPTIONS='')
    server = subprocess.Popen(['node','start-private.mjs'],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    try:
        output = b''
        while b'Private local server ready' not in output:
            line = server.stdout.readline()
            if not line:
                raise RuntimeError()
            output += line
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None)
            for enrolled in (True,False):
                page = browser.new_page()
                page.set_default_timeout(18000)
                def guard(route):
                    url = route.request.url
                    if not url.startswith(origin) or url.startswith((origin+'api/ask',origin+'api/steam')):
                        return route.abort()
                    return route.continue_()
                page.route('**/*',guard)
                if enrolled:
                    page.add_init_script("localStorage.setItem('hop:identity',JSON.stringify({token:'"+token+"',me:{name:'',ids:[],mine:true,complete:false},groups:[],account:false}))")
                page.goto(origin)
                page.wait_for_selector('body[data-catalog=ready]')
                page.locator('[data-act="setup"]').click()
                expect(page.locator('.connections .state').first).to_have_text('Configured · unverified' if enrolled else 'Off for this browser')
                page.locator('[data-act="close"]').click()
                page.locator('#profile').click()
                expect(page.locator('[data-method="steam"]')).to_be_disabled()
                expect(page.locator('[data-method="manual"]')).to_have_attribute('aria-pressed','true')
                page.fill('#lookup','548430')
                page.locator('[data-act="toggle:548430"]').click()
                page.locator('[data-method="installed"]').click()
                page.locator('#files').set_input_files(dict(name='appmanifest_620.acf',mimeType='text/plain',buffer=b''))
                expect(page.locator('#choices button')).to_have_count(2)
                page.locator('[data-act="close"]').click()
                page.locator('[data-act="ask"]').first.click()
                consent = page.locator('#aiConsent')
                if enrolled:
                    expect(consent).to_be_visible()
                    expect(consent).not_to_be_checked()
                    consent.check()
                    page.reload()
                    page.wait_for_selector('body[data-catalog=ready]')
                    page.locator('[data-act="ask"]').first.click()
                    expect(consent).to_be_visible()
                    expect(consent).not_to_be_checked()
                else:
                    expect(consent).not_to_be_visible()
                if fixture in page.content()+page.evaluate('JSON.stringify(localStorage)'):
                    raise RuntimeError()
                page.context.close()
            browser.close()
    finally:
        server.terminate()
        tail = server.communicate(timeout=10)[0]
        if fixture.encode() in output+tail:
            raise RuntimeError()
try:
    check()
except Exception:
    raise SystemExit('Gemini-only browser regression. Check local prerequisites and port 8787.')
print('Gemini only passed in two fresh browser profiles. Opt-in resets, Steam off, manual and manifest picks work.')

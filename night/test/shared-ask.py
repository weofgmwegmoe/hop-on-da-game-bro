"""Synthetic provider only. Run in night with Node 24, Playwright and a free localhost:8787."""
import hashlib, os, secrets, shutil, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

origin='http://localhost:8787/'
# Exercise the real Worker with a test-only replacement for the provider transport.
# No provider URL, session credential or chat content is logged.
mock="""
async function synthetic(url,options,key){
 const request=JSON.parse(options.body)
 const q=request.contents[0].parts[0].text
 const headers=new Headers(options.headers)
 if(!['give us goosebumps','something eerie'].includes(q)||
    !url.startsWith('https://generativelanguage.googleapis.com/v1beta/models/')||
    new URL(url).search||headers.get('x-goog-api-key')!==key||
    [...headers].length!==2||headers.get('content-type')!=='application/json'||
    JSON.stringify(request.contents)!==JSON.stringify([{role:'user',parts:[{text:q}]}])||
    Object.keys(request).sort().join(',')!=='contents,generationConfig,systemInstruction'||
    /fixturehost|fixtureguest|739630|413150|[a-f0-9]{64}/i.test(options.body)||options.body.includes(key))
  throw Error('Unexpected transport')
 const text=JSON.stringify({understood:true,filters:['Horror'],exclude:[],budget:null,coop:false,
  free:false,owned:false,missing:false,each:false,inclusive:true})
 return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]})
}
"""
def start(folder,token,secret):
    for filename in ['start-private.mjs','logic.js','gemini.js','wrangler.jsonc']:
        shutil.copyfile(filename,folder/filename)
    shutil.copytree('public',folder/'public')
    worker=Path('worker.js').read_text()
    old='askGemini(question,env.GEMINI_API_KEY,fetch,'
    if worker.count(old)!=1: raise RuntimeError()
    worker=worker.replace(old,'askGemini(question,env.GEMINI_API_KEY,(url,opts)=>synthetic(url,opts,env.GEMINI_API_KEY),')
    (folder/'worker.js').write_text(worker+mock)
    # Prevent any accidental external fetch even if the production transport changes.
    (folder/'gemini.js').write_text('const fetch=()=>{throw Error("Blocked")} \n'+Path('gemini.js').read_text())
    env=dict(os.environ,STEAM_API_KEY='',GEMINI_API_KEY=secret,NODE_OPTIONS='',HOP_SHARE_ASK='rooms',
             GEMINI_TESTERS=hashlib.sha256(('tester:'+token).encode()).hexdigest())
    return subprocess.Popen(['node','start-private.mjs'],cwd=folder,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)

def query(page,question,label):
    page.fill('#crewQuestion',question)
    page.locator('#crewQuestion').press('Enter')
    expect(page.locator('#reply')).to_contain_text(label,timeout=15000)
    expect(page.locator('#reply .pick')).to_have_count(1)
    expect(page.locator('#reply .pick')).to_contain_text('Phasmophobia')

def check(browser,hosttoken,secret):
    errors=[]
    def new():
        page=browser.new_page()
        page.set_default_timeout(18000)
        page.on('pageerror',lambda _:errors.append('script'))
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin) else r.abort())
        return page
    host=new()
    host.add_init_script("localStorage.setItem('hop:identity',JSON.stringify({token:'"+hosttoken+"',me:{name:'',ids:[],mine:true,complete:false},groups:[],account:false}))")
    host.goto(origin)
    host.locator('header nav [data-act=home]').click()
    host.locator('#dash [data-act="new"]').click()
    def add(page,name):
        page.fill('#nick',name)
        for app in ['739630','413150']:
            page.fill('#lookup',app)
            page.locator('[data-act="toggle:'+app+'"]').click()
        page.locator('[data-act="apply"]').click()
    add(host,'FixtureHost')
    host.wait_for_selector('#secret')
    invite=host.input_value('#secret')
    if not invite.startswith(origin+'#'): raise RuntimeError()
    host.locator('[data-act="close"]').click()
    a,b=new(),new()
    def direct(page,consent=True):
        return page.evaluate("""async ([room,consent])=>{
          const token=JSON.parse(localStorage.getItem('hop:identity')).token
          const r=await fetch('/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},
           body:JSON.stringify({room,token,consent,question:'give us goosebumps',askHost:true})})
          return (await r.json()).reason
        }""",[invite.split('#')[1],consent])
    for page,name in [(a,'FixtureGuest'),(b,'Chill')]:
        page.goto(invite)
        page.wait_for_selector('#nick')
        assert direct(page)=='local'
        add(page,name)
        expect(page.locator('dialog')).not_to_be_visible()
        assert direct(page,False)=='local'
        page.locator('header [data-act="ask"]').click()
        expect(page.locator('#aiConsent')).to_be_visible()
        expect(page.locator('#aiConsent')).not_to_be_checked()
        page.locator('[data-act="setup"]').click()
        expect(page.locator('#panel')).not_to_contain_text('tester ID')
        page.locator('[data-act="close"]').click()
        page.check('#aiConsent')
    b.fill('#crewQuestion','chill horror')
    b.locator('#crewQuestion').press('Enter')
    expect(b.locator('#reply')).to_contain_text('Kept local for privacy')
    for page,q in [(a,'Give us  goosebumps!'),(b,'Something eerie?')]:
        query(page,q,'Gemini filters')
        expect(page.locator('#reply')).to_contain_text('Check access')
        assert secret not in page.content()+page.evaluate('JSON.stringify(localStorage)')
    print('Two ordinary members used synthetic Gemini filters on real crew data. Private names, nonmembers and missing consent stayed local.')
    for reason,label in [('unclear','Gemini could not classify'),('quota','Shared limit'),('personal','Your daily Ask limit'),('unavailable','Gemini unavailable'),('rate','Minute limit')]:
        a.route('**/api/ask',lambda r:r.fulfill(json={'reason':reason}),times=1)
        query(a,'horror',label)
    b.on('dialog',lambda dialog:dialog.accept())
    b.locator('header nav [data-act=home]').click()
    b.locator('#dash [data-act="leave"]').click()
    expect(b.locator('#roomLabel')).to_contain_text('Sample crew')
    assert direct(b)=='local'
    assert not errors
    print('Fallback UI retained local results for invalid, capped, rate and unavailable responses. Former member rejected.')
def run():
    token,secret=secrets.token_hex(32),secrets.token_hex(32)
    with tempfile.TemporaryDirectory(dir='.') as root:
        server=start(Path(root),token,secret)
        log=b''
        try:
            while b'Private local server ready' not in log:
                line=server.stdout.readline()
                if not line: raise RuntimeError()
                log+=line
            with sync_playwright() as pw:
                browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None)
                check(browser,token,secret)
                browser.close()
        finally:
            server.terminate()
            log+=server.communicate(timeout=10)[0]
            if any(value.encode() in log for value in [secret,token,'FixtureGuest','goosebumps']):raise RuntimeError()
try:
    run()
except Exception as exc:
    import traceback
    lines=[str(t.lineno) for t in traceback.extract_tb(exc.__traceback__) if t.filename==__file__]
    raise SystemExit('Synthetic shared Ask regression at test lines '+','.join(lines))

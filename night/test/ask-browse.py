import http.server,threading,os
from playwright.sync_api import sync_playwright
class Local(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
 def do_POST(self):
  self.send_response(200); self.end_headers(); self.wfile.write(b'{}')
os.chdir('public')
srv=None if os.getenv('HOP_LOCAL_ENTRY')=='1' else http.server.ThreadingHTTPServer(('127.0.0.1',0),Local)
if srv: threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None)
 p=b.new_page()
 url='http://localhost:8787' if os.getenv('HOP_LOCAL_ENTRY')=='1' else 'http://127.0.0.1:'+str(srv.server_port)
 p.add_init_script('''const originalFetch=window.fetch
 const gate=new Promise(resolve=>window.releaseCatalog=resolve)
 window.fetch=(url,opts)=>url==='games.bin'&&sessionStorage.getItem('loaded')!=='1'
   ?gate.then(()=>originalFetch(url,opts)):originalFetch(url,opts)''')
 blocked=[]
 def local_only(route):
  path=route.request.url
  if path.startswith(url+'/') and not path.endswith(('/api/ask','/api/steam')):
   return route.continue_()
  blocked.append(True)
  return route.abort()
 p.route('**/*',local_only)
 p.goto(url)
 p.locator('header nav [data-act=ask]').click()
 assert p.locator('#crewQuestion').is_visible()
 p.fill('#crewQuestion','four-player horror under $15 that we can play tonight')
 p.press('#crewQuestion','Enter')
 assert 'Opening the catalog' in p.locator('#crewHint').inner_text()
 p.evaluate("sessionStorage.setItem('loaded','1');window.releaseCatalog()")
 p.wait_for_selector('body[data-catalog=ready]')
 assert 'Add games in My library' in p.locator('#reply').inner_text()
 assert p.locator('#aiMode').is_hidden()
 def solo(q,count,clue):
  p.fill('#crewQuestion',q)
  p.press('#crewQuestion','Enter')
  reply=p.locator('#reply').inner_text()
  assert 'Local search' in reply and clue in reply,(q,reply[:170])
  assert p.locator('#resultCount').inner_text().startswith(f'{count:,} match')
  assert p.locator('.pick').count()==min(count,10)
  print('Fresh Ask',q,count,clue)
 def solo_ids():
  return p.locator('.pick').evaluate_all('rows=>rows.map(b=>b.dataset.act)')
 p.fill('#crewQuestion','like silent hill visually under $20')
 p.press('#crewQuestion','Enter')
 p.get_by_role('button',name='SILENT HILL 2 · AppID 2124490').press('Enter')
 assert 'Best Visual Match' in p.locator('#reply').inner_text()
 p.locator('.pick').first.press('Enter')
 assert 'Editorial evidence checked' in p.locator('#panel').inner_text()
 p.keyboard.press('Escape')
 p.fill('#crewQuestion','find me games like last of us')
 p.press('#crewQuestion','Enter')
 assert p.locator('#resultCount').inner_text()=='Choose a reference game'
 assert p.locator('.pick').count()==0
 p.get_by_role('button',name='The Last of Us™ Part II Remastered · AppID 2531310').press('Enter')
 assert 'Like The Last of Us™ Part II Remastered' in p.locator('#reply').inner_text()
 assert 'shared ·' in p.locator('.pick').first.inner_text()
 solo('Portal 2',1,'per copy')
 p.locator('.pick').click()
 assert 'US snapshot' in p.locator('#panel').inner_text()
 assert not p.locator('#panel [data-act^="vote:"]').count()
 p.keyboard.press('Escape')
 solo('The Crew 2',1,'per copy')
 solo('horror',24929,'Horror')
 initial=solo_ids()
 p.locator('#reply').get_by_role('button',name='Next',exact=True).press('Enter')
 assert '24,929 matches · Page 2' in p.locator('#resultCount').inner_text()
 assert len(solo_ids())==10 and set(initial).isdisjoint(solo_ids())
 p.locator('#reply').get_by_role('button',name='Previous',exact=True).press('Enter')
 assert solo_ids()==initial
 p.get_by_role('button',name='Edit question').press('Enter')
 assert p.evaluate("document.activeElement.id==='crewQuestion' && document.activeElement.value==='horror'")
 solo('Action + Horror',12134,'Horror · Action')
 solo('free',16838,'Free')
 solo('under $15',126586,'Under $15')
 solo('co-op for 4',21,'4 players')
 assert all('Verified limit' in row for row in p.locator('.pick').all_inner_texts())
 solo('220',1,'Unverified limit')
 solo('scary co-op for 4 under $15',2,'Under $15')
 solo('horror no PvP',24063,'No PvP')
 solo('horror with crossplay',0,'Cannot verify')
 solo('horror for 99',0,'No verified matches')
 solo('what do we all own?',0,'Add games in My library')
 p.get_by_role('button',name='Add my games').click()
 assert p.locator('[data-method="manual"]').is_visible()
 p.keyboard.press('Escape')
 p.get_by_role('button',name='Browse catalog').click()
 assert p.locator('#question').is_visible()
 p.locator('header nav [data-act=ask]').click()
 p.fill('#crewQuestion','something funny we can play with 3 friends')
 p.press('#crewQuestion','Enter')
 p.locator('[data-act="askSize:1"]').press('Enter')
 assert 'Funny · 4 players' in p.locator('#reply').inner_text()
 p.get_by_role('button',name='Try sample crew').click()
 p.fill('#crewQuestion','four-player horror under $15 that we can play tonight')
 p.press('#crewQuestion','Enter')
 assert 'Ready now' in p.locator('#reply').inner_text()
 assert 'Lethal Company' not in p.locator('#reply').inner_text()
 assert 'Under $15 total' in p.locator('#reply').inner_text()
 p.locator('header nav [data-act=browse]').click()
 print('delayed catalog navigation and queued crew budget passed')
 for scope in ['sample','empty']:
  if scope=='empty':
   p.evaluate("localStorage.setItem('hop:local', JSON.stringify([{name:'Me',mine:true,ids:[],complete:false}]))")
   p.reload();p.wait_for_selector('body[data-catalog=ready]')
  nav=p.locator('header nav')
  p.locator('#catalogForm button').click()
  assert 'Enter a title' in p.locator('#searchHint').inner_text()
  assert p.evaluate('document.activeElement.id')=='question'
  nav.get_by_role('button',name='Ask',exact=True).click()
  assert p.locator('#assistantView').is_visible()
  assert p.evaluate('document.activeElement.id')=='crewQuestion'
  assert p.locator('#ask').evaluate("e=>getComputedStyle(e).outlineStyle==='solid'")
  assert nav.locator('[aria-current]').inner_text()=='Ask'
  p.locator('#ask button').click()
  assert 'Type a question' in p.locator('#crewHint').inner_text()
  if scope=='sample':p.get_by_role('button',name='Try sample crew').click()
  p.fill('#crewQuestion','Scary co-op under $15')
  p.press('#crewQuestion','Enter')
  assert p.locator('#reply').evaluate("e=>e.getBoundingClientRect().top>=0&&e.getBoundingClientRect().top<innerHeight")
  if scope=='sample':
   assert 'Under $15 total' in p.locator('#reply').inner_text()
   assert 'Lethal Company' in p.locator('#reply').inner_text()
   assert 'excluded from matches' in p.locator('#reply').inner_text()
   assert not any('Lethal Company' in card for card in p.locator('.pick').all_inner_texts())
   assert '$9.99' in p.locator('#reply').inner_text()
  else:
   assert 'Under $15' in p.locator('#reply').inner_text() and p.locator('.pick').count()>0
  for i in range(3):
   p.locator('#quick button').nth(i).press('Enter')
   assert p.locator('.pick').count()>0
  p.get_by_role('button',name='← Back to Search Games').click()
  assert p.evaluate('document.activeElement.id')=='question'
  p.fill('#question','620')
  p.locator('#catalogForm button').click()
  assert 'Portal 2' in p.locator('.pick').first.inner_text()
  nav.get_by_role('button',name='Ask',exact=True).press('Enter')
  assert p.evaluate('document.activeElement.id')=='crewQuestion'
  assert not p.locator('#crewQuestion').input_value()
  nav.get_by_role('button',name='Search Games',exact=True).press('Enter')
  assert 'Portal 2' in p.locator('.pick').first.inner_text()
  print(scope,'focus, blank submissions, crew starters, budget, catalog AppID and return passed')
  for i,q in enumerate( ['  HoRRoR  ','action','RPG','strategy','cozy','Portal 2','stardew val','scary co-op for 4 under $15','horror with crossplay','horror for 99','what do we all own?']):
   p.fill('#question',q);p.press('#question','Enter')
   expected={'sample':[10,10,10,10,10,1,1,2,0,0,0],'empty':[10,10,10,10,10,1,1,2,0,0,0]}
   assert p.locator('.pick').count()==expected[scope][i],(scope,q,p.locator('.pick').count())
   print(scope,q,p.locator('.pick').count(),p.locator('#reply').inner_text().replace('\n',' ')[len(q):][:99])
  def ids():
   return p.locator('.pick').evaluate_all('els=>els.map(e=>e.dataset.act)')
  def submit(q):
   p.fill('#question',q);p.press('#question','Enter')
  def jump(label):
   p.get_by_role('button',name=label,exact=True).press('Enter')
   assert p.locator('#resultCount').evaluate('e=>e===document.activeElement')
  submit('horror')
  count=p.locator('#resultCount')
  first=ids(); initial=count.inner_text()
  print(scope,initial)
  assert first[:4]==['game:550','game:548430','game:1966720','game:739630']
  assert '97.6% positive' in p.locator('.pick').first.inner_text()
  assert 'Reviews unavailable' in p.locator('.pick').nth(4).inner_text()
  p.locator('.pick').first.click()
  assert '03:43:17 UTC' in p.locator('#panel').inner_text()
  p.keyboard.press('Escape')
  p.locator('#reply .reviewSort').select_option('standard')
  assert count.inner_text()==initial
  p.locator('#reply .reviewSort').select_option('best')
  assert ids()==first
  p.get_by_role('button',name='Current Deals',exact=True).press('Enter')
  assert 'Live package prices are unavailable' in p.locator('#saleResults').inner_text()
  assert p.locator('#dealSort').input_value()=='discount'
  p.locator('#dealSort').select_option('reviewed')
  assert '500 Steam reviews' in p.locator('#saleResults').inner_text()
  assert 'No verified offers' in p.locator('#saleResults').inner_text()
  assert p.locator('#saleResults a').count()==0
  assert p.get_by_role('link',name='Check Steam specials').get_attribute('href')=='https://store.steampowered.com/search/?specials=1'
  p.get_by_role('button',name='Back to catalog').click()
  assert not p.locator('dialog').is_visible()
  assert ids()==first
  print(scope,'deals keyboard, both empty views and return passed')
  jump('Next')
  assert not set(first).intersection(ids()) and 'Page 2 ' in count.inner_text()
  assert initial.split(' · ')[0]==count.inner_text().split(' · ')[0]
  jump('Previous')
  assert first==ids()
  p.locator('#jumpResults input').fill('100')
  p.locator('#jumpResults input').press('Enter')
  assert 'Page 100 ' in count.inner_text() and len(ids())==10
  jump('Last')
  assert 0<len(ids())<=10 and p.get_by_role('button',name='Next',exact=True).is_disabled()
  submit('horror')
  assert first==ids() and initial==count.inner_text()
  jump('Shuffle')
  shuffled=ids()
  jump('Next')
  assert not set(shuffled).intersection(ids())
  jump('First')
  assert shuffled==ids() and 'Shuffled' in count.inner_text()
  submit('scary co-op for 4 under $15')
  eligible=ids()
  jump('Shuffle')
  assert sorted(eligible)==sorted(ids()) and len(ids())==2
  submit('horror for 99')
  assert not ids() and '0 matches' in count.inner_text()
  submit('Action + Horror + Comedy')
  assert '1,131 matches' in count.inner_text()
  assert ids()[0]=='game:1966720'
  typed=ids()
  jump('Next')
  typed_next=ids()
  assert not set(typed).intersection(typed_next)
  submit('Action + Horror + Comedy no PvP')
  without=ids()
  assert '1,015 matches' in count.inner_text()
  p.locator('[data-act=blendOpen]').press('Enter')
  assert p.locator('#genres input').count()==30
  for tag in ('Action','Horror','Funny (Comedy)'):
   p.get_by_role('checkbox',name=tag,exact=True).press('Space')
  p.fill('#question','')
  jump('Search with tags')
  assert ids()==typed and '1,131 matches' in count.inner_text()
  jump('Next')
  assert ids()==typed_next
  submit('no PvP')
  assert ids()==without and '1,015 matches' in count.inner_text()
  p.get_by_role('checkbox',name='Racing',exact=True).check()
  submit('for 4 under $15 no PvP')
  assert not ids()
  jump('Omit Racing')
  assert ids()==['game:1966720'] and 'Omitted Racing' in p.locator('#reply').inner_text()
  jump('Back to exact matches')
  assert not ids()
  p.get_by_role('button',name='Remove Racing',exact=True).click()
  assert ids()==['game:1966720']
  print(scope,'blend parity, exclusions, keyboard, pages and explicit relaxation passed')
 assert not blocked
 b.close()
if srv: srv.shutdown()

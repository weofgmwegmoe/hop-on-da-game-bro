"""Local room result check with two isolated Chromium profiles and synthetic picks."""
import os
from playwright.sync_api import sync_playwright, expect
origin='http://localhost:8787'
def click(page,action):
    page.locator('[data-act="'+action+'"]').first.click()
def join(page,name):
    page.fill('#nick',name)
    for game in ['548430','413150','550','220']:
        page.fill('#lookup',game)
        click(page,'toggle:'+game)
    page.fill('#lookup','')
    page.check('#selectedOnly')
    page.select_option('[data-copy="548430"]','1')
    for app in ['550','220']:
        page.select_option('[data-copy="'+app+'"]','1')
    if name=='PrivateHost':
        page.select_option('[data-copy="413150"]','1')
    click(page,'apply')
def vote(page,appid):
    page.locator('.game[data-act="game:'+appid+'"]').click()
    click(page,'vote:'+appid)
    expect(page.locator('dialog')).not_to_be_visible()
def tied(page):
    expect(page.locator('#heading')).to_have_text('Tied at 3 points')
    expect(page.locator('#decision')).to_contain_text('No final pick')
    assert not page.locator('#planText,[data-act="copyPlan"]').count()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None)
    a,b=browser.new_page(),browser.new_page()
    errors=[]
    for p in (a,b):
        p.on('pageerror',lambda _: errors.append('script'))
        p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
        p.set_default_timeout(16000)
    a.context.grant_permissions(['clipboard-write','clipboard-read'],origin=origin)
    a.goto(origin)
    a.locator('header nav [data-act=home]').click()
    a.locator('#dash [data-act="new"]').click()
    join(a,'PrivateHost')
    a.wait_for_selector('#secret')
    invite=a.input_value('#secret')
    assert invite.startswith(origin+'/#')
    click(a,'close')
    b.goto(invite)
    b.wait_for_selector('#nick')
    join(b,'PrivateGuest')
    expect(b.locator('dialog')).not_to_be_visible()
    vote(b,'413150')
    click(a,'result')
    expect(a.locator('#heading')).to_have_text('1 of 2 voted')
    assert not a.locator('#planText').count()
    click(a,'close')
    vote(a,'548430')
    click(a,'result')
    tied(a)
    click(a,'close')
    vote(b,'548430')
    a.bring_to_front()
    click(a,'result')
    expect(a.locator('#heading')).to_have_text('We’re playing')
    preview=a.input_value('#planText')
    assert all(t in preview for t in ['Deep Rock Galactic','2 of 2 ranked','6 points','declared','$0 additional cost'])
    assert not any(t in preview for t in ['PrivateHost','PrivateGuest',invite,'localhost'])
    link='https://store.steampowered.com/app/548430/'
    assert preview.endswith(link) and a.locator('#decision a').get_attribute('href')==link
    click(a,'copyPlan')
    expect(a.locator('#error')).to_have_text('Copied.')
    assert a.evaluate('navigator.clipboard.readText()')==preview
    print('Two-member room, pending, tie, winner, tally, link and clipboard readback passed')
    b.bring_to_front()
    click(b,'result')
    expect(b.locator('#heading')).to_have_text('We’re playing')
    assert b.input_value('#planText')==preview
    b.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error()}}})")
    click(b,'copyPlan')
    expect(b.locator('#error')).to_contain_text('Ctrl+C')
    assert b.locator('#planText').evaluate('e=>e.selectionStart===0 && e.selectionEnd===e.value.length')
    click(b,'close')
    vote(b,'413150')
    a.bring_to_front()
    if a.locator('[data-act="copyPlan"]').count():
        click(a,'copyPlan')
    tied(a)
    assert a.evaluate('navigator.clipboard.readText()')==preview
    click(a,'close')
    vote(a,'413150')
    click(a,'result')
    expect(a.locator('#heading')).to_have_text('Vote winner')
    partial=a.input_value('#planText')
    assert 'Stardew Valley' in partial and 'Total unavailable' in partial and '$0' not in partial
    click(a,'close')
    b.locator('.person').filter(has_text='PrivateGuest').click()
    b.fill('#lookup','413150')
    click(b,'toggle:413150')
    b.check('#full')
    click(b,'apply')
    expect(b.locator('dialog')).not_to_be_visible()
    click(a,'result')
    expect(a.locator('#heading')).to_have_text('Vote winner')
    estimate=a.input_value('#planText')
    assert 'Estimated $14.99' in estimate and 'US snapshot 2026-12-02' in estimate and 'Current total unavailable' in estimate
    click(a,'close')
    print('Confirmed gap shows dated estimate without a live total')
    for app,label in [('550','Estimated limit'),('220','Player limit unknown')]:
        vote(a,app)
        vote(b,app)
        click(a,'result')
        expect(a.locator('#heading')).to_have_text('Vote winner')
        text=a.input_value('#planText')
        assert label in text and '$0 additional cost' in text and 'Confirm the player limit' in text
        assert 'We’re playing' not in text
        click(a,'close')
    click(a,'tab:Ready now')
    expect(a.locator('.game')).to_have_count(0)
    click(a,'random')
    expect(a.locator('#notice')).to_contain_text('No verified')
    print('Estimated and unknown caps excluded from Ready now and random choices')
    assert not errors
    print('Selectable fallback, changed vote invalidation and partial-access winner passed')
    browser.close()

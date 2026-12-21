"""Synthetic keyless two-profile check against the local launcher only."""
import os
from playwright.sync_api import sync_playwright,expect
origin='http://localhost:8787/'
game='.game[data-act="game:548430"]'
def click(page,action):
    page.locator('[data-act="'+action+'"]').first.click()
def choose(page,name,claim):
    page.fill('#nick',name)
    page.fill('#lookup','548430')
    click(page,'toggle:548430')
    page.check('#selectedOnly')
    page.select_option('[data-copy="548430"]',claim)
    click(page,'apply')
def check_shared(page):
    expect(page.locator(game)).to_contain_text('Check libraries',timeout=18000)
    page.locator(game).click()
    for text in ['Families / shared','Own copy declared','Copies unknown','Total unavailable','US snapshot']:
        expect(page.locator('#panel')).to_contain_text(text)
    click(page,'close')
    click(page,'random')
    expect(page.locator('#notice')).to_contain_text('No verified')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None)
    a,b=browser.new_page(),browser.new_page()
    errors=[]
    for page in (a,b):
        page.set_default_timeout(15000)
        page.on('pageerror',lambda _:errors.append('script error'))
        page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(origin) else route.abort())
    a.goto(origin)
    a.wait_for_selector('body[data-catalog=ready]')
    a.locator('#profile').click()
    choose(a,'Host','1')
    a.wait_for_selector('#dash [data-act="add"]')
    click(a,'add')
    choose(a,'Local guest','2')
    check_shared(a)
    a.reload()
    a.locator('header nav [data-act=home]').click()
    check_shared(a)
    print('Keyless local shared access survives reload')
    a.locator('header nav [data-act=home]').click()
    a.locator('#dash [data-act="new"]').click()
    click(a,'apply')
    a.wait_for_selector('#secret')
    invite=a.input_value('#secret')
    assert invite.startswith(origin+'#')
    click(a,'close')
    b.goto(invite)
    b.wait_for_selector('#nick')
    choose(b,'Guest','2')
    check_shared(b)
    check_shared(a)
    b.locator(game).click()
    click(b,'vote:548430')
    expect(a.locator(game)).to_contain_text('1 vote',timeout=20000)
    b.locator('.person').filter(has_text='Guest').click()
    b.check('#selectedOnly')
    b.select_option('[data-copy="548430"]','1')
    click(b,'apply')
    for page in [b,a]:
        expect(page.locator(game)).to_contain_text('Ready by declaration',timeout=20000)
        expect(page.locator(game)).to_contain_text('$0')
        expect(page.locator(game)).to_contain_text('1 vote')
        click(page,'tab:Ready now')
        expect(page.locator(game)).to_have_count(0)
    assert not errors
    print('Two clients shared evidence, retained vote and excluded declarations from confirmed ready')
    browser.close()

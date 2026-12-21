"""Run with the keyless local server on port 8787. Steam responses are synthetic."""
import os
from playwright.sync_api import sync_playwright, expect

origin='http://localhost:8787'
def check(browser,configured):
    page=browser.new_page(viewport={'width':1366,'height':980})
    errors=[]
    calls=[]
    responses=[(422,{}),(200,{'ids':[]}),(503,{}),(200,{'ids':[413150,620]}),(200,{'ids':[892970]})]
    def intercept(route):
        url=route.request.url
        if not url.startswith(origin+'/'):
            errors.append('external request')
            return route.abort()
        if url==origin+'/api/status' and configured:
            return route.fulfill(json={'steam':True,'gemini':False})
        if url==origin+'/api/steam':
            calls.append(route.request.post_data_json['profile'])
            status,data=responses.pop(0)
            return route.fulfill(status=status,json=data)
        return route.continue_()
    page.route('**/*',intercept)
    page.on('pageerror',lambda _: errors.append('script error'))
    page.goto(origin)
    page.wait_for_selector('body[data-catalog=ready]')
    def button(name):
        return page.get_by_role('button',name=name,exact=True)
    def press(name):
        button(name).press('Enter')
    def choose(*names):
        with page.expect_file_chooser() as dialog:
            press('Choose manifest files')
        dialog.value.set_files([dict(name=n,mimeType='text/plain',buffer=b'ignored content') for n in names])
    def selection():
        return page.locator('#choices button').evaluate_all('buttons=>buttons.map(b=>b.dataset.act)')
    press('My library')
    expect(page.locator('#methods button').first).to_have_text('Steam Profile' if configured else 'Pick Manually')
    if not configured:
        expect(button('Steam Profile')).to_be_disabled()
        expect(page.locator('#steamAvailability')).to_contain_text('Keyless')
    if os.getenv('IMPORT_SCREENSHOTS'):
        page.screenshot(path=os.path.join(os.environ['IMPORT_SCREENSHOTS'],'Steam-Profile.png' if configured else 'My-Library.png'))
    page.fill('#nick','Tester')
    press('Pick Manually')
    page.fill('#lookup','548430')
    page.locator('[data-act="toggle:548430"]').press('Enter')
    page.locator('#selectedOnly').check()
    assert selection()==['toggle:548430']
    expect(page.locator('#full')).not_to_be_checked()
    page.locator('#full').check()
    press('Installed Games')
    expect(page.locator('#installedHelp')).to_contain_text('Settings → Storage')
    choose('wrong.acf')
    expect(page.locator('#importNote')).to_contain_text('unchanged')
    assert selection()==['toggle:548430']
    expect(page.locator('#full')).to_be_checked()
    choose('appmanifest_548430.acf','appmanifest_413150.acf','appmanifest_413150.ACF')
    expect(page.locator('#importNote')).to_contain_text('Added 1')
    expect(page.locator('#full')).not_to_be_checked()
    prior=selection()
    assert prior==['toggle:548430','toggle:413150']
    choose('appmanifest_413150.acf')
    expect(page.locator('#importNote')).to_contain_text('already selected')
    assert not calls and selection()==prior
    if configured:
        press('Steam Profile')
        profile='https://steamcommunity.com/id/example-player/'
        page.fill('#steam',profile)
        press('Fetch my games')
        expect(page.locator('#importNote')).to_contain_text('Confirm')
        assert not calls
        page.locator('#mine').press('Space')
        for message in ['could not confirm','could not confirm','unavailable']:
            press('Fetch my games')
            expect(page.locator('#importNote')).to_contain_text(message)
            note=page.inner_text('#importNote')
            assert 'unchanged' in note and 'Pick Manually' in note and 'Installed Games' in note
            assert 'private' not in note and selection()==prior
            expect(page.locator('#choices small').filter(has_text='Installed')).to_have_count(1)
        page.locator('#merge').check()
        press('Fetch my games')
        expect(page.locator('#importNote')).to_contain_text('2 visible games')
        assert selection()==prior+['toggle:620']
        expect(page.locator('#mine')).not_to_be_checked()
        page.fill('#steam','76561190000000001')
        page.locator('#mine').check()
        page.locator('#merge').uncheck()
        press('Fetch my games')
        expect(page.locator('#importNote')).to_contain_text('1 visible')
        assert selection()==['toggle:892970'] and calls==[profile]*4+['76561190000000001']
    assert page.evaluate("!JSON.parse(localStorage.getItem('hop:identity')).me.ids.length")
    press('Save')
    expect(page.locator('dialog')).not_to_be_visible()
    page.reload()
    page.wait_for_selector('.person')
    expect(page.locator('.person')).to_contain_text('Partial list')
    press('My library')
    page.locator('#selectedOnly').check()
    assert selection()==(['toggle:892970'] if configured else prior)
    evidence=page.evaluate("JSON.parse(localStorage.getItem('hop:identity')).me.evidence")
    assert evidence==('s' if configured else 'mi')
    assert not errors
    page.context.close()
    print('Configured fixture passed' if configured else 'Keyless import passed')

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None)
    for configured in (False,True):
        check(browser,configured)
    browser.close()

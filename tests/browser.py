"""Input, menu, saving and respawn checks against the packaged HTML."""
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright

document = Path('build/index.html').read_text()
errors = []


def start(browser, touch=False):
    page = browser.new_page(viewport={'width': 844, 'height': 390} if touch else
                            {'width': 1280, 'height': 720}, has_touch=touch, is_mobile=touch)
    page.on('pageerror', lambda e: errors.append(str(e)))
    # Use a private, in-memory route so no web server is required.
    page.route('**/*', lambda route: route.fulfill(content_type='text/html', body=document))
    page.goto('http://bellwild.test/')
    page.wait_for_function("typeof w !== 'undefined' && w.hp === 100 && controls.length>0")
    return page


with sync_playwright() as runner:
    browser = runner.chromium.launch(executable_path=shutil.which('chromium'))
    page = start(browser)
    page.keyboard.down('d')
    page.wait_for_function('w.x > -515')
    page.keyboard.up('d')
    page.keyboard.down('j')
    page.wait_for_function('w.bhp<w.bmax')
    page.keyboard.up('j')
    page.keyboard.press('m')
    page.wait_for_function("scene==='map' && controls.some(i=>i.id==='back')")
    now = page.evaluate('w.clock')
    page.wait_for_timeout(90)
    assert page.evaluate('w.clock') == now
    page.keyboard.press('Escape')
    page.keyboard.press('Escape')
    page.wait_for_function("scene==='pause' && controls.some(i=>i.id==='resume')")
    page.keyboard.press('Escape')
    page.evaluate("() => {for(let i=0;i<6500 && scene==='play';i++)tick(1/120)}")
    assert page.evaluate('scene') == 'dead'
    page.keyboard.press('Enter')
    assert page.evaluate('w.hp===100 && w.boss===0 && w.camp===1')
    page.keyboard.press('e')
    page.wait_for_function("!!localStorage.getItem(saveKey)")
    page.reload()
    page.wait_for_function("w.hp===100 && w.boss===0")
    page.mouse.click(330, 310)
    page.wait_for_function('w.combo>0')
    page.keyboard.press('v')
    assert page.evaluate('muted')
    page.close()
    phone = start(browser, True)
    phone.touchscreen.tap(792, 331)
    phone.wait_for_function('w.combo>0')
    phone.set_viewport_size({'width': 390, 'height': 844})
    phone.wait_for_function('H>W')
    phone.touchscreen.tap(372, 20)
    phone.wait_for_function("scene==='pause'")
    phone.close()
    browser.close()
assert not errors, errors
print('Packaged HTML passed desktop and touch checks.')

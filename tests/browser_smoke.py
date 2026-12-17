"""Use the published project path locally and verify visitors can explore both tables."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(page, url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(url)
    at = page.locator
    expect(at('#desk')).to_be_visible()
    expect(at('#nameA')).to_have_text('Canada')
    expect(at('#nameB')).to_have_text('United Kingdom')
    expect(at('#graph polyline').first).to_be_visible()
    page.screenshot(path='browser-checks/comparison.png')
    at('#metrics [data-id=production]').click()
    expect(at('#subject')).to_contain_text('metric tonnes')
    at('#ranges [data-id="10"]').click()
    at('#previous').click()
    y = at('#date').inner_text()
    at('#evidence summary').click()
    expect(at('#proof')).to_contain_text('Area Code 33')
    expect(at('#proof')).to_contain_text('5510')
    assert ('year='+y) in at('#permalink').get_attribute('href')
    with page.expect_download() as event:
        at('#export').click()
    assert 'derived_t_per_ha' in event.value.path().read_text()
    at('#filter').fill('France')
    at('#list button').first.click()
    expect(at('#nameB')).to_have_text('France')
    page.set_viewport_size({'width':375,'height':860})
    at('#sources [data-id=ca]').click()
    expect(at('#nameA')).to_have_text('Saskatchewan')
    expect(at('#nameB')).to_have_text('Alberta')
    at('#a').select_option('9')
    expect(at('#nameA')).to_have_text('Manitoba')
    at('#metrics [data-id=yield]').click()
    expect(at('#subject')).to_contain_text('tonnes per hectare')
    at('#graph').click(position={'x':169,'y':110})
    selected = at('#date').inner_text()
    expect(at('#proof')).to_contain_text('9.19.16')
    page.goto(url+at('#permalink').get_attribute('href'))
    page.reload()
    expect(at('#date')).to_have_text(selected)
    expect(at('#nameA')).to_have_text('Manitoba')
    at('#highlights button').first.click()
    page.screenshot(path='browser-checks/phone.png',full_page=True)
    at('#examples button').nth(2).click()
    expect(at('#nameA')).to_have_text('Ghana')
    at('#crop').select_option('560')
    expect(at('#subject')).to_contain_text('Grapes')
    at('#surprise').click()
    expect(at('#subject')).not_to_contain_text('Grapes')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    at('#views [data-id=generations]').click()
    at('#sources [data-id=ca]').click()
    expect(at('#gen-cards')).to_contain_text('Saskatchewan')
    expect(at('#gen-cards')).to_contain_text('Alberta')
    at('#duration').select_option('5')
    at('#bookends').click()
    expect(at('#gen-cards')).to_contain_text('Production')
    assert 'years=5' in at('#gen-link').get_attribute('href')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.screenshot(path='browser-checks/generations.png')
    at('#views [data-id=fields]').click()
    expect(at('#map-place')).to_contain_text('Langley')
    at('#regions').select_option('morris')
    expect(at('#map-place')).to_contain_text('Morris')
    at('#grid').click(position={'x':100,'y':110})
    previous = at('#position').inner_text()
    at('#grid').press('ArrowLeft')
    expect(at('#position')).not_to_have_text(previous)
    at('#chronology button[data-year="2019"]').click()
    expect(at('#classification')).to_contain_text('2019')
    saved=at('#position').inner_text()
    page.reload()
    expect(at('#position')).to_have_text(saved)
    expect(at('#classification')).to_contain_text('2019')
    with page.expect_download() as event:
        at('#map-csv').click()
    assert 'AAFC_Annual_Crop_Inventory' in event.value.path().read_text()
    at('#open-search').click()
    at('#query').fill('91, -97')
    at('#locate button').click()
    expect(at('#field-status')).to_contain_text('latitude')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    at('#open-search').click()
    page.screenshot(path='browser-checks/maps.png',full_page=True)
    at('#views [data-id=chart]').click()
    expect(at('#graph polyline').first).to_be_visible()
    # A missing amount cannot supply a yield, but can still carry a source flag.
    page.goto(url + '#source=ca&crop=9&a=10&b=9&metric=production&year=2019')
    expect(at('#proof')).to_contain_text('area unavailable (Too unreliable to publish)')
    expect(at('#proof')).to_contain_text('No yield can be calculated')
    assert not errors, errors


def main():
    (ROOT / 'browser-checks').mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT/'dist', Path(temporary)/'harvestcompare')
        server = ThreadingHTTPServer(('127.0.0.1',0), partial(QuietHandler,directory=temporary))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
                page = browser.new_page(viewport={'width':1260,'height':1120})
                exercise(page,f'http://127.0.0.1:{server.server_port}/harvestcompare/')
                browser.close()
        finally:
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()

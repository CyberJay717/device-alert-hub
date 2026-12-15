"""Run with playwright installed. --in-memory checks UI, not hosted CSP/storage/worker.
Default: start a local HTTP server and run hosted tests in Chromium."""
import argparse, functools, http.server, json, os, re, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser();parser.add_argument('--in-memory',action='store_true');parser.add_argument('--screenshots',type=Path);args=parser.parse_args()
if not args.in_memory:
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(ROOT)))
    threading.Thread(target=server.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as p:
    executable=os.environ.get('CHROMIUM_EXECUTABLE');browser=p.chromium.launch(**({'executable_path':executable} if executable else {}),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':1000});page.set_default_timeout(4000);errors=[];requests=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:errors.append(m.text) if m.type=='error' and not args.in_memory else None);page.on('request',lambda r:requests.append(r.url))
    if args.in_memory:
        h=(ROOT/'index.html').read_text();h=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>','',h);h=re.sub(r'<script defer src="[^"]+"></script>','',h);h=re.sub(r'<link[^>]+>','',h);h=re.sub(r'<img src="assets/icon.svg"[^>]*>','',h);page.set_content(h);page.add_style_tag(content=(ROOT/'assets/style.css').read_text());
        for f in ['world','map-detail','engine','app']:page.add_script_tag(content=(ROOT/f'assets/{f}.js').read_text())
    else:page.goto(url)
    def tab(t):page.get_by_role('button',name=t,exact=True).click()
    def metric(i):return page.locator('#metrics strong').nth(i).inner_text()
    def submit(value):
        page.get_by_role('button',name='＋ Submit alerts',exact=True).click();page.locator('#raw').fill(value);page.locator('#submit').click()
    def screenshot(name):
        if args.screenshots:args.screenshots.mkdir(parents=True,exist_ok=True);page.screenshot(path=str(args.screenshots/(name+'.png')),full_page=True)
    assert metric(0)=='0';tab('Demo');assert metric(0)=='30' and metric(2)=='5' and metric(3)=='10';screenshot('overview')
    tab('Correlations');assert page.locator('.viz .node').count()>10;screenshot('correlations');page.locator('.viz .node').first.click();assert page.locator('#inspector').is_visible();page.get_by_role('button',name='Focus on these alerts').click();assert int(metric(0))<30;assert page.locator('.viz .dim').count()>0;page.locator('#close-inspector').click();page.locator('#unfocus').click();assert metric(0)=='30'
    tab('Geographic');page.locator('.map-lake').first.wait_for(state='attached');assert page.locator('.country').count()>100;assert page.locator('.viz .node').count()>0;edge=page.locator('.map-link .edge').first;assert edge.get_attribute('vector-effect')=='non-scaling-stroke';page.mouse.move(0,0);width=edge.evaluate('(e)=>getComputedStyle(e).strokeWidth');page.get_by_role('button',name='＋ Zoom',exact=True).click();assert edge.evaluate('(e)=>getComputedStyle(e).strokeWidth')==width;page.get_by_role('button',name='World',exact=True).click();assert page.locator('.map-world').get_attribute('display')=='inline';page.get_by_role('button',name='Fit sites',exact=True).click();screenshot('geographic');tab('Site explorer');page.locator('#content details summary').first.click();page.locator('#content details details').first.wait_for(state='visible')
    # Synthetic regional snapshot: public city coordinates, invented device/site/ticket identifiers.
    regional=[{'id':'MAP-'+str(i),'site_name':'Fictional regional site '+str(i),'device_id':'MAP-D'+str(i),'lat':lat,'long':lon,'parent_ticket_ids':['MAP-DEMO-TICKET'],'pager_duty_alert_severity':'error'} for i,(lat,lon) in enumerate([(46.55,-87.41),(42.96,-85.67),(42.33,-83.05)])]
    submit(json.dumps(regional));tab('Geographic');assert page.locator('.map-detail').get_attribute('display')=='inline';assert page.locator('.map-lake').count()>100;assert page.locator('.map-region').count()>100;assert page.locator('.map-label').count()>0
    edge=page.locator('.map-link .edge').first;assert edge.get_attribute('vector-effect')=='non-scaling-stroke';page.mouse.move(0,0);assert edge.evaluate('(e)=>getComputedStyle(e).strokeWidth')=='1.35px'
    page.get_by_label('Show associations').uncheck();assert page.locator('.map-links').get_attribute('display')=='none';page.get_by_label('Show associations').check();assert page.locator('.map-links').get_attribute('display')=='inline'
    # Regression: dragging a labeled map must pan without selecting text.
    m=page.locator('.mapviz');m.scroll_into_view_if_needed()
    assert m.evaluate('(e)=>getComputedStyle(e).userSelect')=='none'
    assert page.locator('.map-label').first.evaluate('(e)=>getComputedStyle(e).userSelect')=='none'
    before=m.get_attribute('viewBox');bounds=m.bounding_box()
    x=bounds['x']+bounds['width']*.15;y=bounds['y']+bounds['height']*.25
    page.evaluate('() => window.getSelection().removeAllRanges()')
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+bounds['width']*.35,y+bounds['height']*.25,steps=12)
    assert 'is-panning' in m.get_attribute('class')
    assert m.get_attribute('viewBox')!=before
    assert page.evaluate('() => window.getSelection().toString()')==''
    page.mouse.up();assert 'is-panning' not in m.get_attribute('class')
    assert page.evaluate('() => window.getSelection().toString()')==''
    page.get_by_role('button',name='Fit sites',exact=True).click()
    page.locator('.map-markers .node').first.click();assert page.locator('#inspector').is_visible()
    assert page.locator('#inspector').evaluate('(e)=>getComputedStyle(e).userSelect')!='none'
    page.locator('#close-inspector').click()
    screenshot('regional-map');tab('Demo')
    tab('Timeline');page.get_by_role('button',name='Play replay').click();page.wait_for_timeout(700);assert int(metric(0))<30;page.get_by_role('button',name='Show full snapshot').click();assert metric(0)=='30';screenshot('timeline')
    tab('Alert explorer');page.locator('#search').fill('LAB-1');page.wait_for_timeout(150);assert metric(0)=='6';page.locator('#reset-filters').click();assert metric(0)=='30';page.locator('#content tbody button').first.click();assert page.locator('#inspector pre').is_visible();page.locator('#close-inspector').click()
    # Regression: long subjects must not squeeze Status, including on window resize.
    from playwright.sync_api import expect
    wide_alerts=[{'id':'TABLE-QA-'+str(i),'site_name':'Fictional table test site','device_id':'TABLE-D','component_name':'example-port','subject':('Synthetic long subject '+('X'*220)) if i==0 else 'Another synthetic alert','created':'2025-01-01T00:00:00Z','pager_duty_alert_severity':'error','status':'new','is_active':i==0} for i in range(2)]
    submit(json.dumps(wide_alerts));tab('Alert explorer')
    table=page.locator('.alert-table');wrap=page.locator('.alert-tablewrap')
    assert table.evaluate('(e)=>getComputedStyle(e).tableLayout')=='fixed'
    for w in [1440,1024,768,390]:
        page.set_viewport_size({'width':w,'height':1000})
        for scroll in [0,10000]:
            wrap.evaluate('(e,x)=>{e.scrollLeft=x}',scroll)
            sizing=wrap.evaluate("""e=>{const r=e.getBoundingClientRect(),h=e.querySelector('th:last-child').getBoundingClientRect(),cells=[...e.querySelectorAll('td:last-child')];return {width:h.width,visible:h.left>=r.left-2&&h.right<=r.left+e.clientWidth+2,readable:cells.every(c=>{const t=c.lastElementChild;return getComputedStyle(t).whiteSpace==='nowrap'&&t.scrollWidth<=t.clientWidth+1}),contained:document.documentElement.scrollWidth<=window.innerWidth+2}}""")
            assert sizing['width']>=100 and sizing['visible'] and sizing['readable'] and sizing['contained'],(w,scroll,sizing)
    screenshot('alert-table-mobile')
    page.set_viewport_size({'width':1440,'height':1000});wrap.evaluate('(e)=>{e.scrollLeft=0}');screenshot('alert-table-desktop')
    tab('Demo')
    tab('Settings');for_theme=['obsidian','neon','orbital','ghost','synth']
    for theme in for_theme:
        page.get_by_label('Theme',exact=True).select_option(theme)
        for mode in ['light','dark']:
            page.get_by_label('Appearance',exact=True).select_option(mode);assert page.locator('html').get_attribute('data-theme')==theme;assert page.locator('html').get_attribute('data-appearance')==mode
    page.get_by_label('Visual effects',exact=True).select_option('performance');assert page.locator('html').get_attribute('data-effects')=='performance';page.get_by_role('button',name='Reset appearance preferences').click()
    if not args.in_memory:assert set(page.evaluate('Object.keys(localStorage)'))=={'dah.appearance.v1'} and page.evaluate('sessionStorage.length')==0
    submit('[{"id":"malformed"');assert page.locator('#input-error').inner_text();assert metric(0)=='30';page.locator('#cancel-input').click()
    synthetic={'id':'QA-XSS','site_name':'QA site','device_id':'qa1','component_id':'qa-c','subject':'<img src=x onerror=alert(1)>','created':'2025-01-01T00:00:00Z','is_active':True,'pager_duty_alert_severity':'error','lat':0,'long':0}
    submit('['+json.dumps(synthetic)+',');assert metric(0)=='1';assert 'formatting repaired' in page.locator('#message').inner_text();tab('Alert explorer');assert '<img src=x onerror=alert(1)>' in page.locator('#content').inner_text();assert page.locator('#content img').count()==0
    tab('Clear all');assert metric(0)=='0' and 'QA-XSS' not in page.locator('body').inner_text();assert page.locator('#raw').input_value()==''
    tab('Demo');page.set_viewport_size({'width':390,'height':844});tab('Overview');assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth+2');screenshot('mobile');page.set_viewport_size({'width':1440,'height':1000});tab('Clear all');
    if not args.in_memory:
        large=[{**synthetic,'id':f'QA-{i}','subject':'Synthetic test '+str(i)} for i in range(5000)];submit(json.dumps(large));expect(page.locator('#metrics strong').first).to_have_text('5,000',timeout=30000);assert page.locator('html').get_attribute('data-effects')=='performance';assert 'QA-' not in page.evaluate('JSON.stringify(localStorage)');page.reload();assert metric(0)=='0';assert all(r.startswith(url) for r in requests),requests
    assert not errors,errors
    print('PASS: UI navigation, grouping, focus, geographic markers, replay, filtering, inspector, 10 themes, effects, malformed input, safe text, replacement, clear, mobile. '+('Hosted CSP, worker, persistence, reload and network checks passed.' if not args.in_memory else 'In-memory only: hosted CSP, storage and worker not tested.'))
    browser.close()
if not args.in_memory:server.shutdown()

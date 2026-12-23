"""Local two-client exercise. The test server stubs GitHub identity responses only."""
from playwright.sync_api import sync_playwright,expect
import sys,json,re
host=sys.argv[1]
p=sync_playwright().start()
b=p.chromium.launch(executable_path='/usr/bin/chromium')
def actor(name,link=host):
 x=b.new_page(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True,permissions=['clipboard-read','clipboard-write'])
 x.set_default_timeout(8500)
 c=x.request
 login=c.get(link,max_redirects=0)
 from urllib.parse import urlparse,parse_qs
 state=parse_qs(urlparse(login.headers['location']).query)['state'][0]
 r=c.get(host+'/login/return?code='+name+'&state='+state,max_redirects=0)
 assert r.status==302
 if link!=host:assert host+r.headers["location"]==link
 assert api(x,'init')['me']['name']==name
 return x
def api(x,op,**kw):
 r=x.request.post(host+'/api',headers={'Origin':host},data={'op':op,'project':'work','room':'room',**kw})
 assert r.ok,(op,r.status,r.text()[:110])
 return r.json()
def client(x):
 token=api(x,'team:connect',version=api(x,'team:view')['version'],workspace=True)['token']
 def call(name,**kw):
  r=x.request.post(host+'/mcp',headers={'Authorization':'Bearer '+token},data={'jsonrpc':'2.0','method':'tools/call','id':1,'params':{'name':name,'arguments':kw}})
  assert r.ok
  data=r.json()['result']
  assert not data['isError'],name
  return json.loads(data['content'][0]['text'])
 return call
def btn(x,s): x.get_by_role('button',name=s,exact=True).first.click()
def snap(x,s,modal=True):
 x.wait_for_timeout(300)
 if modal:x.locator('dialog').screenshot(path=s+'.png')
 else:x.screenshot(path=s+'.png')
def run():
 a=actor('alex')
 a.goto(host+'/?project=work&room=room&team=1')
 a.get_by_label('Your specialty').select_option('Design')
 btn(a,'Start shared chat')
 a.get_by_text('+ Add teammate').wait_for()
 left=client(a)
 html="""<style>
body{margin:0;background:#18163a;color:white;font-family:Arial;display:grid;place-items:center;background:radial-gradient(ellipse at 80% 100%,#ac4c72,transparent 68%),linear-gradient(140deg,#091831,#37246a)}
main{padding:22px}
b{color:#c6ff55;font:600 11px monospace;letter-spacing:2px}
h1{font-size:44px;letter-spacing:-2px;line-height:1;margin:14px 0 24px}
button{background:#c9ff56;color:#151824;border:0;padding:12px 30px;border-radius:30px;font-size:16px;font-weight:bold}
</style>
<main>
<b>DESIGN CLUB / FRIDAY</b>
<h1>Meet at 7</h1>
</main>"""
 left('add_project_file',path='index.html',text=html,note='Added heading')
 left('post_team_update',text='Sam, add a Join button below the title.')
 a.get_by_text('Sam, add a Join button below the title.').wait_for()
 snap(a,'p-open')
 btn(a,'Close');btn(a,'Preview')
 a.frame_locator('iframe').get_by_text('Meet at 7').wait_for()
 snap(a,'p-before',False)
 btn(a,'Chat');btn(a,'Team Codex');btn(a,'+ Add teammate')
 a.get_by_label('GitHub login or verified email').fill('sam@demo.test')
 a.locator('dialog form select').first.select_option('Frontend')
 snap(a,'p-invite')
 btn(a,'Add and pass control')
 a.get_by_text('Access granted.',exact=False).first.wait_for()
 btn(a,'Copy link')
 link=a.evaluate('navigator.clipboard.readText()')
 assert link.startswith(host+'/?') and 'team=1' in link
 sam=actor('sam',link)
 sam.goto(link)
 sam.get_by_text('Sam, add a Join button below the title.').wait_for()
 joined=api(sam,'team:view')
 assert joined['mine'] and joined['lead']['name']=='sam'
 sam.get_by_text('sam · Frontend (you)',exact=True).wait_for()
 snap(sam,'p-joined')
 right=client(sam)
 chat=right('read_team_chat')
 assert any('Sam, add' in m['text'] for m in chat['messages'])
 f=right('read_project_file',path='index.html')
 btn(a,'Close');btn(a,'Preview')
 a.frame_locator('iframe').get_by_text('Meet at 7').wait_for()
 right('edit_project_file',path=f['path'],revision=f['revision'],find='</main>',text='<button>Join</button>\n</main>',note='Added Join button')
 a.frame_locator('iframe').get_by_text('Join',exact=True).wait_for()
 snap(a,'p-after',False)
 sam.get_by_text('Edited index.html',exact=False).first.wait_for()
 snap(sam,'p-done')
 btn(sam,'Close');btn(sam,'Code')
 sam.locator('.cm-line').filter(has_text='Join').first.wait_for()
 snap(sam,'p-code',False)
 btn(a,'Chat');btn(a,'Team Codex')
 a.get_by_text('Edited index.html',exact=False).first.wait_for()
 snap(a,'p-final')
 # Collapsing the panel must never restore content the user removed.
 section=a.get_by_text('Continue in my own Codex',exact=True)
 section.click()
 draft=a.get_by_label('Reviewed handoff')
 expect(draft).to_have_value(re.compile('Sam, add a Join button'))
 draft.fill('Only share this summary.')
 section.click()
 section.click()
 expect(draft).to_have_value('Only share this summary.')
 btn(a,'Copy reviewed text')
 a.get_by_role('button',name='Copied',exact=True).wait_for()
 assert a.evaluate('navigator.clipboard.readText()')=='Only share this summary.', 'Reviewed text was replaced'
 assert left('read_project_file',path='index.html')['revision']==2
 draft.fill('')
 section.click()
 section.click()
 expect(draft).to_have_value('')
 right('post_team_update',text='New handoff after review.')
 a.get_by_role('log').get_by_text('New handoff after review.').wait_for()
 expect(draft).to_have_value('')
 a.once('dialog',lambda d:d.dismiss())
 btn(a,'Refresh from chat')
 expect(draft).to_have_value('')
 a.once('dialog',lambda d:d.accept())
 btn(a,'Refresh from chat')
 expect(draft).to_have_value(re.compile('New handoff after review'))
 a.once('dialog',lambda d:d.accept())
 btn(a,'End and clear chat')
 btn(a,'Start shared chat')
 section.click()
 expect(draft).to_have_value('')
 print('PASS reviewed text survives collapse, clipboard copy, incoming updates and cancelled refresh. New session starts clean.')
 print('PASS owner adds teammate, both clients use the exact same project file, UI updates without reload')
try:run()
finally:b.close()

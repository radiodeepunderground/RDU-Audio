"""Integration test only for the disposable, networkless Beta fixture."""
import hashlib
import http.client
from concurrent.futures import ThreadPoolExecutor
from http.cookies import SimpleCookie
import json
from pathlib import Path
import re
import socket
import ssl
from urllib.parse import urlencode

assert socket.gethostname() == 'beta-lab' and Path('/.dockerenv').exists()
assert sorted(x.name for x in Path('/sys/class/net').iterdir()) == ['lo']
assert Path('/var/azuracast/stations/test/config/.rdu-beta/control.sock').is_socket()
host = 'studio.invalid'
root = '/deep-diastema/station/1'
cert = Path('/var/azuracast/storage/acme/ssl.crt')
tls = ssl.create_default_context(cafile=str(cert))
tls.check_hostname = False
leaf = cert.read_text().split('-----END CERTIFICATE-----')[0]+'-----END CERTIFICATE-----'
pin = hashlib.sha256(ssl.PEM_cert_to_DER_cert(leaf)).digest()
cookies = {}
csrf = ''

def request(path, body=None, dest='document', ref=None, expected=200, token=None, jar=None):
    if jar is None:
        jar=cookies
    con = http.client.HTTPSConnection('127.0.0.1',443,timeout=8,context=tls)
    con.connect()
    assert hashlib.sha256(con.sock.getpeercert(binary_form=True)).digest()==pin
    headers = {'Host':host, 'Origin':'https://'+host, 'Sec-Fetch-Site':'same-origin',
               'Sec-Fetch-Dest':dest, 'X-Deep-View':'1', 'User-Agent':'RDU Beta test'}
    if ref:
        headers['Referer']='https://'+host+ref
    if jar:
        headers['Cookie']='; '.join(k+'='+v for k,v in jar.items())
    if isinstance(body,dict):
        headers['X-Deep-CSRF']=csrf if token is None else token
        headers['Content-Type']='application/json'
        body=json.dumps(body,separators=(',',':'))
    elif body is not None:
        headers['Content-Type']='application/x-www-form-urlencoded'
    con.request('GET' if body is None else 'POST',path,body,headers)
    with con.getresponse() as res:
        data=res.read()
        for k,v in res.getheaders():
            if k.lower()=='set-cookie':
                for name,item in SimpleCookie(v).items():jar[name]=item.value
        assert res.status in (expected if isinstance(expected,tuple) else (expected,)),(path,res.status,expected)
        if path==root+'/rack' and res.status in (302,303):
            assert res.getheader('Location') in ('/','/login') and b'deep-csrf' not in data
        policy=res.getheader('Content-Security-Policy','')
    con.close()
    return data,policy

def login(user):
    cookies.clear()
    password=json.loads(Path('/tmp/beta-accounts').read_text())[user]
    request('/login',urlencode({'username':user+'@example.invalid','password':password}),expected=(302,303))

def api(name,op=None,expected=200):
    data,_=request(root+'/'+name,op,'empty',expected=expected)
    return json.loads(data)

def select(target):
    before=api('slot')
    if before['selected']==target:return before
    spec={'target':target,'source':before['selected'],'draft':before['banks'].get(target,{}).get('version','')}
    preview=api('slot',dict(spec,action='preview'))
    assert preview['status']=='ready'
    commit=dict(spec,action='apply',version=preview['version'])
    assert api('slot',commit)['status']=='applied'
    api('slot',commit,409)
    after=api('slot')
    assert after['selected']==target
    return after

def token(page):
    return re.search(rb'name="deep-csrf" content="([^"]+)"',page)[1].decode()

def stream(mount):
    c=http.client.HTTPConnection('127.0.0.1',8000,timeout=6)
    c.request('GET',mount)
    with c.getresponse() as res:
        assert res.status==200 and len(res.read(512))==512
    c.close()

request(root+'/rack',expected=(302,303,403))
login('viewer')
assert b'rdu-workspace' not in request('/station/1')[0]
request(root+'/rack',expected=(302,401,403))
login('owner')
assert b'rdu-workspace' in request('/station/1?rdu=rack')[0]
# Parallel first loads share one authenticated dashboard session. Do not
# let a response from one worker change the other worker's cookie jar.
def first_frame(_):
    html,_=request(root+'/rack',dest='iframe',ref='/station/1?rdu=rack',jar=cookies.copy())
    return token(html)

with ThreadPoolExecutor(max_workers=2) as pool:
    first,second=pool.map(first_frame,range(2))
assert first and first==second
csrf=first
initial=api('slot')
assert initial['selected']=='empty' and not initial['bypass']
preview=dict(action='preview',source='empty',target='sillon',draft=initial['banks']['sillon']['version'])
assert api('slot',preview)['status']=='ready'
request(root+'/slot',preview,token='invalid',expected=403)
assert api('slot')['revision']==initial['revision']
print('PASS concurrent first frames, first preview and invalid CSRF rejection')
request(root+'/rack',dest='iframe',ref='/station/1',expected=403)
standalone,policy=request(root+'/rack')
assert "frame-ancestors 'none'" in policy
page,policy=request(root+'/rack',dest='iframe',ref='/station/1?rdu=rack')
assert "frame-ancestors 'self'" in policy and b'Sillon 89' in page
assert token(standalone)==token(page)==first
request(root+'/slot',{'action':'preview'},token='invalid',expected=403)
print('PASS guest, viewer, owner, menu, CSP, frame origin, invalid CSRF')
stream('/test.mp3')
stream('/low.mp3')
s=select('sillon')
def tune(command,values=None):
    global s
    op={'action':command,'target':'sillon','session':s['session'],'revision':s['revision']}
    if values is not None:op['values']=values
    ack=api('slot',op)
    s=api('slot')
    assert ack['revision']==s['revision']
    if values is not None:assert s['values']==values
original=s['values']
for i,(_,_,lo,hi,*_) in enumerate(s['specs']['sillon']):
    edit=original.copy()
    edit[i]=hi if original[i]!=hi else lo
    tune('tune',edit)
tune('tune',original)
tune('toggle')
assert s['bypass']
tune('toggle')
assert not s['bypass']
print('PASS real AutoDJ Sillon 17/17 + bypass')
s=select('deep')
deep,policy=request(root,dest='iframe',ref=root+'/rack')
assert "frame-ancestors 'self'" in policy
csrf=token(deep)
state=api('snapshot')
original=state['values']
ports=json.loads(Path('/var/azuracast/www/plugins/rdu-beta/ports.json').read_text())
for i,(_,lo,hi) in enumerate(ports+[[None,None,None]]):
    edit=original.copy()
    if i<35:edit[i]=hi if edit[i]!=hi else lo
    op={'session':state['session'],'revision':state['revision'],'values':edit}
    state=api('adjust',op)
    assert all(abs(a-b)<.0001 for a,b in zip(state['values'],edit))
api('adjust',op,409)
assert api('pin',dict(session=state['session'],revision=state['revision']))['startup']=='saved'
assert len(api('snapshot')['values'])==35
print('PASS real AutoDJ Deep 35/35, stale revision, pin')
csrf=token(page)
select('empty')
assert api('snapshot')['status']=='disabled'
stream('/test.mp3')
stream('/low.mp3')
print('PASS dry, two Icecast outputs and return to dry')

import json, urllib.request, time, base64, subprocess, tempfile, websocket
from pathlib import Path
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
    p=subprocess.Popen([r'C:\Program Files\Google\Chrome\Application\chrome.exe','--headless','--no-first-run','--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader','--user-data-dir='+profile,'--remote-debugging-port=0','about:blank'],stderr=subprocess.DEVNULL)
    try:
        f=Path(profile)/'DevToolsActivePort'
        for _ in range(100):
            if f.exists():break
            time.sleep(.1)
        port=f.read_text().splitlines()[0]
        url=json.load(urllib.request.urlopen('http://127.0.0.1:'+port+'/json/list'))[0]['webSocketDebuggerUrl']
        ws=websocket.create_connection(url,suppress_origin=True,timeout=60)
        def call(method,**params):
            ws.send(json.dumps(dict(id=1,method=method,params=params)))
            while True:
                m=json.loads(ws.recv())
                if 'id' in m:return m.get('result',{})
                if m['method'] in ('Runtime.exceptionThrown','Runtime.consoleAPICalled'):print(str(m)[:500])
        call('Runtime.enable')
        call('Emulation.setDeviceMetricsOverride',width=1536,height=960,deviceScaleFactor=1,mobile=False)
        call('Page.navigate',url='http://127.0.0.1:8187/scripts/palace/')
        for _ in range(80):
            time.sleep(.25)
            if call('Runtime.evaluate',expression='document.title')['result'].get('value')=='Ready':break
        for key,t in [('statues',0),('view',0),('angle',0),('detail',2)]:
            print(call('Runtime.evaluate',expression=f'inspectHotel("{key}",{t})',returnByValue=True),flush=True)
            data=call('Page.captureScreenshot',format='jpeg',quality=96)['data']
            Path('../palace-review/'+key+'.jpg').write_bytes(base64.b64decode(data))
    finally:
        p.terminate()

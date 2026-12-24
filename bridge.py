import http.server as http, socket, json, math, time, threading, os, webbrowser
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'dist'))
nodes={}
peaks={}
def listen(s):
    with s:

        while True:
            data,_=s.recvfrom(1024)
            try:
                p=json.loads(data)
                if p['id'] not in ('left_hand','right_hand','waist','left_ankle','right_ankle'): continue
                key=p['id']
                info={'strap':p.get('strap') if type(p.get('strap')) is bool else None}
                if 'state' in p:
                    if p['state'] in ('missing','read_error','unstable','calibrating'):
                        peaks.pop(key,None)
                        nodes[key]=(time.monotonic(),dict(info,state=p['state']))
                    continue
                nums=[p[key] for key in ('ax','ay','az','gx','gy','gz')]
                if any(type(v) not in (int,float) for v in nums):continue
                if not all(math.isfinite(n) and abs(n)<10000 for n in nums):continue
                now=time.monotonic()
                magnitude=math.hypot(*nums[:3])
                if magnitude>32 or max(map(abs,nums[3:]))>2100:continue
                key=p['id']
                recent=[item for item in peaks.get(key,[]) if now-item[0]<.18]
                recent.append((now,abs(magnitude-1)))
                peaks[key]=recent[-60:]
                nodes[key]=(now,dict(info,axes=nums,speed=math.hypot(*nums[3:]),impulse=max(v for _,v in recent)))
            except (KeyError,ValueError,TypeError,OverflowError):pass
class Handler(http.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path!='/imu':return super().do_GET()
        snapshot=nodes.copy()
        now=time.monotonic()
        payload=json.dumps({k:dict(d,age=now-t,impulse=d.get('impulse',0) if now-t<.22 else 0)
                            for k,(t,d) in snapshot.items() if now-t<1}).encode()
        self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(payload)
    def log_message(self,*a):pass
sock=socket.socket(socket.AF_INET,socket.SOCK_DGRAM)
sock.bind(('',4210))
threading.Thread(target=listen,args=(sock,),daemon=True).start()
server=http.ThreadingHTTPServer(('127.0.0.1',8765),Handler)
print('KINEX http://127.0.0.1:8765    Ctrl+C to quit')
if not os.getenv('KINEX_HEADLESS'):webbrowser.open('http://127.0.0.1:8765')
server.serve_forever()

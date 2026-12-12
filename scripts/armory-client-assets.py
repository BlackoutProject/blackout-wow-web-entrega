"""Local development only. Read MPQ resources without altering the game client.
Only public model/texture/DBC resources are exposed, bound to loopback.
Extracted copies go to .qa/armory-assets; never into the client or the VPS.
"""
import argparse, importlib.util, json, re, threading
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--client', required=True)
parser.add_argument('--port', type=int, default=4192)
args = parser.parse_args()
data = Path(args.client).resolve() / 'Data'
cache = ROOT / '.qa' / 'armory-assets'
cache.mkdir(parents=True, exist_ok=True)
spec = importlib.util.spec_from_file_location('blackout_mpq_reader', ROOT.parent / 'blackout-login-m2' / 'mpq_read.py')
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)
locale = next((p.name for p in data.iterdir() if p.is_dir() and p.name.lower() == 'enus'), 'enUS')
files = {p.name.lower(): p for p in data.glob('*') if p.suffix.lower() == '.mpq'}
local = {p.name.lower(): p for p in (data / locale).glob('*') if p.suffix.lower() == '.mpq'}
ordered = [files[n] for n in ('common.mpq','common-2.mpq','expansion.mpq','lichking.mpq') if n in files]
ordered += [local[n] for n in (f'locale-{locale}.mpq'.lower(),f'expansion-locale-{locale}.mpq'.lower(),f'lichking-locale-{locale}.mpq'.lower()) if n in local]
patches = []
for group, lookup in enumerate((files, local)):
    for name,p in lookup.items():
        match = re.fullmatch(r'patch(?:-enus)?(?:-([0-9a-z]+))?\.mpq', name)
        if match:
            token = match.group(1) or '0'
            rank = int(token) if token.isdigit() else 100 + ord(token[0])
            patches.append((rank,group,p))
ordered += [p for _,_,p in sorted(patches)]
archives = [(p.name,reader.MPQ(p)) for p in reversed(ordered)]
lock = threading.Lock()
missing = set()
manifest = {}
allowed_roots = {'character','item','spells','particles','creature','interface','textures','dbfilesclient','world'}
allowed_ext = {'.m2','.mdx','.skin','.anim','.blp','.dbc'}

def key_for(raw):
    value = unquote(urlsplit(raw).path).lstrip('/').replace('\\','/').lower()
    parts = value.split('/')
    if not value or any(p in ('','..','.') for p in parts) or ':' in value or '\x00' in value:
        return None
    if parts[0] not in allowed_roots or Path(value).suffix not in allowed_ext:
        return None
    return value

def read_asset(key):
    with lock:
        target = cache / key
        if target.is_file(): return target.read_bytes()
        if key in missing: return None
        for name, archive in archives:
            raw = archive.read(key.replace('/','\\'))
            if raw is not None:
                target.parent.mkdir(parents=True,exist_ok=True)
                target.write_bytes(raw)
                manifest[key] = {'archive':name,'bytes':len(raw)}
                (cache.parent/'armory-asset-manifest.json').write_text(json.dumps(manifest,indent=2))
                print('READ',key,len(raw),name,flush=True)
                return raw
        missing.add(key)
        print('MISSING',key,flush=True)
        return None

class Handler(BaseHTTPRequestHandler):
    def handle_asset(self, head=False):
        key=key_for(self.path)
        if key is None:
            self.send_error(404); return
        try: raw=read_asset(key)
        except Exception as error:
            print('ERROR',key,type(error).__name__,flush=True)
            self.send_error(500); return
        if raw is None:
            self.send_response(204 if head else 404); self.end_headers(); return
        self.send_response(200)
        self.send_header('Content-Type','application/octet-stream')
        self.send_header('Content-Length',str(len(raw)))
        self.send_header('Cache-Control','public, max-age=3600')
        self.end_headers()
        if not head: self.wfile.write(raw)
    def do_GET(self): self.handle_asset()
    def do_HEAD(self): self.handle_asset(True)
    def log_message(self,*args): pass

print(f'Armory assets: http://127.0.0.1:{args.port} | {len(archives)} read-only archives',flush=True)
try: ThreadingHTTPServer(('127.0.0.1',args.port),Handler).serve_forever()
finally:
    for _,archive in archives: archive.close()

"""Turn the Godot web export (build/web) into a folder of plain web files (build/page) for hosts that only
serve html/js/json/png and cap the file size: the engine (.wasm) and the game data (.pck) are stored as
base64 JSON pieces and put back together in the browser.

    godot --headless --path . --export-release Web build/web/index.html
    python3 -I tools/make_web_page.py
"""
import base64, json, os, re, shutil

ROOT = os.path.join(os.getcwd(), 'build')   # run from the root of the game repo
SRC, DST = os.path.join(ROOT, 'web'), os.path.join(ROOT, 'page')
PIECE = 15_000_000   # bytes per piece, multiple of 3

TITLE = 'Game'   # browser tab title: change it for each game
# One or two sentences describing the game: shown in search and link previews. Change it for each game.
SEARCH = 'A pixel-art game playable in the browser with keyboard, gamepad or on-screen touch controls.'

PATCH = '''<script>
// The engine and the game data are published as base64 JSON pieces: rebuild them when the engine asks.
(function () {
	const realFetch = window.fetch.bind(window);
	const pieces = %s;
	async function rebuild(names, type) {
		const bufs = await Promise.all(names.map(async (n) => {
			const s = (await (await realFetch(n)).json()).b64;
			const bin = atob(s);
			const out = new Uint8Array(bin.length);
			for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
			return out;
		}));
		return new Response(new Blob(bufs, { type }), { status: 200, headers: { 'Content-Type': type } });
	}
	window.fetch = function (url, opts) {
		const name = String(url).split('?')[0].split('/').pop();
		if (pieces[name]) return rebuild(pieces[name], name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream');
		return realFetch(url, opts);
	};
})();
</script>
'''


def main():
    shutil.rmtree(DST, ignore_errors=True)
    os.makedirs(DST)
    pieces = {}
    for f in sorted(os.listdir(SRC)):
        p = os.path.join(SRC, f)
        if f.endswith(('.wasm', '.pck')):
            data = open(p, 'rb').read()
            names = []
            for i in range(0, len(data), PIECE):
                n = f'{f.replace(".", "_")}_{i // PIECE}.json'
                with open(os.path.join(DST, n), 'w') as o:
                    json.dump({'b64': base64.b64encode(data[i:i + PIECE]).decode()}, o)
                names.append(n)
            pieces[f] = names
        elif f != 'index.html':
            shutil.copy(p, DST)
    h = open(os.path.join(SRC, 'index.html')).read()
    h = re.sub(r'<title>.*?</title>', '<title>%s</title>\n\t\t<meta name="claude:search" content="%s">' % (TITLE, SEARCH), h, flags=re.S)
    i = h.index('<script src="index.js"></script>')
    h = h[:i] + PATCH % json.dumps(pieces) + '\t\t' + h[i:]
    open(os.path.join(DST, 'index.html'), 'w').write(h)
    for f in sorted(os.listdir(DST)):
        print(f'{os.path.getsize(os.path.join(DST, f)):>10}  {f}')


if __name__ == '__main__':
    main()

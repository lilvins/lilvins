"""Small client for the PixelLab API (v2). Import it from a generation script kept in the game repo.

The API key is never in the code or in chat: in a cloud session it is saved as a network secret for the host
api.pixellab.ai and added to the requests by the proxy (any placeholder works as the token). On a PC set the
environment variable PIXELLAB_API_KEY.

    from pixellab import image, animate, balance
    image("art_source/pixellab/hero/hero", "single game character ... side view facing right", 64, 64, seed=3)
    animate("art_source/pixellab/hero/run", "art_source/pixellab/hero/hero_0.png", "runs in place, looping cycle", frames=6)
"""
import base64, json, os, sys, time, urllib.request, urllib.error

API = "https://api.pixellab.ai/v2"
KEY = os.environ.get("PIXELLAB_API_KEY", "proxy-injected")


def call(method, path, body=None):
    req = urllib.request.Request(API + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": "Bearer " + KEY, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        sys.exit("PixelLab HTTP %d: %s" % (e.code, e.read()[:800].decode(errors="replace")))


def _b64(path):
    return {"type": "base64", "base64": base64.b64encode(open(path, "rb").read()).decode(), "format": "png"}


def _save(img, path):
    data = img["base64"]
    data = data.split(",", 1)[1] if data.startswith("data:") else data
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    open(path, "wb").write(base64.b64decode(data))


def _job(path, body, prefix):
    """Runs a request, waits for it if it is a background job, saves the images as <prefix>_<n>.png."""
    r = call("POST", path, body)
    if "background_job_id" in r:
        while True:
            r = call("GET", "/background-jobs/" + r["background_job_id"]) | {"background_job_id": r["background_job_id"]}
            if r.get("status") in ("completed", "failed"):
                break
            time.sleep(4)
        if r["status"] != "completed":
            sys.exit("PixelLab job failed: " + str(r)[:400])
        r = r.get("last_response") or {}
    images = r.get("images") or ([r["image"]] if "image" in r else [])
    paths = []
    for i, img in enumerate(images):
        paths.append("%s_%d.png" % (prefix, i))
        _save(img, paths[-1])
    print(prefix, len(paths), "images, balance", balance())
    return paths


def balance():
    return call("GET", "/balance")["credits"]["usd"]


def image(prefix, description, width, height, seed=0, no_background=True):
    """One still image. One subject per image; never ask for less than 32 px."""
    return _job("/create-image-pixen", {"description": description, "image_size": {"width": width, "height": height},
                                        "no_background": no_background, "seed": seed}, prefix)


def animate(prefix, frame_path, action, frames=6, seed=0, last_frame_path=None):
    """An animation that starts from an existing 64x64 sprite. Same first and last frame = a loop."""
    return _job("/animate-with-text-v3", {"first_frame": _b64(frame_path), "last_frame": _b64(last_frame_path or frame_path),
                                          "action": action, "frame_count": frames, "no_background": True, "seed": seed}, prefix)

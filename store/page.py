"""Puts the privacy policy and the picture on the extension's page, which web-ext cannot do. Called by publish.sh."""
import base64, hashlib, hmac, json, os, sys, time, urllib.request, uuid

SITE = os.environ.get("AMO", "https://addons.mozilla.org") + "/api/v5/addons/addon/kosmicplayer@kogson.github.io/"


def token():
    """Mozilla wants a new one for every request."""
    code = lambda data: base64.urlsafe_b64encode(data).rstrip(b"=")
    now = int(time.time())
    claims = {"iss": os.environ["WEB_EXT_API_KEY"], "jti": uuid.uuid4().hex, "iat": now, "exp": now + 60}
    text = b".".join(code(json.dumps(part).encode()) for part in ({"alg": "HS256", "typ": "JWT"}, claims))
    return (text + b"." + code(hmac.new(os.environ["WEB_EXT_API_SECRET"].encode(), text, hashlib.sha256).digest())).decode()


def ask(method, path, kind=None, data=None):
    headers = {"Authorization": "JWT " + token(), **({"Content-Type": kind} if kind else {})}
    with urllib.request.urlopen(urllib.request.Request(SITE + path, data, headers, method=method), timeout=60) as reply:
        return json.load(reply)


policy = {"privacy_policy": {"en-US": open("privacy.txt").read().strip()}}
ask("PATCH", "eula_policy/", "application/json", json.dumps(policy).encode())
page = ask("GET", "")
if not page["previews"]:
    end = uuid.uuid4().hex
    head = f'--{end}\r\nContent-Disposition: form-data; name="image"; filename="picture.png"\r\nContent-Type: image/png\r\n\r\n'
    ask("POST", "previews/", f"multipart/form-data; boundary={end}", head.encode() + open("picture.png", "rb").read() + f"\r\n--{end}--\r\n".encode())
print("Page:", page["url"], "Status:", page["status"])

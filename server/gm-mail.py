import argparse
import json
import re
import time
import urllib.request
from datetime import datetime, timezone
from urllib.parse import quote

parser = argparse.ArgumentParser(
    description="Mochi GM mailbox"
)

parser.add_argument("player")
parser.add_argument("--title", required=True)
parser.add_argument("--body", default="")
parser.add_argument("--material", action="append", default=[])
parser.add_argument("--card", action="append", default=[])
parser.add_argument("--jewel", action="append", default=[])
parser.add_argument("--kafra", type=int, default=0)
parser.add_argument("--apply", action="store_true")

args = parser.parse_args()

if not re.fullmatch(r"[A-Za-z0-9_-]{1,32}", args.player):
    raise SystemExit("Invalid player ID")

MAX_COUNT = 9007199254740991

def parse_items(entries, numeric_id=True):
    items = {}

    for entry in entries:
        item, amount = entry.rsplit(":", 1)
        amount = int(amount)

        if numeric_id and not item.isdigit():
            raise SystemExit("Invalid item ID: " + item)

        if not item or item in (
            "__proto__", "constructor", "prototype"
        ):
            raise SystemExit("Invalid item key")

        total = items.get(item, 0) + amount

        if amount <= 0 or total > MAX_COUNT:
            raise SystemExit("Invalid amount")

        items[item] = total

    return items

attach = {}

# Original mailbox uses "ores" for material attachments.
for key, values, numeric in [
    ("ores", args.material, True),
    ("cards", args.card, True),
    ("jewels", args.jewel, False)
]:
    items = parse_items(values, numeric)
    if items:
        attach[key] = items

if not 0 <= args.kafra <= MAX_COUNT:
    raise SystemExit("Invalid Kafra amount")

if args.kafra:
    attach["kafra"] = args.kafra

url = (
    "http://127.0.0.1:8788/api/private/save/"
    + quote(args.player, safe="")
)

def request(method="GET", data=None):
    req = urllib.request.Request(
        url,
        data=(
            json.dumps(data).encode()
            if data is not None else None
        ),
        method=method,
        headers={"Content-Type": "application/json"}
    )

    with urllib.request.urlopen(
        req, timeout=10
    ) as response:
        return json.load(response)

record = request()
save = record["save"]

key = "ro-survivors.account.v1"
stash = save["data"][key]

serialized = isinstance(stash, str)

if serialized:
    stash = json.loads(stash)

mailbox = stash.setdefault("mochiMail", [])

mail_id = max(
    int(time.time() * 1000),
    max((m["id"] for m in mailbox), default=0) + 1
)

now = datetime.now(timezone.utc).isoformat()

def localized(text):
    return {
        "zh": text,
        "en": text,
        "es": text
    }

mail = {
    "id": mail_id,
    "kind": "gift" if attach else "notice",
    "at": now,
    "title": localized(args.title),
    "body": localized(args.body),
    "read": False,
    "claimed": False
}

if attach:
    mail["attach"] = attach

print("Recipient:", args.player)
print(json.dumps(mail, ensure_ascii=False, indent=2))

if not args.apply:
    print("\nPreview only. Use --apply to send.")
    raise SystemExit(0)

mailbox.insert(0, mail)

save["data"][key] = (
    json.dumps(stash, ensure_ascii=False)
    if serialized else stash
)

save["exportedAt"] = now

result = request("PUT", {
    "revision": record["revision"],
    "save": save
})

print("\nMail sent:", mail_id)
print("Revision:", result["revision"])

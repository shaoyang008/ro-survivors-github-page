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


# Sending uses the local filesystem, not a browser-accessible admin route.
import os
import tempfile
from pathlib import Path

base = 'http://127.0.0.1:8788/api/private/'
player = quote(args.player, safe='')
# Validate account existence even in preview mode.
with urllib.request.urlopen(base + 'save/' + player, timeout=10) as response:
    json.load(response)

now = datetime.now(timezone.utc).isoformat()
def localized(text):
    return {'zh': text, 'en': text, 'es': text}

mail = {
    'id': int(time.time() * 1000),
    'kind': 'gift' if attach else 'notice',
    'at': now,
    'title': localized(args.title),
    'body': localized(args.body),
    'read': False,
    'claimed': False
}
if attach:
    mail['attach'] = attach

print('Recipient:', args.player)
if not args.apply:
    print(json.dumps(mail, ensure_ascii=False, indent=2))
    print('Preview only. Use --apply to send.')
    raise SystemExit(0)

# Initialize / migrate the mailbox before choosing a new ID.
with urllib.request.urlopen(base + 'mail/' + player, timeout=10) as response:
    json.load(response)
folder = Path('/opt/ro-survivors-data/mailboxes') / args.player
existing = [int(p.stem) for p in folder.glob('*.json') if p.stem.isdigit()]
mail['id'] = max(mail['id'], max(existing, default=0) + 1)
# Publish a complete file atomically, without replacing any existing message.
while True:
    if mail['id'] > MAX_COUNT:
        raise SystemExit('Mail ID exceeds safe integer range')
    fd, name = tempfile.mkstemp(dir=folder, prefix='.send-')
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as out:
            json.dump(mail, out, ensure_ascii=False, indent=2)
            out.flush()
            os.fsync(out.fileno())
        try:
            os.link(name, folder / (str(mail['id']) + '.json'))
        except FileExistsError:
            mail['id'] += 1
            continue
        break
    finally:
        os.unlink(name)
print(json.dumps(mail, ensure_ascii=False, indent=2))
print('Mail sent:', mail['id'])
print('Player save revision unchanged by mail delivery')

import argparse
import json
import urllib.request
from datetime import datetime, timezone

parser = argparse.ArgumentParser()
parser.add_argument("player")
parser.add_argument("category", choices=["material", "card", "jewel"])
parser.add_argument("items", nargs="+", help="ITEM_ID:AMOUNT")
parser.add_argument("--apply", action="store_true")
args = parser.parse_args()

url = f"http://127.0.0.1:8788/api/private/save/{args.player}"

def request(method="GET", data=None):
    req = urllib.request.Request(
        url,
        data=json.dumps(data).encode() if data is not None else None,
        method=method,
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=10) as response:
        return json.load(response)

record = request()
save = record["save"]

stash = save["data"]["ro-survivors.account.v1"]

# Support both serialized and object storage formats.
serialized = isinstance(stash, str)
if serialized:
    stash = json.loads(stash)

category = {
    "material": "materials",
    "card": "cards",
    "jewel": "jewels"
}[args.category]

items = stash.setdefault(category, {})

print(f"Player: {args.player}")

for entry in args.items:
    item_id, amount = entry.split(":", 1)
    amount = int(amount)

    before = items.get(item_id, 0)
    after = before + amount

    if after < 0:
        raise SystemExit("Invalid quantity. Nothing saved.")

    items[item_id] = after
    print(f"{item_id}: {before} -> {after} ({amount:+d})")

if not args.apply:
    print("Preview only. Use --apply to confirm.")
    raise SystemExit(0)

save["data"]["ro-survivors.account.v1"] = (
    json.dumps(stash) if serialized else stash
)

save["exportedAt"] = datetime.now(timezone.utc).isoformat()

result = request("PUT", {
    "revision": record["revision"],
    "save": save
})

print(f"Success. Revision: {result['revision']}")

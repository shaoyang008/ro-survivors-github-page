import argparse
import json
import urllib.request
import urllib.error
import urllib.parse

parser = argparse.ArgumentParser()
parser.add_argument("player")
parser.add_argument("--gear", action="store_true")
parser.add_argument("--materials", action="store_true")
parser.add_argument("--cards", action="store_true")
parser.add_argument("--jewels", action="store_true")
parser.add_argument("--all", action="store_true")
parser.add_argument("--apply", action="store_true")
args = parser.parse_args()

fields = ["gear", "materials", "cards", "jewels"]
selected = [f for f in fields if args.all or getattr(args, f)]

if not selected:
    parser.error("Specify --all or individual categories")

url = (
    "http://127.0.0.1:8788/api/private/save/"
    + urllib.parse.quote(args.player, safe="")
)

def request(method="GET", body=None):
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Content-Type": "application/json"},
        method=method
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            return json.load(response)
    except urllib.error.HTTPError as e:
        raise SystemExit(
            f"HTTP {e.code}: {e.read().decode()}"
        )

record = request()
revision = record["revision"]
save = record["save"]
data = save["data"]

account_key = "ro-survivors.account.v1"
char_key = "ro-survivors.characters.v1"

raw = data[account_key]
account = json.loads(raw) if isinstance(raw, str) else raw

characters = data[char_key]
if isinstance(characters, str):
    characters = json.loads(characters)

if not isinstance(account, dict):
    raise SystemExit("Invalid account format")

if not isinstance(characters, list):
    raise SystemExit("Invalid character format")

print("Player:", args.player)
print("Revision:", revision)
print("Mode:", "APPLY" if args.apply else "PREVIEW")

if "gear" in selected:
    equipped = set()

    for char in characters:
        slots = char.get("equipped")

        if not isinstance(slots, dict):
            raise SystemExit("Unknown equipped format; aborted")

        for uid in slots.values():
            if uid is None or uid == "":
                continue

            if not isinstance(uid, str):
                raise SystemExit("Unknown equipment reference; aborted")

            equipped.add(uid)

    inventory = account["inventory"]

    if not isinstance(inventory, list):
        raise SystemExit("Invalid inventory format")

    if any(
        not isinstance(item, dict)
        or not isinstance(item.get("uid"), str)
        for item in inventory
    ):
        raise SystemExit("Unknown inventory format; aborted")

    kept = [
        item for item in inventory
        if item["uid"] in equipped or item.get("owner")
    ]

    print("Gear removed:", len(inventory) - len(kept))
    print("Equipped/owned gear retained:", len(kept))

    account["inventory"] = kept

for field in ["materials", "cards", "jewels"]:
    if field not in selected:
        continue

    values = account.get(field, {})

    if not isinstance(values, dict):
        raise SystemExit("Invalid format: " + field)

    if any(not isinstance(v, (int, float)) for v in values.values()):
        raise SystemExit("Invalid quantity: " + field)

    print(
        f"{field}: {len(values)} types, "
        f"{sum(values.values())} units removed"
    )

    account[field] = {}

if not args.apply:
    print("PREVIEW ONLY: no save modified")
    raise SystemExit(0)

data[account_key] = (
    json.dumps(account, ensure_ascii=False, separators=(",", ":"))
    if isinstance(raw, str)
    else account
)

result = request("PUT", {
    "revision": revision,
    "save": save
})

if result.get("revision") != revision + 1:
    raise SystemExit("Unexpected revision response; verify server save")

print("SUCCESS: Warehouse cleared")
print("New revision:", result["revision"])

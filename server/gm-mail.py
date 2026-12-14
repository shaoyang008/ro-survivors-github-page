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
parser.add_argument("--gear", action="append", default=[], help="ITEM_ID:QUANTITY (plain gear)")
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



# MOCHI_MAIL_GEAR_V1: generate one real inventory instance per equipment piece.
if args.gear:
    import uuid
    allowed_gear = set([1104, 1105, 1107, 1108, 1110, 1117, 1118, 1124, 1125, 1126, 1127, 1128, 1131, 1133, 1135, 1138, 1152, 1158, 1163, 1166, 1189, 1202, 1207, 1208, 1209, 1210, 1213, 1214, 1216, 1217, 1218, 1219, 1220, 1221, 1222, 1228, 1234, 1250, 1252, 1253, 1254, 1256, 1258, 1261, 1262, 1265, 1277, 1302, 1304, 1309, 1351, 1352, 1355, 1370, 1377, 1402, 1405, 1407, 1408, 1409, 1413, 1416, 1452, 1460, 1461, 1466, 1477, 1479, 1502, 1504, 1505, 1506, 1508, 1511, 1513, 1517, 1518, 1519, 1524, 1525, 1528, 1530, 1550, 1553, 1555, 1557, 1558, 1602, 1604, 1607, 1610, 1612, 1613, 1648, 1663, 1702, 1704, 1707, 1708, 1710, 1711, 1718, 1722, 1724, 1734, 1801, 1803, 1805, 1806, 1809, 1812, 1813, 1901, 1905, 1909, 1913, 1950, 1954, 1958, 1964, 2102, 2103, 2104, 2107, 2108, 2110, 2114, 2115, 2116, 2124, 2201, 2205, 2207, 2209, 2211, 2212, 2213, 2214, 2220, 2221, 2226, 2227, 2234, 2235, 2244, 2245, 2246, 2247, 2248, 2250, 2251, 2252, 2253, 2254, 2255, 2256, 2257, 2260, 2262, 2263, 2264, 2265, 2268, 2272, 2274, 2275, 2276, 2277, 2280, 2282, 2285, 2286, 2287, 2288, 2289, 2291, 2292, 2296, 2297, 2298, 2299, 2302, 2303, 2304, 2305, 2306, 2307, 2308, 2311, 2314, 2316, 2320, 2321, 2322, 2323, 2324, 2328, 2329, 2330, 2333, 2335, 2336, 2337, 2353, 2355, 2357, 2359, 2367, 2399, 2402, 2403, 2404, 2405, 2406, 2410, 2411, 2418, 2419, 2420, 2424, 2502, 2503, 2504, 2505, 2506, 2507, 2509, 2511, 2515, 2526, 2527, 2553, 2603, 2604, 2605, 2607, 2608, 2609, 2610, 2614, 2615, 2616, 2617, 2619, 2620, 2623, 2625, 2626, 2627, 2629, 2630, 2666, 2678, 2679, 2700, 2708, 2715, 2986, 5008, 5010, 5012, 5013, 5017, 5019, 5035, 5038, 5046, 5087, 5088, 5089, 5090, 5113, 5167, 13001, 13006, 13007, 13011, 13030, 13046, 13104, 13150, 13151, 13152, 13156, 13160, 13301, 13303, 13420, 13435, 18677, 18713, 18725, 18753, 18893, 20813, 22847, 28560])
    quantities = parse_items(args.gear, True)
    if sum(quantities.values()) > 100:
        raise SystemExit('Maximum 100 gear pieces per mail')
    pieces = []
    for item, amount in quantities.items():
        item_id = int(item)
        if item_id not in allowed_gear:
            raise SystemExit('Unknown or starter gear ID: ' + item)
        for _ in range(amount):
            pieces.append({'uid': 'mgear' + uuid.uuid4().hex,
                           'itemId': item_id, 'cards': []})
    attach['gear'] = pieces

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

"""Reduce an adsb.lol UTC daily tar stream to likely passenger legs (ODbL).
Feed the concatenated release parts on stdin. No files from tar are extracted.
"""
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
import gzip
import io
import json
import math
import re
import sys
import tarfile

ROOT = Path(__file__).parent
CARRIERS = json.loads((ROOT / "carriers.json").read_text())
FLIGHT = re.compile(r"([A-Z]{3})0*([1-9][0-9]{0,3})")
INDEX = defaultdict(list)


def load_airports(path):
    known = json.loads((ROOT.parent / "airports.json").read_text())
    for port in json.loads(Path(path).read_bytes()).values():
        code = port["iata"]
        if code not in known or not port["tz"]:
            continue
        lon, lat = known[code]
        if abs(lon - port["lon"]) + abs(lat - port["lat"]) > .15:
            continue
        INDEX[math.floor(lat), math.floor(lon)].append(
            (lat, lon, code, port["elevation"], port["tz"]))


def nearest(point):
    lat, lon = point[1:3]
    x, y = math.floor(lat), math.floor(lon)
    nearby = []
    for i in range(x-1, x+2):
        for j in range(y-1, y+2):
            for a, b, code, alt, zone in INDEX.get((i, j), []):
                km = 111.2 * math.hypot(a-lat, (b-lon)*math.cos(math.radians(lat)))
                if km <= 9 and isinstance(alt, (int, float)) and -500 < point[3]-alt < 2200:
                    nearby.append((km, code, zone))
    nearby.sort()
    if not nearby or (len(nearby)>1 and nearby[1][0]-nearby[0][0]<2):
        return None
    return nearby[0][1:]


def identify(points, base, model):
    # Do not stitch a partial observation to a plausible scheduled route.
    if len(points) < 20 or max(p[3] for p in points) < 6000:
        return
    a, b = points[0], points[-1]
    if not 600 < b[0]-a[0] < 72000:
        return
    origin, dest = nearest(a), nearest(b)
    if not origin or not dest or origin[0] == dest[0]:
        return
    calls = Counter((p[8] or {}).get("flight", "").strip() for p in points)
    calls.pop("", None)
    if not calls:
        return
    call, count = calls.most_common(1)[0]
    match = FLIGHT.fullmatch(call)
    if not match or match[1] not in CARRIERS or count < 3 or count < .95*sum(calls.values()):
        return
    takeoff = datetime.fromtimestamp(base+a[0], ZoneInfo(origin[1]))
    landing = datetime.fromtimestamp(base+b[0], ZoneInfo(dest[1]))
    yield [takeoff.date().isoformat(), match[1]+match[2], origin[0], dest[0],
           model, takeoff.strftime("%H:%M"), landing.strftime("%H:%M"),
           (landing.date()-takeoff.date()).days]


def legs(doc, utc):
    model = doc.get("t") or ""
    if not re.fullmatch(r"[A-Z0-9]{2,4}", model) or (doc.get("dbFlags") or 0)&1:
        return
    base = doc["timestamp"]
    if abs(base-utc)>86400:
        return
    points = []
    for p in doc["trace"]:
        if not 0 <= base+p[0]-utc < 86400:
            continue
        if p[6]&2 or p[3] == "ground":
            yield from identify(points, base, model)
            points = []
        if isinstance(p[3], (int,float)) and (p[4] or 0)>65 and not p[6]&1:
            points.append(p)
    yield from identify(points, base, model)


def extract(day, stream):
    utc = datetime.strptime(day, "%Y-%m-%d").replace(tzinfo=timezone.utc).timestamp()
    matches = set()
    count = 0
    with tarfile.open(fileobj=stream, mode="r|", bufsize=256*1024) as tar:
        for item in tar:
            if not item.isfile() or item.size > 4000000 or not re.fullmatch(
                    r"(?:\./)?traces/[0-9a-f]{2}/trace_full_[0-9a-f]{6}\.json", item.name):
                continue
            try:
                with gzip.GzipFile(fileobj=io.BytesIO(tar.extractfile(item).read())) as data:
                    raw = data.read(24000001)
                if len(raw)>24000000 or not re.search(rb'"flight":"[A-Z]{3}\d',raw):
                    continue
                count += 1
                for row in legs(json.loads(raw), utc):
                    matches.add(tuple(row))
            except (ValueError, TypeError, AttributeError, KeyError, IndexError, OverflowError,
                    ZoneInfoNotFoundError, OSError, EOFError):
                continue
    print(day, count, "candidate traces,", len(matches), "legs", file=sys.stderr)
    if len(matches)<100:
        raise ValueError("Incomplete observation set")
    return sorted(matches)


if __name__ == "__main__":
    load_airports(sys.argv[1])
    json.dump(extract(sys.argv[2], sys.stdin.buffer), sys.stdout, separators=(',', ':'))

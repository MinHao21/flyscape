"""Free daily update for the passenger observation index. No user queries."""
from datetime import date, datetime, timedelta, timezone
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.error import HTTPError
from urllib.request import urlopen
import gzip
import json
import re
import sys

from extract import extract, CARRIERS, ROOT

OUTPUT = ROOT.parent / "public" / "observations.bin"
PUBLISHED = "https://minhao21.github.io/flyscape/observations.bin"
AIRPORTS = "https://raw.githubusercontent.com/mwgg/Airports/a89e4e0dda9d9878337e2da190ebe1ef1d6af705/airports.json"
AIRPORT_HASH = "a7754cbe722ea21f0f9ab1ef07f4f07ee1e85b9cc99191ebde0b49fabb3c149a"
LIMIT = 32000000


def read_url(url, limit):
    with urlopen(url, timeout=90) as r:
        value = r.read(limit + 1)
        if len(value) > limit:
            raise ValueError("Oversize response")
        return value


def validate(day, rows):
    utc = date.fromisoformat(day)
    if not isinstance(rows, list) or not 100 <= len(rows) <= 65000:
        raise ValueError("Invalid day")
    for row in rows:
        local, call, origin, dest, model, start, end, delta = row
        if not (abs((date.fromisoformat(local) - utc).days) <= 1
                and re.fullmatch(r"[A-Z]{3}[1-9]\d{0,3}", call)
                and call[:3] in CARRIERS and origin != dest
                and all(re.fullmatch("[A-Z]{3}", code) for code in (origin, dest))
                and re.fullmatch("[A-Z0-9]{2,4}", model)
                and all(re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", t) for t in (start, end))
                and type(delta) is int and -1 <= delta <= 2):
            raise ValueError("Invalid observation")


def unpack(binary):
    import io
    with gzip.GzipFile(fileobj=io.BytesIO(binary)) as f:
        raw = f.read(LIMIT+1)
    if len(raw)>LIMIT:
        raise ValueError("Observation archive exceeds size limit")
    data = json.loads(raw)
    if (data["version"] != 1 or data["source"] != "adsb.lol"
            or data["license"] != "ODbL-1.0" or not 1 <= len(data["days"]) <= 7):
        raise ValueError("Invalid observation archive")
    for day, rows in data["days"].items():
        validate(day, rows)
    return data["days"]


def publish(days):
    keep = dict(sorted(days.items())[-7:])
    data = {"version": 1, "source": "adsb.lol", "license": "ODbL-1.0", "days": keep}
    blob = gzip.compress(json.dumps(data, separators=(',', ':')).encode(), compresslevel=6, mtime=0)
    unpack(blob)
    OUTPUT.write_bytes(blob)
    print(len(blob), "bytes;", len(keep), "days;", sum(map(len, keep.values())), "observations")


def fetch(day):
    tag = "v" + day.replace("-", ".") + "-planes-readsb-prod-0"
    repo = "adsblol/globe_history_" + day[:4]
    release = json.loads(read_url(f"https://api.github.com/repos/{repo}/releases/tags/{tag}", 500000))
    pieces = {item["name"]:item for item in release["assets"]}
    parts = sorted(pieces)
    if not parts or len(parts)>4 or sum(pieces[p]["size"] for p in parts)>7000000000:
        raise ValueError("Unexpected archive layout")
    with TemporaryDirectory() as tmp:
        file = Path(tmp) / "daily.tar"
        with file.open("wb") as stream:
            for n, name in enumerate(parts):
                item = pieces[name]
                if name != tag+".tar.a"+chr(97+n):
                    raise ValueError("Missing archive part")
                print("Verifying", name, flush=True)
                checksum, size = sha256(), 0
                with urlopen(f"https://github.com/{repo}/releases/download/{tag}/{name}", timeout=120) as r:
                    while chunk := r.read(1024*1024):
                        size += len(chunk)
                        if size > item["size"]:
                            raise ValueError("Oversized archive part")
                        checksum.update(chunk)
                        stream.write(chunk)
                if size!=item["size"] or "sha256:"+checksum.hexdigest()!=item["digest"]:
                    raise ValueError("Unverified archive")
        with file.open("rb") as stream:
            return extract(day, stream)


def refresh(daily):
    days = unpack(OUTPUT.read_bytes())
    # Preserve the rolling window on normal code deployments too.
    try:
        prior = unpack(read_url(PUBLISHED, 12000000))
    except HTTPError as exc:
        # First deployment has no previously published index.
        if exc.code != 404:
            raise
        prior = {}
    days.update(prior)
    if daily:
        from extract import load_airports
        target = (datetime.now(timezone.utc).date() - timedelta(days=1)).isoformat()
        if target not in days:
            ports = read_url(AIRPORTS, 16000000)
            if sha256(ports).hexdigest()!=AIRPORT_HASH:
                raise ValueError("Airport file changed")
            with TemporaryDirectory() as tmp:
                path = Path(tmp) / "ports.json"
                path.write_bytes(ports)
                load_airports(path)
            days[target] = fetch(target)
    publish(days)


if __name__ == "__main__":
    refresh("--daily" in sys.argv)

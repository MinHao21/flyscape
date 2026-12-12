import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
// Exchange only short-lived SDP for a data channel. No ICE servers or relay.
export function encode(desc) {
  return (
    "FS1." +
    btoa(
      String.fromCharCode(
        ...deflateSync(
          strToU8(JSON.stringify({ type: desc.type, sdp: desc.sdp })),
        ),
      ),
    )
  );
}
export function decode(raw, type) {
  const v = raw.trim();
  if (!v.startsWith("FS1.") || v.length > 6000) throw Error();
  const bytes = Uint8Array.from(atob(v.slice(4)), (c) => c.charCodeAt(0));
  const data = JSON.parse(
    strFromU8(inflateSync(bytes, { out: new Uint8Array(16384) })),
  );
  const s = data.sdp;
  if (
    data.type !== type ||
    !s.startsWith("v=0") ||
    !s.includes("a=fingerprint:sha-256 ") ||
    s.match(/^m=/gm)?.length !== 1 ||
    !s.includes("m=application ") ||
    !s.includes("a=candidate:") ||
    s
      .split(/\r?\n/)
      .some(
        (line) =>
          line.startsWith("a=candidate:") && !line.includes(" typ host"),
      )
  )
    throw Error();
  return { type, sdp: s };
}
export async function signal(pc, desc) {
  await pc.setLocalDescription(desc);
  if (pc.iceGatheringState !== "complete")
    await new Promise((resolve) => {
      const timeout = setTimeout(done, 3500);
      function done() {
        clearTimeout(timeout);
        pc.onicegatheringstatechange = null;
        resolve();
      }
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === "complete") done();
      };
    });
  if (!pc.localDescription?.sdp.includes("a=candidate:")) throw Error();
  return encode(pc.localDescription);
}

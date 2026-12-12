import React, { useEffect, useRef, useState } from "react";

// Coordinates are in the 1672 × 941 flight-deck plate, before camera cropping.
function instruments(ctx, feet, heading) {
  function readout(x, y, width, height, value, size, color = "#fff") {
    ctx.fillStyle = "#080b12";
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = color;
    ctx.font = "bold " + size + "px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(value, x + width / 2, y + height / 2 + 1);
  }
  readout(671, 353, 53, 20, heading, 19);
  readout(808, 353, 91, 20, feet, 19);
  for (const x of [417, 1460]) {
    for (let step = -2; step <= 2; step++) {
      const value = feet + step * 200;
      const y = 597 - step * 29;
      readout(
        x - 24,
        y - 15,
        48,
        30,
        value < 0 ? "" : value,
        13,
        step === 0 ? "#bef955" : "#f3f6ff",
      );
    }
    ctx.strokeStyle = "#adf567";
    ctx.strokeRect(x - 23, 585, 46, 24);
  }
  for (const x of [584, 1090]) {
    readout(x - 50, 484, 100, 20, "HDG " + heading, 14, "#86ff71");
    ctx.save();
    ctx.translate(x, 663);
    ctx.fillStyle = "#080b12";
    ctx.beginPath();
    ctx.arc(0, 0, 141, -2.44, -0.7);
    ctx.lineTo(110, -160);
    ctx.lineTo(-110, -160);
    ctx.fill();
    ctx.strokeStyle = "#e6f4ff";
    for (let tick = -8; tick <= 8; tick++) {
      ctx.save();
      ctx.rotate((tick * Math.PI) / 36);
      ctx.beginPath();
      ctx.moveTo(0, -140);
      ctx.lineTo(0, tick % 2 ? -143 : -146);
      ctx.stroke();
      if (tick % 2 === 0) {
        ctx.fillStyle = "#f3f6ff";
        ctx.font = "11px monospace";
        ctx.fillText((Number(heading) + tick * 5 + 360) % 360, 0, -152);
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

// Windshield outlines in the same reference frame as the instruments.
const glass = new Path2D(
  "M0 0 H772 Q790 75 790 286 Q790 300 777 300 Q270 295 0 353 Z " +
  "M892 0 H1672 V353 Q1380 299 892 300 Q880 300 880 287 Q878 60 892 0 Z",
);

export default function FlightDeck({ feet, heading, zoom, reset, terrain, flight }) {
  const ref = useRef(null);
  const [plate, setPlate] = useState(null);
  const [failed, setFailed] = useState(false);
  const pan = useRef({ x: 0, y: 0 });
  const last = useRef(null);
  useEffect(() => {
    const img = new Image();
    img.onload = () => setPlate(img);
    img.onerror = () => setFailed(true);
    img.src = import.meta.env.BASE_URL + "flight-deck.webp";
    return () => {
      img.onload = img.onerror = null;
    };
  }, []);
  useEffect(() => {
    pan.current = { x: 0, y: 0 };
  }, [reset]);
  useEffect(() => {
    if (!plate) return;
    const el = ref.current;
    const ctx = el.getContext("2d");
    function draw(dx = 0, dy = 0) {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      const pixel = Math.min(2, devicePixelRatio);
      const base = Math.max(w / plate.width, h / plate.height);
      const scale = base * zoom;
      const extraX = Math.max(0, plate.width * scale - w);
      const extraY = Math.max(0, plate.height * scale - h);
      // On narrow screens frame the captain's instruments and left windshield.
      const focus = Math.max(
        0.24,
        Math.min(0.5, w / (2 * base * plate.width) + 0.08),
      );
      const centerX = Math.max(0, focus * plate.width * scale - w / 2);
      const centerY = extraY * 0.55;
      const offset = pan.current;
      offset.x = Math.min(centerX, Math.max(centerX - extraX, offset.x + dx));
      offset.y = Math.min(centerY, Math.max(centerY - extraY, offset.y + dy));
      if (el.width !== Math.round(w * pixel)) el.width = Math.round(w * pixel);
      if (el.height !== Math.round(h * pixel))
        el.height = Math.round(h * pixel);
      ctx.setTransform(
        pixel * scale,
        0,
        0,
        pixel * scale,
        (offset.x - centerX) * pixel,
        (offset.y - centerY) * pixel,
      );
      ctx.drawImage(plate, 0, 0);
      if (terrain) {
        ctx.save();
        ctx.clip(glass);
        ctx.drawImage(terrain.view(flight, 0, -0.085, 26, 1672, 360), 0, 0, 1672, 360);
        // Low-contrast glare and the dark edge of the windshield seal.
        const tint = ctx.createLinearGradient(0, 0, 0, 348);
        tint.addColorStop(0, "#17375638");
        tint.addColorStop(0.58, "#72bdd709");
        tint.addColorStop(1, "#11223646");
        ctx.fillStyle = tint;
        ctx.fillRect(0, 0, 1672, 360);
        ctx.strokeStyle = "#1925358a";
        ctx.lineWidth = 7;
        ctx.stroke(glass);
        ctx.restore();
      }
      instruments(ctx, feet, heading);
      el.dataset.ready = "true";
    }
    el.onpointerdown = (e) => {
      last.current = e;
      el.setPointerCapture(e.pointerId);
    };
    el.onpointermove = (e) => {
      if (!last.current) return;
      draw(e.clientX - last.current.clientX, e.clientY - last.current.clientY);
      last.current = e;
    };
    el.onlostpointercapture = () => (last.current = null);
    el.onkeydown = (e) => {
      const delta = {
        ArrowLeft: [64, 0],
        ArrowRight: [-64, 0],
        ArrowUp: [0, 64],
        ArrowDown: [0, -64],
        Home: [0, 0],
      }[e.key];
      if (!delta) return;
      e.preventDefault();
      if (e.key === "Home") pan.current = { x: 0, y: 0 };
      draw(...delta);
    };
    const ro = new ResizeObserver(() => draw());
    ro.observe(el);
    draw();
    return () => ro.disconnect();
  }, [plate, zoom, reset, feet, heading, terrain, flight]);
  return (
    <>
      <canvas
        className="scene"
        ref={ref}
        tabIndex={0}
        aria-label="Cockpit. Zoom in and drag or use arrow keys to pan. Home recenters."
      />
      <span className="deck-status">
        {failed
          ? "Cockpit image unavailable"
          : "ALT " + feet + " ft · HDG " + heading + "°"}
      </span>
    </>
  );
}

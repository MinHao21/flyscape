import React, { useEffect, useRef, useState } from "react";
import * as T from "three";
import { departure, arrival } from "./terrain";
import { makeJet } from "./jet";
import {
  geoOrthographic,
  geoPath,
  geoGraticule10,
  geoInterpolate,
  geoDistance,
} from "d3-geo";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
const land = feature(world, world.objects.countries);
function arrows(el, move) {
  el.onkeydown = (e) => {
    const delta = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      Home: [0, 0],
    }[e.key];
    if (delta) {
      e.preventDefault();
      move(...delta);
    }
  };
}
export function Globe({ p = 0, zoom = 1, reset = 0, paths = null, terrain = null }) {
  const ref = useRef(null),
    center = useRef(null),
    last = useRef(null);
  useEffect(() => {
    const el = ref.current,
      c = el.getContext("2d"),
      from = departure,
      to = arrival,
      at = geoInterpolate(from, to)(p);
    const home = paths?.length
      ? geoInterpolate(...paths[0].path)(0.5)
      : [121, 20];
    const view = center.current?.reset === reset ? center.current.loc : home;
    let [lon, lat] = view;
    function draw() {
      center.current = { reset, loc: [lon, lat] };
      const w = el.clientWidth,
        h = el.clientHeight;
      el.width = w * 2;
      el.height = h * 2;
      c.scale(2, 2);
      const r = Math.min(w, h) * (paths ? 0.465 : 0.85) * zoom,
        g = geoOrthographic()
          .translate(
            paths
              ? [w / 2, h / 2]
              : [w * (w > 760 ? 0.56 : 0.5), h * (w > 760 ? 0.48 : 0.56)],
          )
          .scale(r)
          .rotate([-lon, -lat]),
        path = geoPath(g, c);
      function shape(o, fill, line, width) {
        c.beginPath();
        path(o);
        if (fill) {
          c.fillStyle = fill;
          c.fill();
        }
        c.strokeStyle = line;
        c.lineWidth = width;
        c.stroke();
      }
      shape({ type: "Sphere" }, "#123858", "#4daadd", 2);
      if (terrain) {
        const [cx, cy] = g.translate();
        const radius = r * 1.04;
        const planet = terrain.globe(lon, lat, Math.min(1800, Math.ceil(radius * 3)));
        c.drawImage(planet, cx - radius, cy - radius, radius * 2, radius * 2);
        shape(land, null, "#e1f3ff55", 0.65);
      } else {
        shape(geoGraticule10(), null, "#347298", 0.4);
        shape(land, "#336682", "#6096ad", 0.65);
      }
      if (paths) {
        const glow = c.createRadialGradient(
          w / 2 - r * 0.34,
          h / 2 - r * 0.46,
          0,
          w / 2,
          h / 2,
          r,
        );
        glow.addColorStop(0, "#79ddff50");
        glow.addColorStop(0.72, "#030f2855");
        glow.addColorStop(1, "#010e2299");
        shape({ type: "Sphere" }, glow, "#64d6ff", 1);
        const seen = new Set(),
          boxes = [];
        for (const { path, from, to } of paths) {
          shape({ type: "LineString", coordinates: path }, null, "#62f7eb", 2);
          path.forEach((loc, i) => {
            const code = i ? to : from;
            if (geoDistance(loc, [lon, lat]) > Math.PI / 2 || seen.has(code))
              return;
            seen.add(code);
            const [x, y] = g(loc);
            c.fillStyle = "#fff";
            c.beginPath();
            c.arc(x, y, 3.7, 0, 2 * Math.PI);
            c.fill();
            c.font = "bold 12px sans-serif";
            if (w > 240 && h > 215) {
              for (const [u, v] of [
                [x + 6, y - 5],
                [x - 33, y + 14],
                [x - 35, y - 8],
                [x + 8, y + 17],
              ]) {
                if (
                  u < 0 ||
                  u + 29 > w ||
                  v < 13 ||
                  v > h ||
                  boxes.some(
                    ([a, b]) => Math.abs(a - u) < 34 && Math.abs(b - v) < 15,
                  )
                )
                  continue;
                boxes.push([u, v]);
                c.fillText(code, u, v);
                break;
              }
            }
          });
        }
        return;
      }
      shape({ type: "LineString", coordinates: [from, to] }, null, "#ddd", 2);
      shape(
        { type: "LineString", coordinates: [from, at] },
        null,
        "#46e6ff",
        4,
      );
      for (const [loc, txt] of [
        [from, "KUL"],
        [to, "NRT"],
        [at, "✈"],
      ]) {
        if (geoDistance(loc, [lon, lat]) > Math.PI / 2) continue;
        const [x, y] = g(loc);
        c.fillStyle = "white";
        c.font = "bold 15px sans-serif";
        if (txt === "✈") {
          c.save();
          c.translate(x, y);
          c.rotate(-0.6);
          c.font = "36px sans-serif";
          c.fillStyle = "#74f7ff";
          c.fillText(txt, -14, 12);
          c.restore();
        } else {
          c.fillRect(x - 4, y - 4, 8, 8);
          c.fillText(txt, x + 10, y - 8);
        }
      }
    }
    arrows(el, (x, y) => {
      if (!x && !y) {
        [lon, lat] = home;
      } else {
        lon -= x * 8;
        lat = Math.max(-85, Math.min(85, lat + y * 8));
      }
      draw();
    });
    el.onpointerdown = (e) => {
      last.current = e;
      el.setPointerCapture(e.pointerId);
    };
    el.onpointermove = (e) => {
      if (!last.current) return;
      lon -= (e.clientX - last.current.clientX) / 6;
      lat = Math.max(-85, Math.min(85, lat + (e.clientY - last.current.clientY) / 6));
      last.current = e;
      draw();
    };
    el.onlostpointercapture = () => (last.current = null);
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    draw();
    return () => ro.disconnect();
  }, [p, zoom, reset, paths, terrain]);
  return (
    <canvas
      ref={ref}
      className="globe"
      tabIndex={0}
      aria-label="Route globe. Drag or use arrow keys to rotate. Home resets."
    />
  );
}
export function Scene({ cam, seat, paused, zoom, reset, terrain, flight, angle, onUnavailable }) {
  const ref = useRef(null),
    state = useRef({}),
    [fallback, setFallback] = useState(false);
  const sideName =
    cam !== "Window" ? "" : seat.endsWith("A") ? "port" : "starboard";
  state.current = { paused, zoom, flight, angle };
  useEffect(() => {
    const el = ref.current;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({
        alpha: true,
        antialias: true,
        canvas: el,
        preserveDrawingBuffer: true,
      });
    } catch {
      if (terrain) onUnavailable();
      setFallback(true);
      return;
    }
    if (terrain) el.before(terrain.canvas);
    setFallback(false);
    const scene = new T.Scene(),
      sun = new T.DirectionalLight(0xffedd5, 2.04),
      jet = makeJet(sun.position),
      camera = new T.PerspectiveCamera(26, 1, 0.09, 1500);
    scene.add(jet, new T.HemisphereLight(0xeaf5ff, 0x6983a2, 1.84));
    sun.position.set(-60, 80, -30);
    scene.add(sun);
    const fill = new T.DirectionalLight(0xfff2e5, 0.5);
    fill.position.set(-20, 10, 50);
    scene.add(fill);
    if (terrain) {
      // Keep the shadow camera tight around the 67 m aircraft.
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFShadowMap;
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      Object.assign(sun.shadow.camera, {
        left: -38, right: 38, top: 38, bottom: -38, near: 45, far: 150,
      });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.bias = -0.00035;
      sun.shadow.normalBias = 0.055;
      jet.traverse((part) => {
        if (part.isMesh) part.castShadow = part.receiveShadow = true;
      });
      fill.color.setHex(0xb9d5ff);
      fill.intensity = 0.38;
    }
    let currentAngle, front, above, yaw, pitch, initial,
      last,
      time = 0,
      frame,
      prev = 0,
      dirty = true,
      lastFlight,
      from,
      changedAt = 0,
      moving = false,
      fence,
      z = 0;
    const side = sideName === "port" ? -1 : 1;
    const seatX = 22 - (parseInt(seat, 10) - 1) * 1.1;
    function preset(name) {
      currentAngle = name;
      front = terrain && name === "Flyby";
      above = terrain && name === "Aerial";
      yaw = front ? .86 : above ? -.98 : terrain ? -.51 : -.72;
      pitch = front ? -.048 : above ? .49 : terrain ? .107 : .24;
      // Frame Haneda on the Tokyo Bay demo stop without changing the flight.
      if (above && Math.abs(state.current.flight.lon - 139.794) < .035) {
        yaw = -.158;
        pitch = .29;
      }
      if (cam === "Window") {
        yaw = 0;
        pitch = terrain ? .018 : .09;
      }
      initial = [yaw, pitch];
      dirty = true;
    }
    function turn(x, y) {
      yaw += x;
      pitch = T.MathUtils.clamp(pitch + y, -1.22, 1.22);
      if (cam === "Window") {
        yaw = T.MathUtils.clamp(yaw, -0.6, 0.6);
        pitch = T.MathUtils.clamp(pitch, -0.48, 0.48);
      }
      dirty = true;
    }
    arrows(el, (x, y) => {
      if (!x && !y) [yaw, pitch] = initial;
      turn(x * 0.13, y * 0.1);
    });
    function resize() {
      const w = el.clientWidth,
        h = el.clientHeight;
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      dirty = true;
    }
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();
    el.onpointerdown = (e) => {
      last = e;
      el.setPointerCapture(e.pointerId);
    };
    el.onpointermove = (e) => {
      if (!last) return;
      turn(
        (e.clientX - last.clientX) * 0.007,
        (e.clientY - last.clientY) * 0.006,
      );
      last = e;
      dirty = true;
    };
    el.onlostpointercapture = () => (last = null);
    function render(t) {
      frame = requestAnimationFrame(render);
      if (currentAngle !== state.current.angle) preset(state.current.angle);
      if (
        !dirty &&
        z === state.current.zoom &&
        (!terrain || lastFlight === state.current.flight) &&
        (state.current.paused ? !moving : t - prev < 42)
      )
        return;
      // Never queue interpolated frames behind a busy mobile GPU.
      const gl = terrain && terrain.canvas.getContext("webgl2");
      if (terrain && (!gl || gl.isContextLost())) return;
      if (fence) {
        if (!dirty && !state.current.paused && z === state.current.zoom &&
            gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED) return;
        gl.deleteSync(fence);
        fence = null;
      }
      time += Math.min(60, t - prev) * (state.current.paused ? 0 : 0.001);
      prev = t;
      dirty = false;
      z = state.current.zoom;
      const w = el.clientWidth,
        h = el.clientHeight,
        small = w < 760;
      const dir = new T.Vector3(
        Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        Math.cos(yaw) * Math.cos(pitch),
      );
      camera.clearViewOffset();
      if (cam === "Aircraft") {
        camera.fov = above ? 51 : 26;
        camera.position.copy(
          dir.multiplyScalar(
            Math.max(
              above ? 102 : 112,
              w < 371
                ? 190 / camera.aspect
                : small
                  ? (front || above ? 181 : 153) / camera.aspect
                  : 235 / camera.aspect,
            ) / z * (above ? (small ? .56 : .79) : 1),
          ),
        );
        camera.lookAt(0, 1, 0);
        camera.setViewOffset(
          w,
          h,
          -w * (w < 371 ? -0.01 : small ? 0.06 : 0.073),
          -h * (small ? 0.08 : above ? -.014 : 0.045),
          w,
          h,
        );
        jet.rotation.x = (front ? .155 : terrain ? .215 : .125) + Math.sin(time * 0.45) * 0.021;
        jet.position.y = Math.sin(time * 0.64) * 0.32;
      } else {
        camera.fov = (terrain && small ? 82 : 70) / z;
        // The nose points along +X. Sight along the wing from the selected
        // row, keeping the tip near the frame even in a narrow phone viewport.
        const tip = Math.atan2(seatX + 17, 29);
        const offset = Math.min(0.42, Math.atan(0.7 * camera.aspect) * 0.44);
        const bearing = tip - offset * Math.tanh((seatX + 10) / 8);
        // Look past the leading edge from overwing rows. On a phone the
        // swept wing would otherwise fill the entire lower half of the view.
        const overWing = terrain && seatX >= -9 && seatX <= 4;
        const aim = overWing ? (small ? -0.32 : -0.008) : bearing;
        const angle = T.MathUtils.clamp(aim - side * yaw, -1.2, 1.2);
        camera.position.set(seatX, terrain ? 1.26 : 0.51, 3.08 * side);
        dir.set(-Math.sin(angle), Math.tan(pitch), side * Math.cos(angle));
        camera.lookAt(camera.position.clone().add(dir));
      }
      camera.updateProjectionMatrix();
      if (terrain && w && h) {
        if (lastFlight !== state.current.flight) {
          from = lastFlight;
          lastFlight = state.current.flight;
          changedAt = t;
        }
        const blend = (t - changedAt) / 1000;
        moving = !state.current.paused && from && blend < 1 &&
          Math.abs(lastFlight.lon - from.lon) < .16;
        const sample = moving ? {
          ...lastFlight,
          lon: T.MathUtils.lerp(from.lon, lastFlight.lon, blend),
          lat: T.MathUtils.lerp(from.lat, lastFlight.lat, blend),
          altitude: T.MathUtils.lerp(from.altitude, lastFlight.altitude, blend),
        } : lastFlight;
        // Rotate the terrain's east/up/south frame into forward/up/right.
        const { course, sun: light } = lastFlight;
        const sin = Math.sin(course), cos = Math.cos(course);
        sun.position.set(
          light.x * sin - light.z * cos,
          light.y,
          light.x * cos + light.z * sin,
        ).multiplyScalar(100);
        sun.color.setRGB(1, 0.51 + light.y * 0.44, 0.24 + light.y * 0.65);
        sun.intensity = 3.35 - light.y * .67;
        const look = camera.getWorldDirection(dir);
        terrain.view(
          sample,
          Math.atan2(look.z, look.x),
          Math.asin(look.y),
          camera.fov,
          w, h,
        );
        if (gl && !gl.isContextLost()) fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      }
      renderer.render(scene, camera);
      const sky = el.parentElement.querySelector(".sky");
      if (sky) {
        const drift = Math.sin(time * 0.2);
        const size = 1.16 + Math.max(0, z - 1) * 0.48;
        sky.style.transform =
          cam === "Aircraft"
            ? `scale(1.02) translateX(${drift}%)`
            : `scale(${size}) translate(${yaw * 9 + drift}%, ${pitch * 11}%)`;
      }
    }
    render(0);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      jet.traverse((m) => {
        m.geometry?.dispose();
        m.material?.map?.dispose();
        m.material?.dispose();
      });
      sun.shadow.dispose();
      if (fence) terrain.canvas.getContext("webgl2")?.deleteSync(fence);
      terrain?.canvas.remove();
      // A remounted renderer reuses this WebGL context after a seat change.
      const gl = renderer.getContext();
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      renderer.dispose();
    };
  }, [cam, seat, reset, terrain]);
  return (
    <>
      {!terrain && <img
        key={cam + sideName}
        className={"sky " + sideName}
        alt=""
        src={import.meta.env.BASE_URL + (sideName === "starboard" ? "pacific.webp" : "fuji.png")}
      />}
      {fallback && (
        <img
          className={"fallback " + sideName}
          src={import.meta.env.BASE_URL + cam + ".png"}
          alt="Static flight preview"
        />
      )}
      <canvas
        ref={ref}
        className="scene"
        tabIndex={0}
        aria-label={
          "3D " +
          cam +
          " scene, drag or use arrow keys to look around. Home resets."
        }
      />
      {cam === "Window" && <div className="rim" />}
    </>
  );
}

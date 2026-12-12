import * as T from "three";
import { geoInterpolate } from "d3-geo";

export const departure = [101.71, 2.74];
export const arrival = [140.39, 35.77];
const track = geoInterpolate(departure, arrival);
const rad = Math.PI / 180;

// Use the local tangent of the same great circle as the route view.
export function flightAt(progress, feet) {
  if (!Number.isFinite(progress) || !Number.isFinite(feet))
    throw new RangeError("Invalid flight position");
  const p = T.MathUtils.clamp(progress, 0, 1);
  const [lon, lat] = track(p);
  const [x, y] = track(p + 0.00001);
  const delta = (x - lon) * rad;
  const course = Math.atan2(
    Math.sin(delta) * Math.cos(y * rad),
    Math.cos(lat * rad) * Math.sin(y * rad) -
      Math.sin(lat * rad) * Math.cos(y * rad) * Math.cos(delta),
  );
  return {
    lon,
    lat,
    course,
    altitude: T.MathUtils.clamp(feet * 0.0003048, 0, 20),
  };
}

const worldSize = 3600 * 1800;
const size = worldSize + 3000 * 2580;
let cached;
export async function loadRelief(signal) {
  if (cached) return cached;
  const response = await fetch(import.meta.env.BASE_URL + "etopo1-v1.bin", {
    signal,
  });
  if (!response.ok || !response.body) throw new Error("Terrain unavailable");
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  const reader = stream.getReader();
  const bytes = new Uint8Array(size);
  let cursor = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (cursor + value.length > size)
        throw new Error("Oversized terrain pack");
      bytes.set(value, cursor);
      cursor += value.length;
    }
    if (cursor !== size) throw new Error("Incomplete terrain pack");
    cached = bytes;
    return bytes;
  } finally {
    await reader.cancel().catch(() => {});
  }
}

const elevation = `
  uniform sampler2D world;
  uniform sampler2D detail;
  uniform mat3 basis;
  varying vec3 geo;
  varying vec3 local;
  // ETOPO1 grid nodes start at -180,90. DataTexture rows run north to south.
  float heightAt(vec2 ll) {
    vec2 uv = (vec2(ll.x, -ll.y) + vec2(180.,90.) + 1./120.) / vec2(360.,180.);
    float h = texture2D(world, uv).r;
    vec2 region = vec2(ll.x - 96.,40. - ll.y);
    vec2 edge = min(region, vec2(50.,43.) - region);
    float blend = smoothstep(0.,0.35,min(edge.x,edge.y));
    if (blend > 0.) {
      vec2 duv = (region + 1./120.) / vec2(50.,43.);
      h = mix(h, texture2D(detail,duv).r, blend);
    }
    float k = h * 255. - 64.;
    return k * k * (k < 0. ? -11./4096. : 9./36481.);
  }
  vec2 degreesAt(vec3 p) {
    return degrees(vec2(atan(p.y,p.x),asin(clamp(p.z,-1.,1.))));
  }
`;

const vertexShader =
  elevation +
  `
  void main(){
    #ifdef PLANET
      geo = basis * position;
      float height = max(0., heightAt(degreesAt(geo)));
      local = position * (1. + height * .003);
    #else
      // Tangent plane in km. Concentrate vertices near the viewer and bend
      // the mesh over the horizon with a spherical Earth of radius 6371 km.
      vec2 q = position.xy;
      vec2 span = q * (65. + 410. * q * q);
      vec3 n = normalize(vec3(span, 6371.));
      geo = basis * n;
      float height = max(0., heightAt(degreesAt(geo)));
      local = vec3(n.x, n.z, -n.y) * (6371. + height) - vec3(0.,6371.,0.);
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(local,1.);
  }
`;

const fragmentShader =
  elevation +
  `
  const vec3 haze = vec3(.82,.9,.95);
  float hash(vec2 v) {
    vec3 p=fract(v.xyx*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main(){
    vec3 n=normalize(geo);
    vec2 ll=degreesAt(n);
    float h=heightAt(ll);
    vec2 km=ll*vec2(95.,111.);
    float grain=noise(km*1.7)*.55+noise(km*5.)*.3+noise(km*20.)*.15;
    vec3 color;
    if(h<=0.) {
      float shelf=exp(3.*h);
      color=mix(vec3(.025,.16,.32),vec3(.025,.46,.56),shelf);
      color+=vec3(.07,.15,.18)*exp(55.*h);
      #ifndef PLANET
        vec3 view=normalize(local-cameraPosition);
        float shine=pow(max(0.,dot(view,normalize(vec3(-.4,-.19,-1.)))),42.);
        color+=vec3(.97,.78,.52)*shine*(.13+grain*grain);
        color+=.038*(grain-.5)+.025*noise(km*.21);
      #endif
    } else {
      float stepDeg=.01667;
      #ifdef PLANET
        stepDeg=.10;
      #endif
      vec2 d=vec2(stepDeg,0.);
      vec2 grad=vec2(heightAt(ll+d)-heightAt(ll-d),
                     heightAt(ll+d.yx)-heightAt(ll-d.yx));
      // A low-angle key light and small-scale surface variation preserve
      // the shape of ridges when the elevation grid is magnified.
      float textureScale = smoothstep(.02,.45,h);
      float relief = noise(km*.58+noise(km*1.4))*.52+noise(km*1.1)*.23+grain*.25;
      grad+=vec2(relief-.5,grain-.5)*.56*textureScale;
      vec3 normal=normalize(vec3(-grad,stepDeg*23.));
      float sun=max(0., dot(normal, normalize(vec3(-.87,.38,.43))));
      float desert=smoothstep(.1,.6,noise(ll*.23))*(1.-smoothstep(3.,12.,abs(abs(ll.y)-25.)));
      color=mix(vec3(.13,.34,.25),vec3(.69,.54,.32),desert*.73);
      color=mix(color,vec3(.31,.43,.32),smoothstep(.25,1.6,h));
      color=mix(color,vec3(.61,.61,.63),smoothstep(1.6,2.8,h));
      float snow=h+.55*grain+max(0.,abs(ll.y)-52.)*.16;
      #ifdef PLANET
        color=mix(color,vec3(.89,.91,.95),smoothstep(4.7,5.95,snow));
      #else
        float flats = (1.-smoothstep(.02,.22,h)) * (1.-desert);
        vec2 field=mat2(.86,.50,-.50,.86)*km;
        float blocks=hash(floor(field*vec2(7.,13.)));
        color=mix(color,vec3(.36,.4,.27)+blocks*.18,flats*smoothstep(.25,.7,relief));
        color+=.23*(relief-.5)+.13*(grain-.5);
        color=mix(color,vec3(.96,.98,1.),smoothstep(2.03,2.88,snow));
      #endif
      color=color*(.45+sun*1.01+grain*.16)+vec3(.10,.065,.02)*sun;
    }
    #ifdef PLANET
      float rim=1.-max(0.,normalize(local).z);
      color*=1.12-.5*rim;
      color=mix(color,vec3(.31,.72,.99),.65*pow(rim,3.));
    #else
      float dist=length(local-cameraPosition);
      color=mix(color,vec3(.21,.48,.77),.58*(1.-exp(-dist/68.)));
      // A broken cloud deck at 2 km, keyed to world space for parallax.
      if (cameraPosition.y>2.1 && local.y<2.) {
        float t=(cameraPosition.y-2.)/(cameraPosition.y-local.y);
        vec2 cloud=km+vec2(-local.x,local.z)*(1.-t);
        float base=noise(cloud*.055);
        float vapor=base*.5+noise(cloud*.27)*.25+noise(cloud*.74)*.15+noise(cloud*1.8)*.10;
        float edge=smoothstep(.64,.80,vapor)*(1.-smoothstep(38.,90.,dist*t));
        color=mix(color,mix(vec3(.65,.77,.92),vec3(1.,.99,.96),smoothstep(.63,.8,vapor)),edge*.93);
      }
      color=mix(color,haze,1.-exp(-pow(dist/166.,1.7)));
    #endif
    gl_FragColor=vec4(color,1.);
  }
`;

function texture(bytes, w, h) {
  const t = new T.DataTexture(bytes, w, h, T.RedFormat);
  t.magFilter = t.minFilter = T.LinearFilter;
  if (w === 3600) t.wrapS = T.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

export function createTerrain(bytes, fail) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    preserveDrawingBuffer: true,
  });
  const canvas = renderer.domElement;
  canvas.className = "terrain-surface";
  canvas.setAttribute("aria-hidden", "true");
  renderer.debug.onShaderError = fail;
  canvas.addEventListener("webglcontextlost", fail);
  const world = texture(bytes.subarray(0, worldSize), 3600, 1800);
  const detail = texture(bytes.subarray(worldSize), 3000, 2580);
  const basis = new T.Matrix3();
  function surface(geometry, defines) {
    const material = new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      defines,
      uniforms: {
        world: { value: world },
        detail: { value: detail },
        basis: { value: basis },
      },
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }
  const patch = surface(new T.PlaneGeometry(2, 2, 256, 256), {});
  const earth = surface(new T.SphereGeometry(1, 384, 192), { PLANET: 1 });
  const camera = new T.PerspectiveCamera(50, 1, 0.04, 800);
  const orbit = new T.OrthographicCamera(-1.04, 1.04, 1.04, -1.04, 0.01, 6);
  orbit.position.z = 3;
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms: { pitch: { value: 0 }, fov: { value: 1 } },
      vertexShader: `varying float y; void main(){ y=position.y; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: `varying float y; uniform float pitch, fov;
      void main(){
        float h=atan(y*fov)+pitch+.055;
        vec3 tint=mix(vec3(.82,.9,.95),vec3(.29,.64,.92),smoothstep(0.,.24,h));
        tint=mix(tint,vec3(.03,.22,.53),smoothstep(.14,.76,h));
        gl_FragColor=vec4(tint,1.);
      }`,
    }),
  );
  sky.frustumCulled = false;
  function prepare(lon, lat, w, h) {
    if (canvas.width !== w || canvas.height !== h)
      renderer.setSize(w, h, false);
    const a = lon * rad,
      b = lat * rad;
    // East, north, up expressed in Earth-centered Cartesian coordinates.
    basis.set(
      -Math.sin(a),
      -Math.sin(b) * Math.cos(a),
      Math.cos(b) * Math.cos(a),
      Math.cos(a),
      -Math.sin(b) * Math.sin(a),
      Math.cos(b) * Math.sin(a),
      0,
      Math.cos(b),
      Math.sin(b),
    );
    renderer.clear();
  }
  renderer.autoClear = false;
  let previous;
  return {
    canvas,
    globe(lon, lat, size) {
      const key = [lon, lat, size].join(",");
      if (previous === key) return canvas;
      prepare(lon, lat, size, size);
      renderer.render(earth, orbit);
      previous = key;
      return canvas;
    },
    view(flight, yaw, pitch, fov, w, h) {
      const scale = Math.min(devicePixelRatio, 1600 / w, 1100 / h);
      const width = Math.max(1, Math.round(w * scale)),
        height = Math.max(1, Math.round(h * scale));
      const key = [
        flight.lon,
        flight.lat,
        flight.altitude,
        flight.course,
        yaw,
        pitch,
        fov,
        width,
        height,
      ].join(",");
      if (previous === key) return canvas;
      prepare(flight.lon, flight.lat, width, height);
      const bearing = flight.course + yaw;
      camera.aspect = width / height;
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.position.set(0, Math.max(0.45, flight.altitude), 0);
      camera.rotation.set(pitch, -bearing, 0, "YXZ");
      sky.material.uniforms.pitch.value = pitch;
      sky.material.uniforms.fov.value = Math.tan((fov * rad) / 2);
      renderer.render(sky, camera);
      renderer.render(patch, camera);
      previous = key;
      return canvas;
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", fail);
      for (const mesh of [patch, earth, sky]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      world.dispose();
      detail.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

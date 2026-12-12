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
    // Approximate solar direction on a late-summer demo day. KUL departs
    // 01:50 UTC. Use local solar time rather than the viewer's device time.
    sun: sunlight(lon, lat, p),
    altitude: T.MathUtils.clamp(feet * 0.0003048, 0, 20),
  };
}

function sunlight(lon, lat, p) {
  const hour = ((110 + 395 * p) / 4 + lon - 180) * rad;
  const dec = 10 * rad;
  const north =
    Math.cos(lat * rad) * Math.sin(dec) -
    Math.sin(lat * rad) * Math.cos(dec) * Math.cos(hour);
  const up =
    Math.sin(lat * rad) * Math.sin(dec) +
    Math.cos(lat * rad) * Math.cos(dec) * Math.cos(hour);
  return new T.Vector3(-Math.cos(dec) * Math.sin(hour), up, -north);
}

const worldSize = 3600 * 1800;
const size = worldSize + 3000 * 2580;
let cached;
async function grid(file, size, signal) {
  const response = await fetch(import.meta.env.BASE_URL + file, {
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
    return bytes;
  } finally {
    await reader.cancel().catch(() => {});
  }
}

// The 2D map only needs one height grid, even without WebGL or imagery.
export function loadMapGrid(city, signal) {
  if (cached) return Promise.resolve(city ? cached.japan : cached.bytes);
  return city ? grid("japan-v1.bin", 3600 * 2400, signal)
    : grid("etopo1-v1.bin", size, signal);
}

async function imagery(file, width, height, signal) {
  const response = await fetch(import.meta.env.BASE_URL + file, { signal });
  if (!response.ok) throw new Error("Surface imagery unavailable");
  const bitmap = await createImageBitmap(await response.blob());
  if (bitmap.width !== width || bitmap.height !== height || signal.aborted) {
    bitmap.close();
    throw new Error("Invalid surface image");
  }
  return bitmap;
}

export async function loadRelief(signal) {
  if (cached) return cached;
  const loaded = await Promise.allSettled([
    grid("etopo1-v1.bin", size, signal),
    grid("japan-v1.bin", 3600 * 2400, signal),
    imagery("marble-world.webp", 2560, 1280, signal),
    imagery("marble-route.webp", 2048, 2048, signal),
    imagery("marble-regions.webp", 1024, 3072, signal),
  ]);
  const failed = loaded.find((item) => item.status === "rejected");
  if (failed || signal.aborted) {
    for (const item of loaded) item.value?.close?.();
    throw failed?.reason ?? signal.reason;
  }
  const [bytes, japan, globalMap, route, regions] = loaded.map(
    (item) => item.value,
  );
  cached = { bytes, japan, globalMap, route, regions };
  return cached;
}

const elevation = `
  uniform sampler2D world;
  uniform sampler2D detail;
  uniform sampler2D japanDem;
  uniform mat3 basis;
  float japanWeight(vec2 ll) {
    vec2 q=vec2(ll.x-138.,36.-ll.y);
    vec2 edge=min(q,vec2(3.,2.)-q);
    // No SRTM tile at 34 N 140 E. Blend along its two inner edges.
    return smoothstep(0.,.065,min(min(edge.x,edge.y),max(2.-q.x,1.-q.y)));
  }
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
    float base=k*k*(k < 0. ? -11./4096. : 9./36481.);
    #ifndef PLANET
      float weight=japanWeight(ll);
      if(weight>0.) {
        vec2 coord=(vec2(ll.x-138.,36.-ll.y)+1./2400.)/vec2(3.,2.);
        float fine=texture2D(japanDem,coord).r;
        float km=fine>0.002 ? fine*fine*4. : min(base,-.007);
        return mix(base,km,weight);
      }
    #endif
    return base;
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
      vec2 span = q * (36. + 150. * q * q + 289. * q * q * q * q * q * q);
      vec3 n = normalize(vec3(span, 6371.));
      geo = basis * n;
      float height = max(0., heightAt(degreesAt(geo)));
      local = vec3(n.x, n.z, -n.y) * (6371. + height) - vec3(0.,6371.,0.);
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(local,1.);
  }
`;

const atmosphere = `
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
  uniform vec3 sunDir;
  vec3 hazeColor(vec3 ray){
    float warmth=1.-smoothstep(.12,.67,sunDir.y);
    float glow=pow(max(0.,dot(ray,sunDir)),4.);
    return mix(vec3(.82,.90,.98),vec3(1.,.785,.59),warmth*(.5+.5*glow));
  }
  float cloudField(vec2 p){
    float base=noise(.077*p);
    float body=noise(.235*p+base);
    return .46*base+.29*body+.14*noise(.61*p+body)+.07*noise(1.81*p)+.04*noise(4.3*p);
  }
`;

const skyShader =
  atmosphere +
  `
  varying vec3 direction;
  uniform float altitude;
  void main(){
    vec3 ray=normalize(direction);
    float h=max(0.,ray.y+sqrt(2.*altitude/6371.));
    float glow=max(0.,dot(ray,sunDir));
    vec3 tint=mix(hazeColor(ray),vec3(.32,.64,.94),smoothstep(0.,.30,h));
    tint=mix(tint,vec3(.026,.16,.42),smoothstep(.12,.91,h));
    vec2 p=ray.xz/max(.014,h);
    float cirrus=cloudField(p*vec2(9.,44.));
    tint=mix(tint,vec3(1.,.966,.925),smoothstep(.51,.83,cirrus)*.52*smoothstep(.015,.17,h));
    tint+=vec3(1.,.81,.57)*(.23*pow(glow,15.)+.52*pow(glow,150.)+smoothstep(.99990,.99998,glow));
    gl_FragColor=vec4(tint,1.);
  }
`;

const fragmentShader =
  elevation +
  atmosphere +
  `
  uniform sampler2D blueMarble;
  uniform sampler2D southeast;
  uniform sampler2D areas;
  float insetWeight(vec2 uv) {
    vec2 edge = min(uv,1.-uv);
    return smoothstep(.005,.055,min(edge.x,edge.y));
  }
  vec3 satellite(vec2 ll) {
    vec2 p = vec2(ll.x,-ll.y);
    vec3 rgb = texture2D(blueMarble,p / vec2(360.,180.) + .5).rgb;
    vec2 route = (p - vec2(90.,-54.))/72.;
    rgb = mix(rgb,texture2D(southeast,route).rgb,insetWeight(route));
    // The three 2x2 tile groups are stacked north first in one texture.
    float row = ll.y > 30. ? 0. : ll.y > 12. ? 1. : 2.;
    vec2 nw = row == 0. ? vec2(137.25,-38.25) :
              row == 1. ? vec2(119.25,-24.75) : vec2(99.,-4.5);
    vec2 uv = (p - nw)/4.5;
    vec3 sharp = texture2D(areas,vec2(uv.x,(uv.y+row)/3.)).rgb;
    return mix(rgb,sharp,insetWeight(uv));
  }
  void main(){
    vec3 n=normalize(geo);
    vec2 ll=degreesAt(n);
    float h=heightAt(ll);
    vec2 km=ll*vec2(93.,111.);
    vec3 photo=satellite(ll);
    vec3 color;
    if(h<=0.) {
      float shelf=exp(h*4.);
      color=mix(vec3(.028,.145,.285),vec3(.055,.41,.48),shelf);
      color+=vec3(.07,.14,.16)*exp(52.*h);
      #ifndef PLANET
        vec3 ray=normalize(local-cameraPosition);
        vec2 waves=km*vec2(6.,32.);
        float ripples=noise(waves)*.45+noise(waves*2.3)*.25+noise(km*2.7)*.3;
        vec3 refl=reflect(ray,normalize(vec3(.045*(ripples-.5),1.,.04*(noise(km*9.)-.5))));
        float glint=max(0.,dot(refl,sunDir));
        color=mix(color,hazeColor(ray),.38*pow(1.-abs(ray.y),3.));
        color+=vec3(1.,.82,.55)*(pow(glint,100.)*.3+pow(glint,650.)*.95);
        color+=.083*(ripples-.5)+.035*noise(km*.19);
      #endif
    } else {
      float stepDeg=mix(.01667,.00094,japanWeight(ll));
      #ifdef PLANET
        stepDeg=.06;
      #endif
      vec2 d=vec2(stepDeg,0.);
      vec2 grad=vec2(heightAt(ll+d)-heightAt(ll-d),
                     heightAt(ll+d.yx)-heightAt(ll-d.yx));
      vec3 normal=normalize(vec3(-grad.x,stepDeg*102.,grad.y));
      float lit=max(0.,dot(normal,sunDir));
      // The source mosaic is display encoded. Lift its dark vegetation while
      // retaining the contrast of valleys and the lighter urban fabric.
      color=pow(max(photo,vec3(.016)),vec3(.78))*vec3(1.13,1.05,1.09);
      #ifdef PLANET
        color*=1.08;
      #else
        float grain=noise(km*23.)*.24+noise(km*4.)*.34+noise(km*1.85)*.42;
        color+=(grain-.5)*.17;
        float snow=smoothstep(2.45,3.1,h+.52*grain);
        color=mix(color,vec3(.96,.98,1.),snow);
        color*=vec3(.52,.60,.75)+lit*vec3(1.04,.87,.63);
        color+=vec3(.045,.05,.068)*(1.-lit);
      #endif
    }
    #ifdef PLANET
      float rim=1.-max(0.,normalize(local).z);
      color*=1.09-.43*rim;
      color=mix(color,vec3(.31,.72,.99),.67*pow(rim,3.));
    #else
      vec3 ray=normalize(local-cameraPosition);
      float dist=length(local-cameraPosition);
      color=mix(color,vec3(.245,.46,.76),.60*(1.-exp(-dist/80.)));
      // Cloud shadows and tops use the same world-anchored field.
      if (cameraPosition.y>2.4 && local.y<2.4) {
        float cover=smoothstep(2.4,3.,cameraPosition.y)*(1.-smoothstep(1.8,2.4,local.y));
        float t=(cameraPosition.y-2.4)/(cameraPosition.y-local.y);
        vec2 footprint=km+vec2(-local.x,local.z)*(1.-t);
        float shadow=noise((km+vec2(sunDir.x,-sunDir.z)*2.4/max(.3,sunDir.y))*.077);
        color*=1.-.19*smoothstep(.54,.92,shadow)*cover;
        float billow=cloudField(footprint);
        float opacity=smoothstep(.58,.73,billow)*cover;
        float glow=smoothstep(.56,.85,billow);
        vec3 clouds=mix(vec3(.56,.67,.84),vec3(1.,.985,.935),glow);
        color=mix(color,clouds,opacity*(1.-smoothstep(35.,112.,dist*t)));
      }
      color=mix(color,hazeColor(ray),1.-exp(-pow(dist/153.,1.75)));
    #endif
    gl_FragColor=vec4(color,1.);
  }
`;

function texture(bytes, w, h, wrap = false) {
  const t = new T.DataTexture(bytes, w, h, T.RedFormat);
  t.magFilter = t.minFilter = T.LinearFilter;
  if (wrap) t.wrapS = T.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

export function createTerrain(
  { bytes, japan, globalMap, route, regions },
  fail,
) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    preserveDrawingBuffer: true,
  });
  const canvas = renderer.domElement;
  canvas.className = "terrain-surface";
  canvas.setAttribute("aria-hidden", "true");
  renderer.debug.onShaderError = fail;
  canvas.addEventListener("webglcontextlost", fail);
  const world = texture(bytes.subarray(0, worldSize), 3600, 1800, true);
  const detail = texture(bytes.subarray(worldSize), 3000, 2580);
  const japanDem = texture(japan, 3600, 2400);
  function map(bitmap) {
    const t = new T.Texture(bitmap);
    t.flipY = false;
    t.needsUpdate = true;
    return t;
  }
  const blueMarble = map(globalMap),
    southeast = map(route),
    areas = map(regions);
  blueMarble.wrapS = T.RepeatWrapping;
  const sunDir = { value: new T.Vector3() };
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
        japanDem: { value: japanDem },
        blueMarble: { value: blueMarble },
        southeast: { value: southeast },
        areas: { value: areas },
        sunDir,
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
      uniforms: {
        sunDir,
        altitude: { value: 0 },
        frustum: { value: new T.Vector2() },
        orientation: { value: new T.Matrix3() },
      },
      vertexShader: `varying vec3 direction; uniform vec2 frustum; uniform mat3 orientation;
        void main(){ direction=orientation*vec3(position.xy*frustum,-1.);gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: skyShader,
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
      camera.updateMatrixWorld();
      sunDir.value.copy(flight.sun);
      const uniforms = sky.material.uniforms;
      uniforms.altitude.value = camera.position.y;
      uniforms.orientation.value.setFromMatrix4(camera.matrixWorld);
      const half = Math.tan((fov * rad) / 2);
      uniforms.frustum.value.set(half * camera.aspect, half);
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
      japanDem.dispose();
      blueMarble.dispose();
      southeast.dispose();
      areas.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

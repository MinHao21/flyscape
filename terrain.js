import { district } from "./city.js";
import * as T from "three";
import { vapour, weatherPass } from "./weather.js";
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
    imagery("kanto-s2.webp", 4096, 2688, signal),
    grid("vapour.bin", 96 ** 3, signal),
    imagery("shores-s2.webp", 2048, 4096, signal),
    imagery("central-s2.webp", 1280, 1280, signal).catch(() => null),
    grid("13101.bin", 1340664, signal).catch(() => null),
    grid("13111.bin", 773832, signal).catch(() => null),
    grid("peaks.bin", 240 * 480, signal).catch(() => null),
  ]);
  const failed = loaded.find((item) => item.status === "rejected");
  if (failed || signal.aborted) {
    for (const item of loaded) item.value?.close?.();
    throw failed?.reason ?? signal.reason;
  }
  const [bytes, japan, globalMap, route, regions, kanto, vapourBytes, shores, central, tokyo, haneda, peaks] = loaded.map(
    (item) => item.value,
  );
  cached = { bytes, japan, globalMap, route, regions, kanto, vapourBytes, shores, central, tokyo, haneda, peaks };
  return cached;
}

const elevation = `
  uniform sampler2D world;
  uniform sampler2D detail;
  uniform sampler2D japanDem;
  uniform mat3 basis;
  #ifndef PLANET
    uniform vec4 tileOrigin;
    uniform sampler2D peaksDem;
    uniform bool hasPeaks;
    uniform sampler2D hdElevation;
    uniform sampler2D hdMap;
    uniform vec2 districts;
    vec2 mercator(vec2 ll){
      float lat=radians(clamp(ll.y,-85.0511,85.0511));
      float x=(ll.x+180.)/360.*1024.-tileOrigin.x;
      return vec2(mod(x+512.,1024.)-512.,512.-162.97466*log(tan(.78539816+.5*lat))-tileOrigin.y)/3.;
    }
    float insideTile(vec2 uv){
      vec2 d=min(uv,1.-uv);
      return smoothstep(0.,.12,min(d.x,d.y));
    }
    float block(vec2 ll,vec2 center,vec2 span){
      vec2 d=span-abs(ll-center);
      return smoothstep(-.003,.0,min(d.x,d.y));
    }
  #endif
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
      if(hasPeaks) {
        float row=step(45.,ll.x);
        vec2 nw=mix(vec2(6.,48.),vec2(85.,30.),row);
        vec2 uv=(ll-nw)/vec2(4.,-4.);
        float fade=insideTile(uv);
        if(fade>0.){
          uv+=1./480.;
          float peak=texture2D(peaksDem,vec2(uv.x,.5*(row+uv.y))).r*255.-64.;
          base=mix(base,peak*peak*9./36481.,fade);
        }
      }
      float weight=japanWeight(ll);
      if(weight>0.) {
        vec2 coord=(vec2(ll.x-138.,36.-ll.y)+1./2400.)/vec2(3.,2.);
        float fine=texture2D(japanDem,coord).r;
        float km=fine>0.002 ? fine*fine*4. : min(base,-.007);
        base=mix(base,km,weight);
      }
      if(tileOrigin.y>=0. && weight<1.){
        vec2 uv=mercator(ll);
        float fade=insideTile(uv)*(1.-weight);
        if(fade>0.){
          vec3 packedHeight=texture2D(hdElevation,uv).rgb;
          float meters=dot(packedHeight,vec3(65280.,255.,.99609375))-32768.;
          base=mix(base,meters*.001,fade);
        }
      }
      if(base>0.){
        float city=districts.x*block(ll,vec2(139.762,35.682),vec2(.014,.014));
        float port=districts.y*block(ll,vec2(139.7845,35.5525),vec2(.0295,.0215));
        base=mix(base,.004,max(city,port));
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
      vec2 span = q * (20. + 119. * q * q + 336. * pow(abs(q),vec2(11.)));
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
    float warmth=1.-smoothstep(.10,.61,sunDir.y);
    float glow=pow(max(0.,dot(ray,sunDir)),3.);
    return mix(vec3(.78,.865,.94),vec3(1.04,.75,.51),warmth*(.53+.5*glow));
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
    float dusk=1.-smoothstep(.12,.64,sunDir.y);
    vec3 upper=mix(vec3(.16,.48,.78),vec3(.15,.41,.74),dusk);
    vec3 tint=mix(hazeColor(ray),upper,1.-exp(-h*(7.4+altitude*.17)));
    tint=mix(tint,vec3(.018,.116,.31),smoothstep(.21,1.,h));
    // High, thin ice cloud above the separate cumulus volume.
    vec2 p=ray.xz/max(.022,h);
    float ice=cloudField(p*vec2(2.,5.5)+noise(p*1.5)*1.7);
    float wisps=noise(p*vec2(4.,11.)+ice*2.);
    tint=mix(tint,vec3(1.,.91,.84),smoothstep(.48,.8,ice)*(.13+.34*wisps)*smoothstep(.01,.12,h));
    tint+=vec3(1.,.68,.32)*(.16*pow(glow,9.)+.31*pow(glow,110.)+.34*pow(glow,1500.)+.8*pow(glow,32000.));
    gl_FragColor=vec4(tint,1.);
  }
`;

const fragmentShader =
  elevation +
  atmosphere +
  `
  ${vapour}
  uniform sampler2D kantoMap;
  uniform sampler2D centralMap;
  uniform bool centralReady;
  uniform sampler2D shoreMap;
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
    #ifndef PLANET
      if(tileOrigin.y>=0.){
        float x=(ll.x+180.)/2.25-tileOrigin.z;
        vec2 uv=vec2(mod(x+80.,160.)-80.,(90.-ll.y)/2.25-tileOrigin.w)*.5;
        photo=mix(photo,texture2D(hdMap,uv).rgb,insideTile(uv));
      }
      vec2 area=vec2(ll.x-138.05,35.96-ll.y)/vec2(2.80,1.52);
      vec3 fine=texture2D(kantoMap,area).rgb;
      float blend=insetWeight(area);
      photo=mix(photo,fine,blend);
      // Two local 10 m patches. West Izu in the upper half, Haneda below.
      float bay=step(35.2,ll.y);
      vec2 coastalNW=mix(vec2(138.67,35.02),vec2(139.70,35.58),bay);
      vec2 coastal=(ll-coastalNW)/vec2(.22,-.18);
      vec3 port=texture2D(shoreMap,vec2(coastal.x,(coastal.y+bay)*.5)).rgb;
      float weight=insetWeight(coastal);
      photo=mix(photo,port,weight);
      if(centralReady){
        vec2 town=(ll-vec2(139.70,35.72))/vec2(.13,-.11);
        photo=mix(photo,texture2D(centralMap,town).rgb,insetWeight(town));
      }
      float closeDetail=1.-smoothstep(.008,.052,length(fwidth(km)));

    #endif
    vec3 color;
    if(h<=0.) {
      float shelf=exp(h*4.);
      color=mix(vec3(.028,.145,.285),vec3(.055,.41,.48),shelf);
      color+=vec3(.07,.14,.16)*exp(52.*h);
      #ifndef PLANET
        vec3 ray=normalize(local-cameraPosition);
        vec2 waves=km*vec2(3.,15.);
        float ripples=noise(waves)*.44+noise(waves*2.33)*.31+noise(km*2.7)*.25;
        vec3 refl=reflect(ray,normalize(vec3(.048*(ripples-.5),1.,.031*(noise(km*14.)-.5))));
        float glint=max(0.,dot(refl,sunDir));
        float grazing=1.-abs(refl.y);
        float streak=noise(km*vec2(.31,1.14));
        vec3 deep=mix(vec3(.017,.122,.216),vec3(.044,.289,.36),shelf);
        color=mix(deep,vec3(.24,.46,.58),.09+.08*streak+.09*ripples);
        color=mix(color,mix(vec3(.24,.48,.71),hazeColor(ray),pow(grazing,9.)),.16+.49*pow(grazing,4.));
        color+=vec3(1.,.75,.44)*(pow(glint,42.)*.18+pow(glint,260.)*.56+pow(glint,1650.)*1.35);
        color+=.046*(ripples-.5)+.024*(streak-.5);
      #endif
    } else {
      float stepDeg=mix(.01667,.00094,japanWeight(ll));
      #ifdef PLANET
        stepDeg=.06;
      #else
        if(tileOrigin.y>=0. && japanWeight(ll)<.01)
          stepDeg=mix(stepDeg,.00137,insideTile(mercator(ll)));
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
        color*=1.+closeDetail*(.34-.27*weight)*(noise(km*84.)-.5);
        color+=(grain-.5)*.098;
        float line=mix(5.6,2.85,smoothstep(28.,37.,abs(ll.y)));
        float snow=smoothstep(line-.48,line+.27,h+.65*grain-1.65*length(normal.xz));
        color=mix(color,vec3(.94,.96,1.),snow*.92);
        vec3 diffuse=mix(vec3(.53,.65,.84),vec3(.57,.69,.86),sunDir.y);
        vec3 rock=mix(vec3(.23,.23,.25),vec3(.50,.47,.42),grain);
        float alpine=smoothstep(1.6,3.2,h);
        color=mix(color,mix(rock,vec3(.79,.84,.91),snow),alpine);
        color*=mix(diffuse+lit*vec3(1.23,.96,.73),
                   vec3(.31,.44,.62)+lit*vec3(.81,.67,.55),alpine);
        color+=vec3(.035,.048,.069)*(1.-lit);
        // Dark water pixels along the source coastline prevent a green fringe.
        color=mix(color,vec3(.13,.26,.34),blend*(1.-smoothstep(.015,.086,max(photo.r,photo.g)))*(1.-smoothstep(.001,.012,h)));
      #endif
    }
    #ifdef PLANET
      float rim=1.-max(0.,normalize(local).z);
      color*=1.09-.43*rim;
      color=mix(color,vec3(.31,.72,.99),.67*pow(rim,3.));
    #else
      vec3 ray=normalize(local-cameraPosition);
      float dist=length(local-cameraPosition);
      // On the two local tiles the shoreline is finer than the DEM. Retain
      // quays, vessels and runways instead of clipping them to the 90 m grid.
      float low=weight*(1.-smoothstep(.002,.026,h));
      float pier=smoothstep(.054,.11,max(port.r,port.g*.72));
      vec3 pavement=pow(port,vec3(.77))*vec3(.97,.92,.84);
      vec3 sea=h<=0.?color:vec3(.094,.246,.347);
      color=mix(color,mix(sea,pavement,pier),low);
      // Near sea level the urban aerosol layer obscures distant suburbs.
      float urban=1.-smoothstep(.16,.39,length(ll-vec2(139.77,35.61)));
      color=mix(color,min(color*vec3(.77,.91,.93),vec3(.60,.63,.65)),urban);
      float cover=shade(origin+local,sunDir);
      color*=1.-.29*cover;
      vec3 air=mix(vec3(.33,.57,.84),vec3(.54,.61,.75),1.-smoothstep(.1,.5,sunDir.y));
      float heightFog=exp(-.31*max(0.,h));
      float haze=urban*(1.-smoothstep(.6,1.9,cameraPosition.y));
      color=mix(color,air,1.-exp(-dist*.014*heightFog));
      color=mix(color,hazeColor(ray),haze*(1.-exp(-.128*max(0.,dist-1.))));
      color=mix(color,hazeColor(ray),1.-exp(-pow(dist/111.,1.65)*heightFog));
      color+=vec3(1.,.62,.34)*.21*pow(max(0.,dot(sunDir,ray)),9.);
      gl_FragColor=vec4(color,min(1.,dist*.01));
    #endif
    #ifdef PLANET
      gl_FragColor=vec4(color,1.);
    #endif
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
  { bytes, japan, globalMap, route, regions, kanto, vapourBytes, shores, central, tokyo, haneda, peaks },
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
    areas = map(regions),
    kantoMap = map(kanto),
    shoreMap = map(shores);
  shoreMap.anisotropy = kantoMap.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  blueMarble.wrapS = T.RepeatWrapping;
  const peaksDem = peaks && texture(peaks,240,480);
  const centralMap = central && map(central);
  const tileOrigin = new T.Vector4(0,-1,0,0);
  const hdElevation = {value:null}, hdMap = {value:null};
  const sunDir = { value: new T.Vector3() };
  const basis = new T.Matrix3();
  const skyUniforms = {
    sunDir,
    altitude: { value: 0 },
    frustum: { value: new T.Vector2() },
    orientation: { value: new T.Matrix3() },
  };
  const weather = weatherPass(vapourBytes, skyUniforms);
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
        kantoMap: { value: kantoMap },
        shoreMap: { value: shoreMap },
        centralMap: { value: centralMap },
        peaksDem: {value:peaksDem}, hasPeaks: {value:!!peaksDem},
        centralReady: { value: !!centralMap },
        districts: { value: new T.Vector2(+!!tokyo,+!!haneda) },
        tileOrigin: { value: tileOrigin }, hdElevation, hdMap,
        ...weather.shared,
        sunDir,
      },
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.frustumCulled = false;
    return mesh;
  }
  const patch = surface(new T.PlaneGeometry(2, 2, 384, 384), {});
  const cities = [
    tokyo && district(tokyo,35.68,sunDir),
    haneda && district(haneda,35.55,sunDir),
  ].filter(Boolean);
  for(const city of cities) patch.add(city.mesh);
  const earth = surface(new T.SphereGeometry(1, 384, 192), { PLANET: 1 });
  const camera = new T.PerspectiveCamera(50, 1, 0.04, 800);
  const orbit = new T.OrthographicCamera(-1.04, 1.04, 1.04, -1.04, 0.01, 6);
  orbit.position.z = 3;
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms: skyUniforms,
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
    districts: { tokyo: !!tokyo, haneda: !!haneda },
    setDetail(tiles) {
      previous = undefined;
      hdElevation.value?.dispose();
      hdMap.value?.dispose();
      hdElevation.value = tiles ? map(tiles.elevation) : null;
      hdMap.value = tiles ? map(tiles.photo) : null;
      if (tiles) {
        tileOrigin.set(tiles.x,tiles.y,tiles.u,tiles.v);
        hdElevation.value.generateMipmaps = false;
        hdElevation.value.minFilter = T.LinearFilter;
      } else tileOrigin.y = -1;
    },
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
      for(const city of cities) city.update(flight);
      weather.draw(renderer, camera, flight, width, height, sky, patch);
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
      kantoMap.dispose();
      shoreMap.dispose();
      centralMap?.dispose();
      peaksDem?.dispose();
      hdElevation.value?.dispose();
      hdMap.value?.dispose();
      for(const city of cities) city.dispose();
      weather.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

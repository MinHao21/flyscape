import * as T from "three";

// Coordinates in km, +X east, +Y up, +Z south. The noise tile wraps in 3D.
// Use the same density function for direct sunlight on the ground and clouds.
export const vapour = `
  uniform highp sampler3D volume;
  uniform vec3 origin;
  float weather(vec3 q) {
    return texture(volume, q).r;
  }
  float body(vec3 p) {
    vec3 q=p*vec3(.028,.046,.028);
    float base=weather(q);
    float billow=weather(q.zxy*3.25 + .17*base);
    float height=(p.y-1.42)/1.23;
    float top=max(height,0.);
    float bottom=max(-height,0.);
    // Synthetic break in the cloud deck at Haneda. At the Tokyo Bay stop
    // the aircraft descends through the altitude of the cloud layer.
    float clearing=1.-smoothstep(14.,32.,length(p.xz-vec2(101.,-60.)));
    return base*.74+billow*.26-.586-.29*top*top-.78*bottom*bottom-.5*clearing;
  }
  float shade(vec3 p, vec3 light) {
    float t=max(0.,1.42-p.y)/max(.14,light.y);
    vec3 q=p+light*t;
    return smoothstep(-.035,.14,body(q))*(1.-smoothstep(1.5,2.9,p.y));
  }
`;

const vertex = `
  varying vec2 at;
  void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}
`;

const march =
  vapour +
  `
  uniform sampler2D landscape;
  uniform mat3 orientation;
  uniform vec2 frustum;
  uniform vec3 sunDir;
  uniform float altitude;
  varying vec2 at;
  void main(){
    vec3 ray=normalize(orientation*vec3((at*2.-1.)*frustum,-1.));
    // The opaque pass writes view distance in its alpha channel. Stop at
    // the first terrain hit so ridges can occlude clouds and vice versa.
    float farLimit=texture2D(landscape,at).a*100.;
    float inv=1./(abs(ray.y)<.0001?.0001:ray.y);
    vec2 slab=(vec2(.47,3.04)-altitude)*inv;
    float nearD=max(0.,min(slab.x,slab.y));
    float farD=min(min(48.,farLimit),max(slab.x,slab.y));
    vec4 cloud=vec4(0.);
    if(farD>nearD){
      float stepD=(farD-nearD)/44.;
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float start=nearD+stepD*(.04+.92*jitter);
      float dawn=1.-smoothstep(.09,.67,sunDir.y);
      float phase=max(0.,dot(ray,sunDir));
      vec3 skyLight=mix(vec3(.51,.62,.78),vec3(.48,.55,.72),dawn);
      vec3 sunLight=mix(vec3(1.03,1.02,1.),vec3(1.07,.924,.805),dawn);
      for(int i=0;i<44;i++){
        float t=start+float(i)*stepD;
        vec3 p=origin+vec3(0.,altitude,0.)+ray*t;
        p.y+=t*t/12742.;
        float d=body(p);
        if(d<-.08)continue;
        d+=(weather(p*.52)-.5)*.16;
        if(d<=0.)continue;
        float soft=min(.68,stepD);
        float opacity=(1.-exp(-d*soft*13.))*(1.-smoothstep(26.,48.,t));
        float shadow=2.8*max(0.,body(p+sunDir*.14))+4.5*max(0.,body(p+sunDir*.75))
                     +5.*max(0.,body(p+sunDir*1.65));
        float through=exp(-shadow);
        float ambient=smoothstep(.9,2.8,p.y);
        vec3 light=mix(skyLight*(.78+.52*ambient),sunLight,through*.88);
        light+=sunLight*(.09+.38*pow(phase,10.))*through*(1.-smoothstep(.02,.18,d));
        light=mix(light,mix(vec3(.71,.81,.95),vec3(.96,.76,.66),dawn*.42),1.-exp(-t*.021));
        cloud+=vec4(light,1.)*((1.-cloud.a)*opacity);
        if(cloud.a>.987) break;
      }
    }
    gl_FragColor=cloud;
  }
`;

// Compositing is in display space, like the NASA and Sentinel source textures.
const composite = `
  uniform sampler2D landscape;
  uniform sampler2D clouds;
  varying vec2 at;
  void main(){
    vec2 offset=.68/vec2(textureSize(clouds,0));
    vec4 cloud=.32*texture2D(clouds,at)+.17*(
      texture2D(clouds,at+offset)+texture2D(clouds,at-offset)+
      texture2D(clouds,at+vec2(offset.x,-offset.y))+texture2D(clouds,at+vec2(-offset.x,offset.y)));
    vec3 scene=texture2D(landscape,at).rgb*(1.-cloud.a)+cloud.rgb;
    scene=scene*1.055-.025;
    scene*=1.-.18*dot(at-.5,at-.5);
    float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    gl_FragColor=vec4(scene+(dither-.5)/170.,1.);
  }
`;

export function weatherPass(bytes, skyUniforms) {
  const noise = new T.Data3DTexture(bytes, 96, 96, 96);
  noise.format = T.RedFormat;
  noise.minFilter = noise.magFilter = T.LinearFilter;
  noise.wrapS = noise.wrapT = noise.wrapR = T.RepeatWrapping;
  noise.needsUpdate = true;
  const land = new T.WebGLRenderTarget(1, 1);
  const clouds = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const shared = {
    volume: { value: noise },
    origin: { value: new T.Vector3() },
  };
  const plane = new T.PlaneGeometry(2, 2);
  function pass(fragmentShader, uniforms) {
    const mesh = new T.Mesh(
      plane,
      new T.ShaderMaterial({
        uniforms,
        vertexShader: vertex,
        fragmentShader,
        depthWrite: false,
        depthTest: false,
      }),
    );
    mesh.frustumCulled = false;
    return mesh;
  }
  const landscape = { value: land.texture };
  const mist = pass(march, { ...skyUniforms, ...shared, landscape });
  const finish = pass(composite, {
    landscape,
    clouds: { value: clouds.texture },
  });
  return {
    shared,
    draw(renderer, camera, flight, width, height, sky, patch) {
      land.setSize(width, height);
      // Ray marching is the costliest pass. Cap its pixel budget independently.
      const scale = Math.min(0.66, 810 / width, 530 / height);
      clouds.setSize(
        Math.max(1, Math.round(width * scale)),
        Math.max(1, Math.round(height * scale)),
      );
      shared.origin.value.set(
        (flight.lon - 138.76) * 93 + 6,
        0,
        (34.87 - flight.lat) * 111 + 14,
      );
      renderer.setRenderTarget(land);
      renderer.clear();
      renderer.render(sky, camera);
      renderer.render(patch, camera);
      renderer.setRenderTarget(clouds);
      renderer.render(mist, camera);
      renderer.setRenderTarget(null);
      renderer.render(finish, camera);
    },
    dispose() {
      land.dispose();
      clouds.dispose();
      noise.dispose();
      plane.dispose();
      mist.material.dispose();
      finish.material.dispose();
    },
  };
}

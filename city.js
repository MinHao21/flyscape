import * as T from "three";

// One draw per district. Compute the small camera-relative displacement in
// double precision so that neighbouring windows don't jitter at ECEF scale.
export function district(bytes, latitude, sunDir) {
  const data = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2);
  const position = new Float32Array((data.length / 4) * 3),
    heights = new Float32Array(data.length / 4);
  const east = 111.195 * Math.cos((latitude * Math.PI) / 180);
  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    position[3 * j] = (data[i] * east) / 500000;
    position[3 * j + 1] = data[i + 2] < 3 ? -0.008 : data[i + 2] * 0.0001;
    position[3 * j + 2] = (-data[i + 1] * 111.195) / 500000;
    heights[j] = data[i + 3] * 0.1;
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(position, 3));
  geometry.setAttribute("building", new T.BufferAttribute(heights, 1));
  const surface = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { sunDir },
    vertexShader: `
 attribute float building;
 varying vec3 local;
 varying vec3 meters;
 varying float height;
 void main(){
   local=(modelMatrix*vec4(position,1.)).xyz;
   local.y-=dot(local.xz,local.xz)/12742.;
   meters=1000.*position;
   height=building;
   gl_Position=projectionMatrix*viewMatrix*vec4(local,1.);
 }`,
    fragmentShader: `
 varying vec3 local;
 varying vec3 meters;
 varying float height;
 uniform vec3 sunDir;
 void main(){
   vec3 n=normalize(cross(dFdx(meters),dFdy(meters)));
   vec3 ray=local-cameraPosition;
   float dist=length(ray);
   float day=max(0.,dot(n,sunDir));
   float seed=fract(height*.77683);
   float sun=pow(max(0.,dot(reflect(normalize(ray),n),sunDir)),26.);
   vec3 stone=mix(vec3(.29,.25,.23),vec3(.93,.91,.86),seed);
   float curtain=smoothstep(30.,90.,height)*smoothstep(.24,.6,fract(seed*9.));
   vec3 color;
   if(abs(n.y)>.65){
     float panel=step(.84,fract(meters.x*.145+seed))*step(.46,fract(meters.z*.15));
     color=mix(vec3(.26,.31,.35),vec3(.64,.64,.60),seed)*(.74+.26*panel);
   }else{
     vec2 uv=vec2(dot(meters.xz,vec2(n.z,-n.x))*.36,meters.y*.253);
     vec2 delta=fwidth(uv);
     vec2 windows=smoothstep(vec2(.05,.12),vec2(.13,.21),.5-abs(fract(uv)-.5));
     windows=mix(windows,vec2(.82,.67),smoothstep(vec2(.24),vec2(.9),delta));
     vec3 glass=mix(vec3(.11,.2,.27),vec3(.47,.62,.72),.24+.46*seed+.3*meters.y/height);
     glass+=vec3(1.,.84,.68)*sun*.68;
     float floors=fract(floor(uv.y)*.376+seed);
     glass*=.62+.43*floors;
     glass=mix(glass,vec3(.98,.78,.52),step(.963,fract(floor(uv.x)*.113+floors))*max(0.,1.-delta.x));
     color=mix(stone,glass,mix(windows.x*windows.y,.84+.16*windows.y,curtain));
     color+=.06*step(.94,fract(uv.y));
     color*=.64+.36*smoothstep(0.,.55,meters.y/height);
   }
   color*=vec3(.48,.59,.71)+vec3(.92,.74,.56)*day;
   color=mix(color,vec3(.72,.82,.90),1.-exp(-.118*max(0.,dist-.7)));
   gl_FragColor=vec4(color,min(1.,dist*.01));
 }`,
  });
  const mesh = new T.Mesh(geometry, surface);
  const shadow = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { sunDir },
      vertexShader: `
 uniform vec3 sunDir;
 varying vec3 local;
 void main(){
 local=(modelMatrix*vec4(position,1.)).xyz;
 local.xz-=sunDir.xz*max(0.,position.y)/max(.28,sunDir.y);
 local.y=.006-dot(local.xz,local.xz)/12742.;
 gl_Position=projectionMatrix*viewMatrix*vec4(local,1.);
 }`,
      fragmentShader: `
 varying vec3 local;
 void main(){gl_FragColor=vec4(.12,.17,.23,min(1.,length(local-cameraPosition)*.01));}`,
    }),
  );
  mesh.add(shadow);
  return {
    mesh,
    update({ lon, lat }) {
      const dx = (139.78 - lon) * east,
        dz = (lat - latitude) * 111.195;
      mesh.visible = Math.hypot(dx, dz) < 30;
      mesh.position.set(dx, 0.004, dz);
    },
    dispose() {
      geometry.dispose();
      surface.dispose();
      shadow.material.dispose();
    },
  };
}

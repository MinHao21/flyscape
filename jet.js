import * as T from "three";
function paint(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"));
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function kite(c, x, y, w) {
  c.save();
  c.translate(x, y);
  c.scale(w / 100, w / 100);
  for (const d of [1, -1]) {
    c.fillStyle = d === 1 ? "#133e84" : "#ed1037";
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(18, -9, 49, -17, 68, -36);
    c.quadraticCurveTo(91, -26, 99, -12);
    c.lineTo(38, 1);
    c.quadraticCurveTo(47, -7, 61, -21);
    c.closePath();
    c.fill();
    c.scale(1, -1);
  }
  c.restore();
}
function fuselage() {
  return paint(4096, 1024, (c) => {
    const gradient = c.createLinearGradient(0, 0, 0, 1024);
    for (let [s, v] of [
      [0, "#6684a8"],
      [0.23, "#ebf1f6"],
      [0.38, "#ffffff"],
      [0.62, "#ffffff"],
      [0.77, "#ebf1f6"],
      [1, "#6684a8"],
    ])
      gradient.addColorStop(s, v);
    c.fillStyle = gradient;
    c.fillRect(0, 0, 4096, 1024);
    for (let i = 0; i < 2; i++) {
      c.save();
      if (i) c.scale(1, -1);
      c.translate(0, i ? -1024 : 0);
      c.strokeStyle = "#273e5420";
      c.lineWidth = 1;
      for (let j = 200; j < 4096; j += 105) c.strokeRect(j, 0, 104, 512);
      for (let j = 0; j < 512; j += 64) c.strokeRect(0, j, 4096, 63);
      c.fillStyle = "#122f66";
      c.beginPath();
      c.moveTo(0, 100);
      c.bezierCurveTo(1000, 100, 1000, 96, 2500, 96);
      c.lineTo(4096, 60);
      c.lineTo(4096, 0);
      c.lineTo(0, 0);
      c.fill();
      c.strokeStyle = "#65768b";
      c.lineWidth = 3;
      const doors = [603, 1440, 2615, 3630];
      for (let j = 470; j < 3670; j += 42) {
        if (doors.some((x) => Math.abs(x - j) < 60)) continue;
        const cabin = c.createLinearGradient(0,256,0,288);
        cabin.addColorStop(0,"#10202f");
        cabin.addColorStop(.6,"#314761");
        cabin.addColorStop(.68,"#172331");
        cabin.addColorStop(1,"#060911");
        c.fillStyle = cabin;
        c.beginPath();
        c.roundRect(j, 256, 19, 32, 9);
        c.stroke();
        c.fill();
      }
      for (let x of doors) {
        c.beginPath();
        c.roundRect(x - 34, 186, 68, 176, 13);
        c.stroke();
        c.fillRect(x - 8, 260, 16, 19);
        c.fillRect(x - 14, 319, 28, 4);
      }
      c.fillStyle = "#142539";
      c.beginPath();
      c.moveTo(113, 295);
      c.lineTo(183, 378);
      c.lineTo(327, 341);
      c.lineTo(410, 285);
      c.lineTo(390, 252);
      c.lineTo(193, 252);
      c.fill();
      c.strokeStyle = "#eef3f6";
      c.lineWidth = 6;
      for (let x of [197, 259, 333]) {
        c.beginPath();
        c.moveTo(x, 240);
        c.lineTo(x - 29, 380);
        c.stroke();
      }
      c.save();
      c.translate(i ? 1570 : 690, 350);
      c.scale(i ? -1 : 1, -1);
      c.fillStyle = "#102f6e";
      c.font = "italic bold 136px Arial";
      c.fillText("malaysia", 0, 0);
      c.font = "italic 58px Arial";
      c.fillText("a i r l i n e s", 229, 48);
      kite(c, 610, -39, 151);
      c.restore();
      c.save();
      c.translate(3430, 333);
      c.scale(i ? -1 : 1, -1);
      c.fillStyle = "#162d4b";
      c.font = "bold 34px Arial";
      c.fillText("9M-MAB", -64, 0);
      c.restore();
      c.restore();
    }
  });
}
// Analytic sky and ground reflections in aircraft coordinates. Keep these
// separate from the direct sun and the self-shadowing in Three's PBR shader.
function finish(material, light) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.skySun = { value: light };
    shader.fragmentShader = "uniform vec3 skySun;\n" + shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      vec3 N=transformNormalByInverseViewMatrix(normal, viewMatrix);
      vec3 V=normalize((vec4(vViewPosition,0.)*viewMatrix).xyz);
      vec3 R=reflect(-V,N);
      vec3 L=normalize(skySun);
      float dusk=1.-smoothstep(.10,.67,L.y);
      float glint=max(0.,dot(R,L));
      vec3 warm=vec3(1.,.61,.29);
      vec3 horizon=mix(vec3(.82,.94,1.),warm,dusk*.78);
      vec3 sky=mix(horizon,vec3(.09,.26,.62),smoothstep(.02,.92,R.y));
      vec3 ocean=mix(vec3(.036,.078,.14),vec3(.30,.42,.57),pow(1.-abs(R.y),4.));
      vec3 env=mix(ocean,sky,smoothstep(-.07,.10,R.y));
      env+=horizon*1.16*exp(-abs(R.y)*13.);
      env+=warm*pow(glint,14.)*dusk*2.6;
      float grazing=pow(1.-clamp(dot(N,V),0.,1.),4.);
      vec3 weight=mix(material.specularColor,vec3(.76),grazing*(1.-material.roughness));
      outgoingLight+=env*weight;
      outgoingLight*=mix(vec3(.78,.85,.94),vec3(1.15,1.04,.94),smoothstep(-.34,.85,N.y));
      outgoingLight+=dusk*warm*.12*pow(max(0.,N.y),5.);
      // Wide reflected sunlight on the glossy fuselage paint.
      outgoingLight+=warm*pow(glint,52.)*.085;
      #include <opaque_fragment>
      `,
    );
  };
  return material;
}

// Aircraft coordinates in metres. Positive X points forward.
export function makeJet(light = new T.Vector3(-60, 80, -30)) {
  const jet = new T.Group();
  function mesh(geo, mat, x = 0, y = 0, z = 0) {
    const metal = mat === silver || mat === "#536079";
    const surface = mat?.isMaterial ? mat : new T.MeshStandardMaterial({
      color: mat, side: T.DoubleSide,
      roughness: metal ? 0.26 : 0.34,
      metalness: metal ? 0.82 : 0.08,
    });
    const obj = new T.Mesh(geo, finish(surface, light));
    obj.position.set(x, y, z);
    jet.add(obj);
    return obj;
  }
  function skin(points, uv, rows, cols, material) {
    const g = new T.BufferGeometry(),
      ids = [];
    for (let i = 0; i < rows - 1; i++)
      for (let j = 0; j < cols - 1; j++) {
        const k = i * cols + j;
        ids.push(k, k + 1, k + cols, k + 1, k + 1 + cols, k + cols);
      }
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ids);
    g.computeVertexNormals();
    return mesh(g, material);
  }
  function tube(profile, material, y = 0, z = 0, body = false) {
    const pos = [],
      uv = [];
    for (const [x, r, offset = 0] of profile)
      for (let i = 0; i <= 96; i++) {
        const a = (i * Math.PI) / 48;
        pos.push(x, y + offset - r * Math.cos(a), z + r * Math.sin(a));
        uv.push(body ? (33.5 - x) / 67 : 0, i / 96);
      }
    return skin(pos, uv, profile.length, 97, material);
  }
  const white = "#e6ecf2",
    silver = "#9aaabe",
    navy = "#102963",
    dark = "#142132";
  tube(
    [
      [33.5, 0.01, -0.89],
      [33.4, 0.45, -0.89],
      [33.1, 0.87, -0.85],
      [32.6, 1.23, -0.77],
      [32, 1.56, -0.68],
      [31, 1.99, -0.55],
      [30, 2.37, -0.33],
      [29, 2.67, -0.16],
      [28, 2.87, -0.05],
      [26, 2.99],
      [24, 3],
      [-15, 3],
      [-18, 2.94, 0.04],
      [-20, 2.85, 0.1],
      [-22, 2.67, 0.24],
      [-24, 2.41, 0.5],
      [-26, 2.1, 0.79],
      [-29, 1.5, 1.25],
      [-32, 0.71, 1.82],
      [-33.5, 0.29, 1.99],
    ],
    new T.MeshStandardMaterial({
      map: fuselage(),
      side: T.DoubleSide,
      metalness: .12,
      roughness: .26,
    }),
    0,
    0,
    true,
  );
  function pod(x, y, z, a, b, c, color) {
    const o = mesh(new T.SphereGeometry(1, 32, 18), color, x, y, z);
    o.scale.set(a, b, c);
    return o;
  }
  pod(-2, -1.27, 0, 11, 2.03, 3.8, white);
  const foil = paint(3072, 1536, (c) => {
    c.scale(3, 3);
    const aluminium = c.createLinearGradient(0, 0, 1024, 0);
    aluminium.addColorStop(0, "#a0afc1");
    aluminium.addColorStop(0.35, "#d2dae4");
    aluminium.addColorStop(1, "#e5ecf1");
    c.fillStyle = aluminium;
    c.fillRect(0, 0, 1024, 512);
    c.fillStyle = "#e4eaf1";
    c.fillRect(0, 0, 1024, 122);
    c.fillRect(0, 409, 1024, 103);
    c.fillStyle = "#8c9aad";
    c.fillRect(0, 233, 1024, 46);
    // Panel joins, fastener rows and access hatches are visible at window scale.
    for (let x = 112; x < 965; x += 44) {
      c.fillStyle = "#384d652e";
      c.fillRect(x, 285, 0.8, 110);
      c.fillStyle = "#36435255";
      for (let y = 293; y < 392; y += 5) c.fillRect(x+2, y, 0.9, 1);
      c.strokeStyle = "#34445365";
      c.beginPath();
      c.roundRect(x + 14, 334, 15, 10, 4);
      c.stroke();
    }
    // Subtle differences in brushed metal and flush fasteners at the root.
    for (let x=54; x<1024; x+=20) {
      c.fillStyle = "rgba(43,65,81," + (.016+.014*Math.sin(x*73)) + ")";
      c.fillRect(x, 279, 20, 154);
      c.fillStyle = "#56677777";
      for (let y=283; y<421; y+=2.5) c.fillRect(x,y,.39,.33);
    }
    for (let j=0;j<63;j++) {
      c.fillStyle = "#3f4c521f";
      c.fillRect(85+j*14,405,.3,23);
    }
    for (const y of [281,359,400,428,451]) {
      const gap = c.createLinearGradient(0,y-3,0,y+3);
      gap.addColorStop(0,"#17253600");
      gap.addColorStop(.44,"#25334440");
      gap.addColorStop(.5,"#1e263caa");
      gap.addColorStop(.63,"#ffffff99");
      gap.addColorStop(1,"#ffffff00");
      c.fillStyle=gap;
      c.fillRect(0,y-3,1024,6);
    }
    c.strokeStyle = "#475365aa";
    c.lineWidth = .36;
    for (let i = 0; i < 1024; i += 64) {
      c.strokeRect(i, 0, 64, 110);
      c.strokeRect(i, 156, 64, 201);
    }
    for (let j of [65, 88, 110, 156, 233, 280, 357, 402, 429, 447])
      c.strokeRect(0, j, 1024, .3);
    c.font="bold 3px sans-serif";
    c.fillStyle="#233148ae";
    for(let x=118;x<880;x+=76) c.fillText("NO STEP",x,411);
    c.strokeStyle="#4f5a6977";
    for(let x=90;x<770;x+=56){
      c.beginPath(); c.roundRect(x,369,18,9,2); c.stroke();
      c.beginPath(); c.arc(x+9,373.5,1.8,0,Math.PI*2);c.stroke();
    }
    const edge=c.createLinearGradient(0,252,0,299);
    for (const [t,color] of [[0,"#aab3c0"],[.49,"#738497"],[.76,"#d4dde2"],[1,"#b3bcc9"]]) edge.addColorStop(t,color);
    c.fillStyle=edge;
    c.fillRect(0,252,1024,45);
    c.fillStyle="#3c4958";
    c.fillRect(0,297,1024,.65);
    for (let x=65;x<1024;x+=75) c.fillRect(x,253,.6,44);
  });
  function wing(rows, sign, mat, vertical = false) {
    const pos = [],
      uv = [];
    rows.forEach(([s, a, b, h, t]) => {
      for (let i = 0; i <= 32; i++) {
        const angle = (i * Math.PI) / 16,
          x = (a + b) / 2 - ((a - b) * Math.cos(angle)) / 2,
          y = h + t * Math.sin(angle) * (1 + 0.35 * Math.cos(angle));
        pos.push(x, vertical ? s : y, vertical ? sign * y : s * sign);
        uv.push(s / 32.5, i / 32);
      }
    });
    return skin(pos, uv, rows.length, 33, mat);
  }
  const fin = paint(1024, 1024, (c) => {
    c.fillStyle = "#f5f6fa";
    c.fillRect(0, 0, 1024, 1024);
    c.save();
    c.translate(0, 1024);
    c.scale(1, -1);
    c.fillStyle = "#142f68";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(1000, 0);
    c.quadraticCurveTo(50, 100, 0, 700);
    c.fill();
    c.translate(500, 561);
    c.rotate(-0.22);
    kite(c, -368, 0, 780);
    c.restore();
  });
  for (const d of [-1, 1]) {
    wing(
      [
        [1.4, 8, -11, -1.05, 0.87],
        [4.5, 6, -10.25, -0.89, 0.71],
        [11, 0.8, -9.7, -0.16, 0.49],
        [20, -5.7, -12, 1.17, 0.29],
        [28, -11.45, -15, 2.74, 0.14],
        [30.5, -13.3, -16.1, 3.5, 0.11],
        [31.7, -14.7, -16.9, 4.2, 0.075],
        [32.25, -15.8, -17.4, 5.05, 0.055],
      ],
      d,
      new T.MeshStandardMaterial({ map: foil, side: T.DoubleSide, roughness: .34, metalness: .26 }),
    );
    wing(
      [
        [32.25, -15.8, -17.4, 5.05, 0.055],
        [32.65, -17.35, -18.3, 6.78, 0.04],
        [32.68, -18.18, -18.35, 6.87, 0.01],
      ],
      d,
      navy,
    );
    wing(
      [
        [0.35, -21, -31, 1, 0.49],
        [9.8, -29, -32.9, 2.44, 0.17],
        [10.7, -30.1, -32.9, 2.59, 0.04],
      ],
      d,
      white,
    );
    let coords = [
      [1.6, -15.6, -31, 0, 0.45],
      [3.6, -21, -31.4, 0, 0.52],
      [12.8, -29.4, -32.85, 0, 0.13],
      [13, -29.8, -32.85, 0, 0.04],
    ];
    const v = [],
      u = [];
    for (const [y, x, b, , w] of coords)
      for (let j = 0; j <= 10; j++) {
        const k = j / 10;
        v.push(x + (b - x) * k, y, w * d * Math.sin(Math.PI * k) ** 0.54);
        u.push(k, (y - 1.6) / 11.4);
      }
    skin(
      v,
      u,
      4,
      11,
      new T.MeshStandardMaterial({ map: fin, side: T.DoubleSide, roughness: .34 }),
    );
    const z = d * 10.3;
    // Split intake lip, acoustic liner, fan disc and hot exhaust bands.
    for (const [x,r,material] of [[6.68,2.046,silver],[5.01,2.085,"#8c98a3"],[2.99,2.04,"#8c98a3"],[1.45,1.799,silver]]) {
      tube([[x+.025,r],[x-.023,r]],material,-2.9,z);
    }
    for (const [x,r] of [[.98,1.335],[.64,1.31],[-.37,1.212],[-.89,1.157]]) {
      tube([[x+.055,r],[x-.055,r-.01]],silver,-2.9,z);
    }
    const fan = paint(256,256,c=>{
      c.translate(128,128);
      c.fillStyle="#030912"; c.fillRect(-128,-128,256,256);
      for(let i=0;i<24;i++) {
        c.rotate(Math.PI/12);
        const gloss=c.createLinearGradient(24,0,128,22);
        gloss.addColorStop(0,"#242733");gloss.addColorStop(.62,"#515964");gloss.addColorStop(1,"#242c37");
        c.fillStyle=gloss;
        c.beginPath();c.moveTo(18,-2);c.quadraticCurveTo(76,-8,124,36);
        c.lineTo(122,51);c.quadraticCurveTo(70,2,18,4);c.fill();
      }
    });
    mesh(new T.CircleGeometry(1.65,64),new T.MeshStandardMaterial({
      map:fan,side:T.DoubleSide,metalness:.05,roughness:.64,
    }),6.16,-2.9,z).rotation.y=Math.PI/2;
    pod(-17.55,6.1,d*32.53,.16,.085,.09,d<0?"#c90018":"#008555");
    pod(.65, -1.12, z, 4.6, 1.02, .39, white);
    pod(-.67, -.78, z, 3.34, .65, .42, white);
    tube(
      [
        [7.35, 1.8],
        [7.15, 1.97],
        [6.7, 2.04],
        [5, 2.08],
        [3, 2.03],
        [1.4, 1.78],
      ],
      white,
      -2.9,
      z,
    );
    tube(
      [
        [7.28, 1.61],
        [7.41, 1.76],
        [7.34, 1.86],
        [7.12, 1.98],
      ],
      silver,
      -2.9,
      z,
    );
    tube(
      [
        [7.29, 1.62],
        [6, 1.68],
        [5.96, 0.01],
      ],
      dark,
      -2.9,
      z,
    );
    tube(
      [
        [2, 1.39],
        [-0.95, 1.14],
        [-1.2, 0.93],
        [-1.19, 0],
      ],
      "#536079",
      -2.9,
      z,
    );
    tube(
      [
        [1.38, 1.79],
        [1.11, 1.61],
        [1.1, 1.38],
      ],
      dark,
      -2.9,
      z,
    );
    pod(-0.87, -2.9, z, 1.5, 0.52, 0.52, dark);
    pod(6, -2.9, z, 0.91, 0.39, 0.39, "#242939");
    for (const [x, s, h, l] of [
      [-9, 6, -1, 4],
      [-9.4, 10, -0.65, 3.6],
      [-10.9, 16, 0.35, 3],
      [-12.5, 22, 1.37, 2],
      [-14, 26, 2.14, 1.7],
    ])
      pod(x, h-.13, d * s, l*.78, 0.24, 0.25, white);
  }
  pod(-4, 3, 0, 1.34, 0.29, 0.52, white);
  pod(-33.42, 1.98, 0, 0.12, 0.24, 0.24, dark);
  return jet;
}

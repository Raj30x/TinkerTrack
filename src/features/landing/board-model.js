import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const W = 3.85;
const H = 4.95;
const corners = [[-1.59,-2.12],[1.59,-2.12],[-1.59,2.12],[1.59,2.12]];

function roundedRectangle(width, height, radius) {
  const x = -width/2;
  const y = -height/2;
  const shape = new T.Shape();
  shape.moveTo(x+radius,y);
  shape.lineTo(x+width-radius,y);
  shape.quadraticCurveTo(x+width,y,x+width,y+radius);
  shape.lineTo(x+width,y+height-radius);
  shape.quadraticCurveTo(x+width,y+height,x+width-radius,y+height);
  shape.lineTo(x+radius,y+height);
  shape.quadraticCurveTo(x,y+height,x,y+height-radius);
  shape.lineTo(x,y+radius);
  shape.quadraticCurveTo(x,y,x+radius,y);
  return shape;
}

function boardSurface(reverse) {
  const width = 768;
  const height = 988;
  const paint = document.createElement('canvas');
  paint.width = width;
  paint.height = height;
  const ctx = paint.getContext('2d');
  const gx = x => width*(.5+x/W);
  const gy = y => height*(.5-y/H);
  const mask = ctx.createLinearGradient(0,0,width,height);
  mask.addColorStop(0,reverse ? '#28385e' : '#324b82');
  mask.addColorStop(1,reverse ? '#222b50' : '#252f63');
  ctx.fillStyle = mask;
  ctx.fillRect(0,0,width,height);

  const trace = (vertices,color,size) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    vertices.forEach(([x,y],i) => i ? ctx.lineTo(gx(x),gy(y)) : ctx.moveTo(gx(x),gy(y)));
    ctx.stroke();
  };
  const via = (x,y) => {
    ctx.beginPath();
    ctx.arc(gx(x),gy(y),4.3,0,Math.PI*2);
    ctx.fillStyle = '#b78759';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx(x),gy(y),1.9,0,Math.PI*2);
    ctx.fillStyle = '#20273f';
    ctx.fill();
  };
  for (const side of [-1,1]) {
    for (let pin = 0; pin < 15; pin++) {
      const row = 1.47-pin*.235;
      const viaY = row + (pin % 2 ? -.09 : .09);
      const tip = side*(.43 + (pin%4)*.13);
      trace([[side*1.61,row],[side*1.29,row],[side*1.09,viaY],[tip,viaY]],pin%3 ? '#b087646b' : '#deb78594',2.6);
      via(tip,viaY);
      ctx.fillStyle = '#d8e4f1';
      ctx.font = '12px monospace';
      ctx.textAlign = side < 0 ? 'left' : 'right';
      ctx.fillText(['GND','3V3','D0','D1','D2','D3','D4','SDA','SCL','RX','TX','A0','A1','5V','EN'][pin],gx(side*1.28),gy(row+.035));
    }
  }
  for (let line = 0; line < 8; line++) {
    const x = -.42+line*.12;
    const end = x+(line<4 ? -.44 : .44);
    trace([[x,1.98],[x,1.63],[end,1.27],[end,.82-line*.06]],'#a7b3e08a',2.4);
    via(end,.82-line*.06);
  }
  ctx.strokeStyle = '#b1c6e1b5';
  ctx.lineWidth = 2;
  ctx.strokeRect(43,46,width-86,height-92);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#edf4ff';
  ctx.font = 'bold 31px sans-serif';
  ctx.fillText(reverse ? 'TEAM R2DUO' : 'TINKERTRACK',gx(0),gy(-1.91));
  ctx.font = '15px monospace';
  ctx.fillText(reverse ? 'ELECTRONICS & COMPUTER ENGINEERING' : 'ECE LAB / DEVELOPMENT BOARD',gx(0),gy(-2.09));
  ctx.font = '12px monospace';
  ctx.textAlign = 'left';
  for (const [label,x,y] of [['USB',.58,2.26],['RESET',.77,1.5],['U1',-.68,.8],['Y1',-.77,-.87],['PWR',.76,-1.42]]) {
    ctx.fillText(label,gx(x),gy(y));
  }
  if (reverse) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 45px monospace';
    ctx.fillText('TT',gx(0),gy(.25));
    ctx.font = '16px monospace';
    ctx.fillText('MCOE / PUNE',gx(0),gy(.01));
  }
  const texture = new T.CanvasTexture(paint);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createBoard() {
  const result = new T.Group();
  const sets = new Map();
  const material = (color,metalness=0,roughness=.56) => new T.MeshStandardMaterial({color,metalness,roughness});
  const gold = material('#dac289',.68,.31);
  const solder = material('#b8c6d7',.62,.32);
  const casing = material('#222531',.1,.62);
  const ceramic = material('#baa483',.06,.46);
  const steel = material('#c3ccda',.76,.28);
  const chip = material('#242637',.13,.52);
  const recess = material('#090e1b');
  const plastic = material('#97a5bc',.26,.42);
  const led = new T.MeshStandardMaterial({color:'#93acff',emissive:'#627cff',emissiveIntensity:.65});

  function add(geometry, finish) {
    const batch = sets.get(finish) ?? [];
    batch.push(geometry);
    sets.set(finish,batch);
  }
  function box(w,h,d,x,y,z,finish) {
    add(new T.BoxGeometry(w,h,d).translate(x,y,z),finish);
  }
  function annulus(inner,outer,x,y,z,finish,reverse=false) {
    const ring = new T.RingGeometry(inner,outer,28);
    if (reverse) ring.rotateY(Math.PI);
    add(ring.translate(x,y,z),finish);
  }

  const boardShape = roundedRectangle(W,H,.19);
  for (const [x,y] of corners) {
    const hole = new T.Path();
    hole.absarc(x,y,.10,0,Math.PI*2,true);
    boardShape.holes.push(hole);
  }
  const core = new T.ExtrudeGeometry(boardShape,{depth:.13,curveSegments:14,bevelEnabled:false});
  core.translate(0,0,-.065);
  add(core,material('#4a4b70',.1,.6));
  for (const reverse of [false,true]) {
    const face = new T.ShapeGeometry(boardShape,16);
    const uv = face.getAttribute('uv');
    const positions = face.getAttribute('position');
    for (let i=0; i<uv.count; i++) {
      const x = positions.getX(i)/W+.5;
      uv.setXY(i,reverse ? 1-x : x,positions.getY(i)/H+.5);
    }
    if (reverse) face.rotateY(Math.PI);
    face.translate(0,0,reverse ? -.067 : .067);
    add(face,new T.MeshStandardMaterial({map:boardSurface(reverse),roughness:.63}));
    for (const [x,y] of corners) annulus(.10,.165,x,y,reverse ? -.069 : .069,gold,reverse);
  }

  // USB-C shell with recessed connector tongue and contacts.
  box(1.06,.69,.10,0,2.25,.135,steel);
  box(1.06,.69,.095,0,2.25,.405,steel);
  for (const side of [-1,1]) box(.095,.69,.22,side*.484,2.25,.265,steel);
  box(.89,.035,.22,0,1.93,.265,recess);
  box(.63,.52,.075,0,2.25,.269,plastic);
  for (let i=0; i<10; i++) box(.03,.34,.011,-.255+i*.056,2.28,.311,gold);
  for (const x of [-.60,.60]) box(.19,.17,.045,x,2.09,.095,solder);

  // Repeated pin headers and plated pads.
  for (const side of [-1,1]) {
    const x = side*1.59;
    box(.31,3.62,.20,x,-.14,.176,casing);
    for (let i=0; i<15; i++) {
      const y = 1.47-i*.235;
      box(.230,.064,.023,x-side*.13,y,.085,solder);
      box(.112,.112,.020,x,y,.283,recess);
      box(.051,.051,.35,x,y,.34,gold);
      annulus(.031,.085,x,y,-.07,gold,true);
      box(.051,.051,.13,x,y,-.125,gold);
    }
  }

  // Main processor and gull-wing leads.
  box(1.39,1.21,.08,0,-.12,.137,plastic);
  const cap = new T.ExtrudeGeometry(roundedRectangle(1.30,1.13,.065),{
    depth:.145,curveSegments:6,bevelEnabled:true,bevelSize:.024,bevelThickness:.024,bevelSegments:2,
  });
  add(cap.translate(0,-.12,.171),chip);
  for (let i=0; i<13; i++) {
    const offset = -.52+i*.086;
    for (const side of [-1,1]) {
      box(.20,.032,.045,side*.712,offset-.12,.12,solder);
      box(.033,.19,.043,offset,side*.615-.12,.12,solder);
      box(.076,.033,.027,side*.805,offset-.12,.083,gold);
      box(.034,.076,.027,offset,side*.706-.12,.083,gold);
    }
  }
  annulus(.008,.042,-.51,.28,.341,plastic);
  const label = document.createElement('canvas');
  label.width = 512;
  label.height = 256;
  const labelContext = label.getContext('2d');
  labelContext.fillStyle = '#c4cbe1';
  labelContext.textAlign = 'center';
  labelContext.font = 'bold 68px monospace';
  labelContext.fillText('R2DUO',256,103);
  labelContext.font = '27px monospace';
  labelContext.fillText('TINKERTRACK',256,155);
  labelContext.fillText('LAB SERIES',256,195);
  const marking = new T.CanvasTexture(label);
  marking.colorSpace = T.SRGBColorSpace;
  add(new T.PlaneGeometry(1.05,.53).translate(0,-.12,.342),new T.MeshBasicMaterial({ map:marking, transparent:true, depthWrite:false }));

  // Regulator, crystal, reset switch, capacitors and status indicators.
  for (const [x,y] of [[-.91,1.27],[.67,1.25],[-1.05,-.94],[.80,-1.47]]) {
    box(.35,.245,.11,x,y,.135,chip);
    for (const side of [-1,1]) {
      for (let pin=0; pin<3; pin++) box(.075,.105,.043,x+(pin-1)*.115,y+side*.145,.09,solder);
    }
  }
  box(.44,.29,.14,-.56,-1.22,.15,steel);
  box(.35,.21,.013,-.56,-1.22,.227,plastic);
  box(.36,.36,.14,.92,1.70,.15,steel);
  box(.22,.22,.15,.92,1.70,.255,casing);
  for (let row=0; row<14; row++) {
    const x = (row%2 ? -1 : 1)*(.88+(row%3)*.09);
    const y = 1.04-Math.floor(row/2)*.355;
    box(.165,.08,.068,x,y,.106,ceramic);
    for (const side of [-1,1]) box(.048,.09,.068,x+side*.079,y,.106,solder);
  }
  for (const x of [.48,.72,1.03]) box(.102,.087,.07,x,-1.73,.115,led);
  box(.47,.28,.13,.54,-.99,.14,chip);
  box(.78,.39,.1,0,1.37,.128,chip);
  for (let pin=0; pin<8; pin++) {
    for (const side of [-1,1]) box(.044,.14,.031,-.33+pin*.093,1.37+side*.19,.134,solder);
  }

  for (const [finish, geometries] of sets) {
    const compatible = geometries.map(geometry => {
      if (!geometry.index) return geometry;
      const expanded = geometry.toNonIndexed();
      geometry.dispose();
      return expanded;
    });
    result.add(new T.Mesh(mergeGeometries(compatible),finish));
    for (const geometry of compatible) geometry.dispose();
  }
  return result;
}

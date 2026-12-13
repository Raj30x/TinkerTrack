import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createBoard } from './board-model.js';

export function mountViewer(root) {
  const stage = root.querySelector('#stage');
  const canvas = root.querySelector('#model');
  const poster = root.querySelector('.poster');
  const controls = root.querySelector('#viewer-controls');
  const mode = root.querySelector('#viewer-mode');
  const play = root.querySelector('#play');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true, powerPreference:'low-power'});
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  renderer.setClearColor(0x151b30,0);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.10;
  const scene = new T.Scene();
  const ambientRoom = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(ambientRoom,.045);
  scene.environment = environment.texture;
  scene.environmentIntensity = .80;
  pmrem.dispose();
  ambientRoom.dispose();
  const camera = new T.PerspectiveCamera(34,1,.1,60);
  const model = createBoard();
  model.rotation.order = 'YXZ';
  model.rotation.set(.34,-.53,-.32);
  scene.add(model);

  const key = new T.DirectionalLight('#eef2ff',3.15);
  key.position.set(-4,5,6);
  const fill = new T.DirectionalLight('#91a6ff',1.3);
  fill.position.set(5,-1,3);
  const rim = new T.DirectionalLight('#ffe4bf',1.75);
  rim.position.set(2,4,-5);
  scene.add(key,fill,rim);

  let playing = !reducedMotion.matches;
  let inView = false;
  let contextLost = false;
  let frame = 0;
  let lastTime = 0;
  let drag;

  function render() {
    if (!contextLost) renderer.render(scene,camera);
  }
  function updatePlayback() {
    play.textContent = playing ? 'Pause rotation' : 'Play rotation';
    lastTime = 0;
    schedule();
  }
  function schedule() {
    if (!frame && playing && inView && !document.hidden && !contextLost) {
      frame = requestAnimationFrame(tick);
    }
  }
  function tick(time) {
    frame = 0;
    if (!playing || !inView || document.hidden || contextLost) return;
    model.rotation.y += Math.min(40,time-(lastTime || time))*.00029;
    lastTime = time;
    render();
    schedule();
  }
  function resize() {
    const {clientWidth:width,clientHeight:height} = stage;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
    renderer.setSize(width,height,false);
    camera.aspect = width/height;
    camera.position.z = 11.6 * Math.max(1,1/camera.aspect);
    camera.updateProjectionMatrix();
    render();
  }
  function turn(amount) {
    playing = false;
    model.rotation.y += amount;
    updatePlayback();
    render();
  }
  function showCanvas(ready) {
    canvas.hidden = !ready;
    poster.hidden = ready;
    controls.hidden = !ready;
    mode.textContent = ready ? 'Interactive 3D' : 'Board preview';
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    showCanvas(false);
  }, options);
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    showCanvas(true);
    resize();
    updatePlayback();
  }, options);
  canvas.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { x:event.clientX,y:event.clientY };
    canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
    playing = false;
    updatePlayback();
  }, options);
  canvas.addEventListener('pointermove', event => {
    if (!drag || !event.isPrimary) return;
    model.rotation.y += (event.clientX-drag.x)*.013;
    model.rotation.x = T.MathUtils.clamp(model.rotation.x+(event.clientY-drag.y)*.012,-1.12,1.12);
    drag = { x:event.clientX,y:event.clientY };
    render();
  }, options);
  canvas.addEventListener('lostpointercapture', () => { drag = undefined; }, options);
  root.querySelector('#left').addEventListener('click', () => turn(-.42), options);
  root.querySelector('#right').addEventListener('click', () => turn(.42), options);
  play.addEventListener('click', () => { playing = !playing; updatePlayback(); }, options);
  reducedMotion.addEventListener('change', ({ matches }) => {
    if (matches) { playing = false; updatePlayback(); }
  }, options);
  document.addEventListener('visibilitychange', () => { lastTime = 0; schedule(); }, options);
  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(stage);
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    lastTime = 0;
    schedule();
  });
  visibilityObserver.observe(stage);
  showCanvas(true);
  resize();
  updatePlayback();
  return () => {
    listeners.abort();
    sizeObserver.disconnect();
    visibilityObserver.disconnect();
    cancelAnimationFrame(frame);
    model.traverse(mesh => {
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
    });
    environment.dispose();
    renderer.dispose();
  };
}

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export type TruckFinishId = "terra" | "cobalt" | "obsidian" | "ivory";
export type TruckViewId = "hero" | "side" | "front" | "rear" | "top";

export interface TruckStudioController {
  setFinish: (id: TruckFinishId) => void;
  setDriving: (enabled: boolean) => void;
  setDoorsOpen: (open: boolean) => void;
  setLightsOn: (on: boolean) => void;
  focusView: (view: TruckViewId) => void;
  dispose: () => void;
}

const FINISH_COLORS: Record<
  TruckFinishId,
  { cab: number; container: number; stripe: number; metalness: number; roughness: number }
> = {
  terra: { cab: 0xe27657, container: 0x1f2e5c, stripe: 0xf6ede1, metalness: 0.35, roughness: 0.28 },
  cobalt: { cab: 0x2f63ff, container: 0xe27657, stripe: 0xffffff, metalness: 0.42, roughness: 0.24 },
  obsidian: { cab: 0x181c24, container: 0x2f63ff, stripe: 0xe27657, metalness: 0.55, roughness: 0.22 },
  ivory: { cab: 0xf2ebdd, container: 0x1a2640, stripe: 0xe27657, metalness: 0.18, roughness: 0.32 },
};

const CAMERA_VIEWS: Record<TruckViewId, { pos: [number, number, number]; target: [number, number, number] }> = {
  hero: { pos: [7.6, 3.0, 7.2], target: [0.3, 1.35, 0] },
  side: { pos: [0.3, 2.1, 10.6], target: [0.3, 1.35, 0] },
  front: { pos: [8.8, 2.2, 2.4], target: [1.6, 1.4, 0] },
  rear: { pos: [-9.2, 2.5, 3.6], target: [-2.8, 1.5, 0] },
  top: { pos: [2.2, 10.2, 5.2], target: [0.2, 1.0, 0] },
};

const _vCamTarget = new THREE.Vector3();
const _vLookTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createCorrugatedNormalMap(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(w, h);
  const d = img.data;

  for (let x = 0; x < w; x++) {
    const phase = (x / 16) * Math.PI * 2;
    const slope = Math.cos(phase) * 0.62;
    const nx = Math.round((slope * 0.5 + 0.5) * 255);
    for (let y = 0; y < h; y++) {
      const p = (y * w + x) * 4;
      d[p] = nx;
      d[p + 1] = 128;
      d[p + 2] = 240;
      d[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

function createContainerSideTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 384;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
  ctx.font = '900 104px "Archivo X", "Archivo", Impact, sans-serif';
  ctx.textBaseline = "middle";
  ctx.fillText("TRUK TRANSPORT", 56, 170);

  ctx.fillStyle = "rgba(255, 255, 255, 0.68)";
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.fillText("40FT HIGH CUBE  ·  TTCU 202640  ·  MAX 30.4T", 60, 258);

  // Subtle horizontal corner accent line
  ctx.fillStyle = "rgba(226, 118, 87, 0.95)";
  ctx.fillRect(58, 294, 210, 8);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = "#171b26";
  ctx.fillRect(0, 0, w, h);

  // Subtle asphalt grain
  ctx.fillStyle = "rgba(255,255,255,0.035)";
  for (let i = 0; i < 900; i++) {
    ctx.fillRect((i * 73) % w, (i * 137) % h, 2, 2);
  }

  // Outer cobalt/cream edge lines
  ctx.fillStyle = "rgba(246, 237, 225, 0.48)";
  ctx.fillRect(0, 18, w, 5);
  ctx.fillRect(0, h - 23, w, 5);

  // Center dashed lane markings
  ctx.fillStyle = "rgba(226, 118, 87, 0.78)";
  for (let x = 24; x < w; x += 128) {
    ctx.fillRect(x, h / 2 - 4, 68, 8);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

export function buildTruckStudio(host: HTMLElement): TruckStudioController {
  const isSoftwareGl = detectSoftwareWebGL();
  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0c101b, 0.042);

  const width = Math.max(1, host.clientWidth);
  const height = Math.max(1, host.clientHeight);
  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
  camera.position.set(...CAMERA_VIEWS.hero.pos);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  host.appendChild(renderer.domElement);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const disposables: { dispose: () => void }[] = [envRT];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Warm/cool studio lighting rig
  const hemi = new THREE.HemisphereLight(0xc2dcff, 0x1a1e2a, 0.92);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff1dc, 2.35);
  key.position.set(8, 12, 7);
  if (!isSoftwareGl) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -9;
    key.shadow.camera.right = 9;
    key.shadow.camera.top = 7;
    key.shadow.camera.bottom = -7;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
  }
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x2f63ff, 1.3);
  rim.position.set(-9, 4, -8);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0xe27657, 0.45);
  fill.position.set(5, 2, -8);
  scene.add(fill);

  // OrbitControls
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...CAMERA_VIEWS.hero.target);
  controls.enablePan = false;
  controls.enableZoom = true;
  controls.minDistance = 5.4;
  controls.maxDistance = 16.5;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.update();

  let flyActive = false;
  controls.addEventListener("start", () => {
    flyActive = false;
  });

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // Studio floor & scrolling highway strip
  const roadTex = track(createRoadTexture(maxAniso));
  const roadMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(36, 4.4)),
    track(
      new THREE.MeshStandardMaterial({
        map: roadTex,
        roughness: 0.88,
        metalness: 0.08,
      })
    )
  );
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.y = 0;
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // Surrounding circular studio plinth disk
  const studioDisk = new THREE.Mesh(
    track(new THREE.CircleGeometry(18, 64)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x0e1320,
        roughness: 0.92,
        metalness: 0.06,
      })
    )
  );
  studioDisk.rotation.x = -Math.PI / 2;
  studioDisk.position.y = -0.025;
  scene.add(studioDisk);

  // Soft glowing showroom ring around the truck
  const padRing = new THREE.Mesh(
    track(new THREE.RingGeometry(5.6, 5.68, 96)),
    track(
      new THREE.MeshBasicMaterial({
        color: 0x2f63ff,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    )
  );
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.y = 0.015;
  scene.add(padRing);

  // === COMPOSITE 3D SEMI-TRUCK RIG ===
  const truckRoot = new THREE.Group();
  scene.add(truckRoot);

  const initialFinish = FINISH_COLORS.terra;
  const cabMat = track(
    new THREE.MeshStandardMaterial({
      color: initialFinish.cab,
      roughness: initialFinish.roughness,
      metalness: initialFinish.metalness,
    })
  );
  const corrNormal = track(createCorrugatedNormalMap(maxAniso));
  const containerMat = track(
    new THREE.MeshStandardMaterial({
      color: initialFinish.container,
      normalMap: corrNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.58,
      metalness: 0.25,
    })
  );
  const stripeMat = track(
    new THREE.MeshStandardMaterial({
      color: initialFinish.stripe,
      roughness: 0.35,
      metalness: 0.2,
    })
  );
  const chassisMat = track(
    new THREE.MeshStandardMaterial({ color: 0x161a24, roughness: 0.62, metalness: 0.45 })
  );
  const chromeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xdce2ec, roughness: 0.16, metalness: 0.94 })
  );
  const glassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x111a2c,
      roughness: 0.1,
      metalness: 0.85,
      envMapIntensity: 1.4,
    })
  );
  const tyreMat = track(
    new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.92, metalness: 0.04 })
  );
  const darkInsideMat = track(
    new THREE.MeshStandardMaterial({ color: 0x141824, roughness: 0.88, metalness: 0.1 })
  );
  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff5d6,
      emissive: 0xffe4a8,
      emissiveIntensity: 2.2,
      roughness: 0.1,
    })
  );
  const tailLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: 0xff2a1f,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    })
  );
  const amberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffa62b,
      emissive: 0xff9500,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );

  // Subtle suspension body group (bounces gently when driving)
  const sprungGroup = new THREE.Group();
  truckRoot.add(sprungGroup);

  // 1. Long steel frame chassis rails
  const chassisMain = new THREE.Mesh(track(new THREE.BoxGeometry(8.9, 0.24, 1.55)), chassisMat);
  chassisMain.position.set(-0.2, 0.72, 0);
  chassisMain.castShadow = true;
  chassisMain.receiveShadow = true;
  sprungGroup.add(chassisMain);

  // Trailer flatbed deck
  const deck = new THREE.Mesh(track(new THREE.BoxGeometry(6.75, 0.14, 2.08)), chassisMat);
  deck.position.set(-1.32, 0.9, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  sprungGroup.add(deck);

  // Dual chrome side fuel tanks under tractor
  const tankGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 1.05, 18));
  tankGeo.rotateZ(Math.PI / 2);
  for (const s of [-1, 1]) {
    const tank = new THREE.Mesh(tankGeo, chromeMat);
    tank.position.set(2.0, 0.62, s * 0.94);
    tank.castShadow = true;
    sprungGroup.add(tank);
  }

  // 2. Aerodynamic European Cab-over Tractor
  const cabBase = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 2.15, 2.16)), cabMat);
  cabBase.position.set(3.25, 1.92, 0);
  cabBase.castShadow = true;
  cabBase.receiveShadow = true;
  sprungGroup.add(cabBase);

  // Sloped upper roof fairing
  const roofFairing = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 0.62, 2.08)), cabMat);
  roofFairing.position.set(2.98, 3.16, 0);
  roofFairing.rotation.z = 0.08;
  roofFairing.castShadow = true;
  sprungGroup.add(roofFairing);

  // Cab accent stripe band
  const cabStripe = new THREE.Mesh(track(new THREE.BoxGeometry(2.14, 0.12, 2.2)), stripeMat);
  cabStripe.position.set(3.25, 1.48, 0);
  sprungGroup.add(cabStripe);

  // Panoramic front windshield
  const windshield = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.88, 1.92)), glassMat);
  windshield.position.set(4.28, 2.34, 0);
  windshield.rotation.z = 0.06;
  sprungGroup.add(windshield);

  // Side cab windows
  for (const s of [-1, 1]) {
    const sideWin = new THREE.Mesh(track(new THREE.BoxGeometry(1.02, 0.72, 0.06)), glassMat);
    sideWin.position.set(3.62, 2.32, s * 1.07);
    sprungGroup.add(sideWin);

    // Side wing mirrors on sturdy brackets
    const mirror = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.44, 0.2)), chassisMat);
    mirror.position.set(3.98, 2.24, s * 1.24);
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.08, 0.26)), chromeMat);
    arm.position.set(3.98, 2.26, s * 1.12);
    sprungGroup.add(mirror, arm);
  }

  // Front chrome grille slats & heavy bumper
  const bumper = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.46, 2.22)), chassisMat);
  bumper.position.set(4.22, 0.76, 0);
  bumper.castShadow = true;
  sprungGroup.add(bumper);

  const grilleBacking = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.78, 1.42)), chassisMat);
  grilleBacking.position.set(4.29, 1.38, 0);
  sprungGroup.add(grilleBacking);

  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.065, 1.34)), chromeMat);
    slat.position.set(4.32, 1.12 + i * 0.17, 0);
    sprungGroup.add(slat);
  }

  // Twin chrome vertical exhaust stacks behind cab
  const exhaustGeo = track(new THREE.CylinderGeometry(0.075, 0.075, 2.48, 14));
  for (const s of [-1, 1]) {
    const stack = new THREE.Mesh(exhaustGeo, chromeMat);
    stack.position.set(2.12, 2.1, s * 0.96);
    stack.castShadow = true;
    sprungGroup.add(stack);
  }

  // Amber roof marker beacons
  for (const zOff of [-0.68, 0, 0.68]) {
    const beacon = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.09, 0.18)), amberMat);
    beacon.position.set(3.88, 3.04, zOff);
    sprungGroup.add(beacon);
  }

  // Headlights + soft glowing volumetric cones
  const beamCones: THREE.Mesh[] = [];
  const coneGeo = track(new THREE.ConeGeometry(1.15, 5.2, 20, 1, true));
  coneGeo.rotateZ(Math.PI / 2);
  const coneMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffe8b0,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );

  for (const s of [-1, 1]) {
    const lamp = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.16, 0.34)), headlightMat);
    lamp.position.set(4.37, 0.84, s * 0.78);
    sprungGroup.add(lamp);

    const beam = new THREE.Mesh(coneGeo, coneMat);
    beam.position.set(6.95, 0.74, s * 0.78);
    beamCones.push(beam);
    sprungGroup.add(beam);

    // Rear brake lamps
    const tail = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.14, 0.32)), tailLightMat);
    tail.position.set(-4.68, 0.78, s * 0.78);
    sprungGroup.add(tail);
  }

  // 3. 40ft Corrugated Container with Openable Twin Rear Doors & Interior Cargo Pallets
  const cLen = 6.5;
  const cH = 2.38;
  const cW = 2.12;
  const cCx = -1.36;
  const cCy = 0.97 + cH / 2;

  // Hollow shell walls so opening rear doors shows real dark corrugated interior
  const wallT = 0.1;
  const cFloor = new THREE.Mesh(track(new THREE.BoxGeometry(cLen, wallT, cW)), darkInsideMat);
  cFloor.position.set(cCx, cCy - cH / 2 + wallT / 2, 0);
  const cCeil = new THREE.Mesh(track(new THREE.BoxGeometry(cLen, wallT, cW)), containerMat);
  cCeil.position.set(cCx, cCy + cH / 2 - wallT / 2, 0);
  cCeil.castShadow = true;
  const cFront = new THREE.Mesh(track(new THREE.BoxGeometry(wallT, cH, cW)), containerMat);
  cFront.position.set(cCx + cLen / 2 - wallT / 2, cCy, 0);
  cFront.castShadow = true;
  sprungGroup.add(cFloor, cCeil, cFront);

  const sideTex = track(createContainerSideTexture(maxAniso));
  const stencilMat = track(
    new THREE.MeshBasicMaterial({ map: sideTex, transparent: true, depthWrite: false })
  );

  for (const s of [-1, 1]) {
    const sideWall = new THREE.Mesh(track(new THREE.BoxGeometry(cLen, cH, wallT)), containerMat);
    sideWall.position.set(cCx, cCy, s * (cW / 2 - wallT / 2));
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    sprungGroup.add(sideWall);

    const stencil = new THREE.Mesh(track(new THREE.PlaneGeometry(cLen * 0.92, cH * 0.88)), stencilMat);
    stencil.position.set(cCx, cCy, s * (cW / 2 + 0.014));
    if (s < 0) stencil.rotation.y = Math.PI;
    sprungGroup.add(stencil);
  }

  // Interior wooden cargo pallets & boxes visible when rear doors swing open
  const palletMat = track(new THREE.MeshStandardMaterial({ color: 0xb98b56, roughness: 0.88 }));
  const boxMat = track(new THREE.MeshStandardMaterial({ color: 0xe27657, roughness: 0.65 }));
  const boxMatBlue = track(new THREE.MeshStandardMaterial({ color: 0x2f63ff, roughness: 0.55 }));
  for (let row = 0; row < 3; row++) {
    const xPos = -3.65 + row * 1.15;
    const pallet = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.12, 1.4)), palletMat);
    pallet.position.set(xPos, 1.14, 0);
    const cargo = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.84, 0.88 + (row % 2) * 0.25, 1.24)),
      row % 2 === 0 ? boxMat : boxMatBlue
    );
    cargo.position.set(xPos, 1.66 + (row % 2) * 0.12, 0);
    sprungGroup.add(pallet, cargo);
  }

  // Hinged twin rear container doors (pivot at outer left/right rear edges)
  const doorH = cH - 0.14;
  const doorW = (cW - 0.12) / 2;
  const doorX = cCx - cLen / 2;

  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(doorX, cCy, -cW / 2 + 0.05);
  const leftDoor = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, doorH, doorW)), containerMat);
  leftDoor.position.set(0, 0, doorW / 2);
  leftDoor.castShadow = true;
  const leftRod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, doorH - 0.1, 8)), chromeMat);
  leftRod.position.set(-0.06, 0, doorW * 0.72);
  leftDoorPivot.add(leftDoor, leftRod);
  sprungGroup.add(leftDoorPivot);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(doorX, cCy, cW / 2 - 0.05);
  const rightDoor = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, doorH, doorW)), containerMat);
  rightDoor.position.set(0, 0, -doorW / 2);
  rightDoor.castShadow = true;
  const rightRod = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.025, doorH - 0.1, 8)), chromeMat);
  rightRod.position.set(-0.06, 0, -doorW * 0.72);
  rightDoorPivot.add(rightDoor, rightRod);
  sprungGroup.add(rightDoorPivot);

  // 4. Spinning Wheel Assemblies (Steer + Drive + Triple Trailer Axles)
  const wheelGroups: THREE.Group[] = [];
  const tyreGeo = track(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 24));
  tyreGeo.rotateX(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(0.28, 0.28, 0.32, 16));
  rimGeo.rotateX(Math.PI / 2);
  const hubBarGeo = track(new THREE.BoxGeometry(0.46, 0.07, 0.34));

  const axleXs = [3.52, 1.38, -2.0, -3.12, -4.18];
  for (const ax of axleXs) {
    for (const side of [-1, 1]) {
      const wg = new THREE.Group();
      wg.position.set(ax, 0.5, side * 1.0);
      const tyre = new THREE.Mesh(tyreGeo, tyreMat);
      tyre.castShadow = true;
      const rimMesh = new THREE.Mesh(rimGeo, chromeMat);
      const hubBar = new THREE.Mesh(hubBarGeo, chassisMat);
      wg.add(tyre, rimMesh, hubBar);
      truckRoot.add(wg);
      wheelGroups.push(wg);
    }
  }

  // Interactive studio state
  let driving = !prefersReduced;
  let doorsOpen = false;
  let curDoorAngle = 0;

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let visible = true;
  let disposed = false;
  let frameId = 0;
  let lastTime = performance.now();
  let elapsed = 0;

  const observer =
    "IntersectionObserver" in window
      ? new IntersectionObserver(
          (entries) => {
            visible = entries.some((e) => e.isIntersecting);
          },
          { threshold: 0.05 }
        )
      : null;
  observer?.observe(host);

  const onResize = () => {
    if (disposed) return;
    const nw = Math.max(1, host.clientWidth);
    const nh = Math.max(1, host.clientHeight);
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh, false);
  };
  window.addEventListener("resize", onResize, { passive: true });

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  const animate = () => {
    if (disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (visible) {
      elapsed += dt;

      if (flyActive) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _vCamTarget.x, 4.2, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _vCamTarget.y, 4.2, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _vCamTarget.z, 4.2, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _vLookTarget.x, 4.2, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _vLookTarget.y, 4.2, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _vLookTarget.z, 4.2, dt);
        if (camera.position.distanceTo(_vCamTarget) < 0.04) {
          flyActive = false;
        }
      }

      // Smooth rear door gatefold animation
      const targetAngle = doorsOpen ? 2.18 : 0;
      curDoorAngle = THREE.MathUtils.damp(curDoorAngle, targetAngle, 5.2, dt);
      leftDoorPivot.rotation.y = curDoorAngle;
      rightDoorPivot.rotation.y = -curDoorAngle;

      // Driving simulation: wheels spin, road scrolls, gentle suspension vibration
      if (driving && !prefersReduced) {
        const spin = dt * 6.4;
        for (let i = 0; i < wheelGroups.length; i++) {
          wheelGroups[i].rotation.z -= spin;
        }
        roadTex.offset.x += dt * 1.45;
        sprungGroup.position.y = Math.sin(elapsed * 9.5) * 0.016;
        sprungGroup.rotation.z = Math.sin(elapsed * 6.2) * 0.0028;
      } else {
        sprungGroup.position.y = THREE.MathUtils.damp(sprungGroup.position.y, 0, 6, dt);
        sprungGroup.rotation.z = THREE.MathUtils.damp(sprungGroup.rotation.z, 0, 6, dt);
      }

      controls.update();
      renderer.render(scene, camera);
    }

    if (isSoftwareGl) {
      afterDraw(animate);
    } else {
      frameId = requestAnimationFrame(animate);
    }
  };

  animate();

  return {
    setFinish: (id: TruckFinishId) => {
      const f = FINISH_COLORS[id];
      cabMat.color.setHex(f.cab);
      cabMat.metalness = f.metalness;
      cabMat.roughness = f.roughness;
      containerMat.color.setHex(f.container);
      stripeMat.color.setHex(f.stripe);
    },
    setDriving: (enabled: boolean) => {
      driving = enabled;
    },
    setDoorsOpen: (open: boolean) => {
      doorsOpen = open;
    },
    setLightsOn: (on: boolean) => {
      headlightMat.emissiveIntensity = on ? 2.2 : 0.05;
      coneMat.opacity = on ? 0.14 : 0;
      for (const b of beamCones) b.visible = on;
    },
    focusView: (view: TruckViewId) => {
      const cfg = CAMERA_VIEWS[view];
      _vCamTarget.set(...cfg.pos);
      _vLookTarget.set(...cfg.target);
      flyActive = true;
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      observer?.disconnect();
      window.removeEventListener("resize", onResize);
      controls.dispose();
      for (const d of disposables) d.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    },
  };
}

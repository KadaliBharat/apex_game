import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SPORTS_CARS, getCarSpec } from './carSpecs.js';

const _templateCache = new Map();
const _gltfLoader = new GLTFLoader();

let _contactShadowTex = null;
function getContactShadowTexture() {
  if (_contactShadowTex || typeof document === 'undefined') return _contactShadowTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.14, size * 0.5, size * 0.5, size * 0.49);
  grad.addColorStop(0.0, 'rgba(3, 6, 12, 0.72)');
  grad.addColorStop(0.55, 'rgba(3, 6, 12, 0.44)');
  grad.addColorStop(1.0, 'rgba(3, 6, 12, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  _contactShadowTex = new THREE.CanvasTexture(canvas);
  _contactShadowTex.colorSpace = THREE.SRGBColorSpace;
  return _contactShadowTex;
}

/**
 * Preloads all unique .glb sports car models once before spawning the 6-car grid.
 */
export async function preloadVehicleModels(onProgress) {
  const uniqueUrls = [...new Set(SPORTS_CARS.map((c) => c.modelUrl))];
  let loaded = 0;

  await Promise.all(
    uniqueUrls.map(async (url) => {
      if (_templateCache.has(url)) {
        loaded += 1;
        onProgress?.(loaded / uniqueUrls.length, url);
        return;
      }
      const gltf = await _gltfLoader.loadAsync(url);
      _templateCache.set(url, gltf.scene);
      loaded += 1;
      onProgress?.(loaded / uniqueUrls.length, url);
    })
  );
}

function isPaintMaterialName(name = '') {
  const n = name.toLowerCase();
  return n.includes('paint 1') || n === 'paint1' || n.includes('bodypaint');
}

function isBrakeLightMaterialName(name = '') {
  const n = name.toLowerCase();
  return n.includes('brakelight') || n.includes('taillight');
}

function isHeadLightMaterialName(name = '') {
  const n = name.toLowerCase();
  return n.includes('headlight');
}

function isGlassMaterialName(name = '') {
  const n = name.toLowerCase();
  return n.includes('glass');
}

/**
 * Wires independent steer knuckles (front wheels), spin hubs (tire + rim),
 * stationary brake calipers/rotors, clearcoat metallic paint, and brake glow materials.
 */
function configureCarInstance(spec, templateScene, { color, flakeNormalMap }) {
  const carRoot = new THREE.Group();
  carRoot.name = `Car_${spec.id}`;

  const bodyPivot = new THREE.Group();
  carRoot.add(bodyPivot);

  const modelRoot = templateScene.clone(true);
  const scale = spec.modelScale || 1.0;
  modelRoot.scale.setScalar(scale);

  // Align ground contact cleanly to Y = 0 if needed
  modelRoot.updateMatrixWorld(true);
  if (spec.modelFormat === 'glb-carconcept') {
    // CarConcept wheel hubs sit at world Y = 0.3838, radius ~0.3838 -> scaled cleanly
    modelRoot.position.set(0, 0.015 * scale, 0);
  }
  bodyPivot.add(modelRoot);

  const paintColor = new THREE.Color(color ?? spec.defaultColor);
  const sharedClonedMats = new Map();
  let primaryPaintMat = null;
  const brakeLightMats = [];
  let headlightMat = null;

  modelRoot.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const nextMats = mats.map((orig) => {
      if (!orig) return orig;
      if (sharedClonedMats.has(orig.uuid)) return sharedClonedMats.get(orig.uuid);

      const mName = orig.name || '';
      if (isPaintMaterialName(mName)) {
        const cloned = new THREE.MeshPhysicalMaterial({
          color: paintColor.clone(),
          metalness: 0.46,
          roughness: 0.16,
          clearcoat: 1.0,
          clearcoatRoughness: 0.045,
          envMapIntensity: 1.45,
          normalMap: flakeNormalMap || null,
          normalScale: flakeNormalMap ? new THREE.Vector2(0.12, 0.12) : new THREE.Vector2(1, 1),
        });
        cloned.name = mName;
        primaryPaintMat = cloned;
        sharedClonedMats.set(orig.uuid, cloned);
        return cloned;
      }

      if (isBrakeLightMaterialName(mName)) {
        const cloned = orig.clone();
        cloned.color = new THREE.Color(0x991111);
        cloned.emissive = new THREE.Color(0xff1e1e);
        cloned.emissiveIntensity = 0.7;
        brakeLightMats.push(cloned);
        sharedClonedMats.set(orig.uuid, cloned);
        return cloned;
      }

      if (isHeadLightMaterialName(mName)) {
        const cloned = orig.clone();
        cloned.emissive = new THREE.Color(0xf8fbff);
        cloned.emissiveIntensity = 2.4;
        headlightMat = cloned;
        sharedClonedMats.set(orig.uuid, cloned);
        return cloned;
      }

      if (isGlassMaterialName(mName)) {
        const cloned = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(0x0b1522),
          metalness: 0.08,
          roughness: 0.05,
          transparent: true,
          opacity: 0.42,
          clearcoat: 1.0,
          clearcoatRoughness: 0.03,
          envMapIntensity: 1.75,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        cloned.name = mName;
        sharedClonedMats.set(orig.uuid, cloned);
        return cloned;
      }

      // Leave other shared textures (tires, interior, rims, carbon) as-is with crisp env boost
      if (orig.isMeshStandardMaterial || orig.isMeshPhysicalMaterial) {
        orig.envMapIntensity = Math.max(orig.envMapIntensity || 1.0, 1.15);
      }
      return orig;
    });

    obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
  });

  // Wire up wheel steer pivots + spin hubs cleanly for both GLB hierarchies
  const isConcept = spec.modelFormat === 'glb-carconcept';
  const steerAxis = isConcept ? 'z' : 'y';
  const wheelNames = ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR'];
  const steerPivots = [];
  const spinPivots = [];
  const wheelRestPositions = [];

  for (const wName of wheelNames) {
    const wheelNode = modelRoot.getObjectByName(wName);
    if (!wheelNode || !wheelNode.parent) continue;

    // Reset any baked showcase wheel turn/spin rotation
    wheelNode.rotation.set(0, 0, 0);

    const knucklePivot = new THREE.Group();
    knucklePivot.name = `${wName}_SteerPivot`;
    knucklePivot.position.copy(wheelNode.position);
    wheelRestPositions.push(knucklePivot.position.clone());
    wheelNode.parent.add(knucklePivot);

    const spinPivot = new THREE.Group();
    spinPivot.name = `${wName}_SpinPivot`;
    knucklePivot.add(spinPivot);

    // Separate spinning wheel/tire children from non-spinning brake caliper & rotor
    const children = [...wheelNode.children];
    for (const child of children) {
      const cname = (child.name || '').toLowerCase();
      if (cname.includes('brakepad') || cname.includes('brakedisc')) {
        knucklePivot.add(child);
      } else {
        spinPivot.add(child);
      }
    }

    // Remove the now-empty original wheel node wrapper cleanly
    wheelNode.parent.remove(wheelNode);

    if (wName.startsWith('WheelFront')) {
      steerPivots.push(knucklePivot);
    }
    spinPivots.push(spinPivot);
  }

  // Locate interior steering wheel node for cockpit & chase responsiveness
  const steeringWheel =
    modelRoot.getObjectByName('InteriorSteeringWheel') ||
    modelRoot.getObjectByName('InteriorSteeringWheel01') ||
    null;
  const baseSteeringZ = steeringWheel ? steeringWheel.rotation.z : 0;

  // Soft grounded ambient occlusion shadow card under chassis
  const shadowTex = getContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    color: 0xffffff,
  });
  const shadowGeo = new THREE.PlaneGeometry(spec.width * 1.18, spec.length * 1.12);
  shadowGeo.rotateX(-Math.PI / 2);
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.025;
  contactShadow.renderOrder = 1;
  carRoot.add(contactShadow);

  carRoot.userData = {
    spec,
    bodyPivot,
    modelRoot,
    steerPivots,
    spinPivots,
    wheelRestPositions,
    steerAxis,
    wheelRadius: spec.wheelRadius,
    steeringWheel,
    baseSteeringZ,
    paintMat: primaryPaintMat,
    brakeLightMats,
    headlightMat,
    roll: 0,
    pitch: 0,
    spinAngle: 0,
    setPaintColor(hexColor) {
      if (primaryPaintMat) {
        primaryPaintMat.color.setHex(hexColor);
      }
    },
  };

  return carRoot;
}

/**
 * Fallback procedural sculpted car mesh only if GLB cache was not preloaded
 * (e.g., headless unit tests without DOM/network). Keeps API consistent.
 */
function buildFallbackGroup(spec, color) {
  const car = new THREE.Group();
  const bodyPivot = new THREE.Group();
  car.add(bodyPivot);
  const paintMat = new THREE.MeshPhysicalMaterial({ color: color ?? spec.defaultColor, metalness: 0.45, roughness: 0.18 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(spec.width, 0.72, spec.length), paintMat);
  body.position.y = 0.56;
  bodyPivot.add(body);
  car.userData = {
    spec,
    bodyPivot,
    steerPivots: [],
    spinPivots: [],
    wheelRestPositions: [],
    steerAxis: 'y',
    wheelRadius: spec.wheelRadius,
    steeringWheel: null,
    baseSteeringZ: 0,
    paintMat,
    brakeLightMats: [],
    headlightMat: null,
    roll: 0,
    pitch: 0,
    spinAngle: 0,
    setPaintColor(hexColor) {
      paintMat.color.setHex(hexColor);
    },
  };
  return car;
}

/**
 * Instantiates a realistic sports car from cached binary GLB templates.
 */
export function createSportsCar(carId, options = {}) {
  const spec = getCarSpec(carId);
  const template = _templateCache.get(spec.modelUrl);
  if (!template) {
    return buildFallbackGroup(spec, options.color);
  }
  return configureCarInstance(spec, template, options);
}

/**
 * Updates wheel spin, front steering knuckle angles, optional suspension height,
 * body roll/pitch, interior steering wheel turn, and brake-light glow.
 */
export function updateCarVisual(
  car,
  {
    dt = 0.016,
    speed = 0,
    steerAngle = 0,
    accel = 0,
    braking = false,
    wheelRotations = null,
    wheelSuspensionOffsets = null,
  }
) {
  const d = car.userData;
  if (!d) return;

  if (Array.isArray(wheelRotations) && wheelRotations.length === d.spinPivots.length) {
    for (let i = 0; i < d.spinPivots.length; i += 1) {
      d.spinPivots[i].rotation.x = wheelRotations[i];
    }
  } else {
    const spinDelta = (speed / Math.max(0.2, d.wheelRadius)) * dt;
    d.spinAngle += spinDelta;
    for (const w of d.spinPivots) {
      w.rotation.x = d.spinAngle;
    }
  }

  if (
    Array.isArray(wheelSuspensionOffsets) &&
    wheelSuspensionOffsets.length === d.spinPivots.length &&
    d.wheelRestPositions?.length === d.spinPivots.length
  ) {
    for (let i = 0; i < d.spinPivots.length; i += 1) {
      const knuckle = d.spinPivots[i].parent;
      const rest = d.wheelRestPositions[i];
      if (knuckle && rest) {
        knuckle.position.y = rest.y + wheelSuspensionOffsets[i];
      }
    }
  }

  for (const pivot of d.steerPivots) {
    if (d.steerAxis === 'z') {
      pivot.rotation.z = steerAngle;
    } else {
      pivot.rotation.y = steerAngle;
    }
  }

  if (d.steeringWheel) {
    d.steeringWheel.rotation.z = d.baseSteeringZ - steerAngle * 2.1;
  }

  // Subtle dynamic aerodynamic pitch & roll on top of rigid-body suspension tilt
  const speedNorm = Math.min(1, Math.abs(speed) / 45);
  const targetRoll = -steerAngle * speedNorm * 0.045;
  const targetPitch = Math.max(-0.025, Math.min(0.025, -accel * 0.001));
  const alpha = Math.min(1, dt * 11);

  d.roll += (targetRoll - d.roll) * alpha;
  d.pitch += (targetPitch - d.pitch) * alpha;
  d.bodyPivot.rotation.z = d.roll;
  d.bodyPivot.rotation.x = d.pitch;

  for (const bmat of d.brakeLightMats) {
    bmat.emissiveIntensity = braking ? 4.2 : 0.75;
  }
}

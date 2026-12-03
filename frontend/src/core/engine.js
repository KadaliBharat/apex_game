import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

export const QUALITY_PRESETS = Object.freeze({
  low: { label: 'LOW', maxDpr: 1.0, shadowSize: 1024, shadows: true, envIntensity: 0.85, fogDensity: 0.0018 },
  medium: { label: 'MEDIUM', maxDpr: 1.4, shadowSize: 2048, shadows: true, envIntensity: 1.0, fogDensity: 0.0015 },
  high: { label: 'HIGH', maxDpr: 1.75, shadowSize: 2048, shadows: true, envIntensity: 1.15, fogDensity: 0.0013 },
});

function createFallbackSkyDome() {
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x1b4d89) },
    uHorizonColor: { value: new THREE.Color(0xb4d2e8) },
    uGroundColor: { value: new THREE.Color(0x3a4932) },
    uSunColor: { value: new THREE.Color(0xfff1d6) },
    uSunDir: { value: new THREE.Vector3(0.45, 0.56, 0.38).normalize() },
    uTime: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        float h = dir.y;
        vec3 sky = mix(uHorizonColor, uTopColor, pow(max(h, 0.0), 0.55));
        sky = mix(sky, uSunColor, exp(-abs(h) * 7.0) * 0.22);
        sky = mix(sky, uGroundColor, smoothstep(0.0, -0.18, h));
        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        sky += uSunColor * (pow(sunAmt, 12.0) * 0.28 + pow(sunAmt, 84.0) * 0.55);
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });
  return { mesh: new THREE.Mesh(new THREE.SphereGeometry(620, 32, 20), material), uniforms, material };
}

/**
 * Core WebGL2 rendering engine with equirectangular .hdr sky IBL reflections,
 * ACES Filmic tone mapping, player-centered PCFSoftShadowMap, and runtime quality presets.
 */
export function createRenderEngine(canvas, initialQuality = 'high') {
  let gl2 = null;
  try {
    gl2 = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
  } catch {
    gl2 = null;
  }
  if (!gl2) return null;

  let currentQuality = QUALITY_PRESETS[initialQuality] ? initialQuality : 'high';
  let preset = QUALITY_PRESETS[currentQuality];

  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: gl2,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.maxDpr));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xb6cde0, preset.fogDensity);

  // Fallback sky & environment until real Poly Haven HDRI loads cleanly
  const sky = createFallbackSkyDome();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const envSky = createFallbackSkyDome();
  envScene.add(envSky.mesh);
  let activeEnvRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = activeEnvRT.texture;
  scene.environmentIntensity = preset.envIntensity;
  envSky.mesh.geometry.dispose();
  envSky.material.dispose();
  scene.add(sky.mesh);

  const hemiLight = new THREE.HemisphereLight(0xc2e2ff, 0x3b482e, 0.72);
  hemiLight.position.set(0, 140, 0);
  scene.add(hemiLight);

  // Illuminated south-east afternoon sun casting crisp reflections without shadowing pit starting grid
  const sunDir = new THREE.Vector3(0.54, 0.62, -0.38).normalize();
  const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.85);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
  sunLight.shadow.camera.near = 12;
  sunLight.shadow.camera.far = 280;
  const span = 58;
  sunLight.shadow.camera.left = -span;
  sunLight.shadow.camera.right = span;
  sunLight.shadow.camera.top = span;
  sunLight.shadow.camera.bottom = -span;
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const camera = new THREE.PerspectiveCamera(
    58,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.15,
    1100
  );

  const updateSunTarget = (x, z) => {
    const snap = 0.5;
    const sx = Math.round(x / snap) * snap;
    const sz = Math.round(z / snap) * snap;
    sunLight.target.position.set(sx, 0, sz);
    sunLight.position.set(sx + sunDir.x * 130, sunDir.y * 130, sz + sunDir.z * 130);
    sunLight.target.updateMatrixWorld();
  };
  updateSunTarget(0, 108);

  const loadEnvironmentHDRI = async (url = './environments/qwantani_afternoon_puresky_1k.hdr') => {
    try {
      const hdrLoader = new RGBELoader();
      const hdrTexture = await hdrLoader.loadAsync(url);
      hdrTexture.mapping = THREE.EquirectangularReflectionMapping;

      const hdrRT = pmrem.fromEquirectangular(hdrTexture);
      if (activeEnvRT) activeEnvRT.dispose();
      activeEnvRT = hdrRT;

      scene.environment = hdrRT.texture;
      scene.background = hdrTexture;
      scene.environmentIntensity = preset.envIntensity;

      // Remove fallback shader sky dome once real HDR background renders
      sky.mesh.visible = false;
      return true;
    } catch (err) {
      console.warn('HDRI load fallback to procedural sky:', err);
      return false;
    }
  };

  const setQuality = (level) => {
    if (!QUALITY_PRESETS[level]) return;
    currentQuality = level;
    preset = QUALITY_PRESETS[level];

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.maxDpr));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    scene.environmentIntensity = preset.envIntensity;
    scene.fog.density = preset.fogDensity;

    if (sunLight.shadow.mapSize.width !== preset.shadowSize) {
      sunLight.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }
  };

  const handleResize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = Math.max(1, canvas.clientHeight || window.innerHeight);
    if (Math.abs(camera.aspect - w / h) > 0.001 || canvas.width !== Math.round(w * renderer.getPixelRatio())) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.maxDpr));
      renderer.setSize(w, h, false);
    }
  };

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(handleResize);
    ro.observe(canvas);
  }

  return {
    renderer,
    scene,
    camera,
    sunLight,
    loadEnvironmentHDRI,
    setQuality,
    getQuality() {
      return currentQuality;
    },
    updateSky(time) {
      sky.uniforms.uTime.value = time;
    },
    updateShadowFocus(x, z) {
      updateSunTarget(x, z);
    },
    handleResize,
  };
}

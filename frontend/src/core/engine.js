import * as THREE from 'three';

/**
 * Creates a physically inspired atmospheric gradient sky shader with solar glare and high clouds.
 */
function createAtmosphericSkyDome() {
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
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 dir = normalize(vDir);
        float h = dir.y;
        vec3 sky = mix(uHorizonColor, uTopColor, pow(max(h, 0.0), 0.55));
        sky = mix(sky, uSunColor, exp(-abs(h) * 7.0) * 0.22);
        sky = mix(sky, uGroundColor, smoothstep(0.0, -0.18, h));

        if (h > 0.03) {
          vec2 uv = dir.xz / (h + 0.18) * 1.4 + vec2(uTime * 0.006, 0.0);
          float c = noise2(uv * 2.2) * 0.65 + noise2(uv * 5.0) * 0.35;
          float mask = smoothstep(0.56, 0.85, c) * smoothstep(0.03, 0.24, h);
          sky = mix(sky, vec3(0.98, 0.98, 0.99), mask * 0.34);
        }

        float sunAmt = max(dot(dir, normalize(uSunDir)), 0.0);
        sky += uSunColor * (pow(sunAmt, 12.0) * 0.28 + pow(sunAmt, 84.0) * 0.55);
        sky += vec3(1.0, 0.98, 0.92) * smoothstep(0.9975, 0.9993, sunAmt) * 1.25;

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(520, 36, 22), material);
  return { mesh, uniforms, material };
}

/**
 * Core WebGL2 rendering engine with ACES tone mapping, player-focused soft shadows,
 * atmospheric sky dome, and baked PMREM environment reflections.
 */
export function createRenderEngine(canvas) {
  let gl2 = null;
  try {
    gl2 = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
  } catch {
    gl2 = null;
  }
  if (!gl2) return null;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: gl2,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xadc7dc, 0.0024);

  // Bake HDR-like sky reflections onto PMREM cubemap for metallic car paint & glass
  const sky = createAtmosphericSkyDome();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = createAtmosphericSkyDome();
  envScene.add(envSky.mesh);
  const envRT = pmrem.fromScene(envScene, 0.035);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.95;
  envSky.mesh.geometry.dispose();
  envSky.material.dispose();
  pmrem.dispose();

  scene.add(sky.mesh);

  const hemiLight = new THREE.HemisphereLight(0xbbe0ff, 0x334227, 0.85);
  hemiLight.position.set(0, 120, 0);
  scene.add(hemiLight);

  const sunDir = new THREE.Vector3(0.45, 0.56, 0.38).normalize();
  const sunLight = new THREE.DirectionalLight(0xfff3dd, 2.65);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 15;
  sunLight.shadow.camera.far = 260;
  const span = 52;
  sunLight.shadow.camera.left = -span;
  sunLight.shadow.camera.right = span;
  sunLight.shadow.camera.top = span;
  sunLight.shadow.camera.bottom = -span;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const camera = new THREE.PerspectiveCamera(
    58,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.15,
    900
  );

  const updateSunTarget = (x, z) => {
    const snap = 0.5;
    const sx = Math.round(x / snap) * snap;
    const sz = Math.round(z / snap) * snap;
    sunLight.target.position.set(sx, 0, sz);
    sunLight.position.set(sx + sunDir.x * 120, sunDir.y * 120, sz + sunDir.z * 120);
    sunLight.target.updateMatrixWorld();
  };

  updateSunTarget(0, 108);

  return {
    renderer,
    scene,
    camera,
    updateSky(time) {
      sky.uniforms.uTime.value = time;
    },
    updateShadowFocus(x, z) {
      updateSunTarget(x, z);
    },
    handleResize() {
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setSize(w, h, false);
    },
  };
}

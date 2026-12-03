import './style.css';
import * as THREE from 'three';
import { createRenderEngine } from './core/engine.js';
import { InputController } from './core/input.js';
import { DrivePreviewController } from './core/drivePreview.js';
import { createCarPaintFlakeNormalMap } from './tracks/pbrTextures.js';
import { createCircuit } from './tracks/circuit.js';
import { SPORTS_CARS } from './vehicles/carSpecs.js';
import { createSportsCar, updateCarVisual } from './vehicles/carBuilder.js';
import { CameraRig } from './cameras/cameraRig.js';
import { Phase1HUD } from './ui/hud.js';

function bootstrap() {
  const canvas = document.getElementById('race-canvas');
  const uiRoot = document.getElementById('ui-root');
  const webglError = document.getElementById('webgl-error');

  let started = false;
  const hud = new Phase1HUD(uiRoot, () => {
    started = true;
  });

  hud.setLoadingProgress(15, 'Initializing WebGL2 Engine...');
  const engine = createRenderEngine(canvas);
  if (!engine) {
    document.getElementById('loading-overlay')?.classList.add('hidden');
    webglError?.classList.remove('hidden');
    return;
  }

  hud.setLoadingProgress(45, 'Building Grand Prix Circuit...');
  const circuit = createCircuit(engine.scene);
  const flakeNormalMap = createCarPaintFlakeNormalMap(128);

  hud.setLoadingProgress(75, 'Constructing 6 PBR Sports Cars...');
  // Player occupies Grid Slot P1; 5 distinct sports cars populate grid slots P2..P6
  const playerSlot = circuit.gridSlots[0];
  const playerCar = createSportsCar(SPORTS_CARS[0].id, {
    color: SPORTS_CARS[0].defaultColor,
    flakeNormalMap,
  });
  playerCar.position.set(playerSlot.x, 0, playerSlot.z);
  playerCar.rotation.y = playerSlot.yaw;
  engine.scene.add(playerCar);

  const opponentCars = SPORTS_CARS.slice(1).map((spec, idx) => {
    const slot = circuit.gridSlots[idx + 1];
    const car = createSportsCar(spec.id, {
      color: spec.defaultColor,
      flakeNormalMap,
    });
    car.position.set(slot.x, 0, slot.z);
    car.rotation.y = slot.yaw;
    engine.scene.add(car);
    return car;
  });

  const driver = new DrivePreviewController(playerCar, playerSlot, circuit);
  const cameraRig = new CameraRig(engine.camera);
  cameraRig.snap(playerCar);

  const input = new InputController({
    onCameraToggle: () => {
      const mode = cameraRig.cycleMode();
      hud.setCameraLabel(mode.label);
    },
    onReset: () => {
      if (!started) return;
      driver.reset();
      cameraRig.snap(playerCar);
    },
    onFpsToggle: () => hud.toggleFps(),
  });

  window.addEventListener('resize', () => engine.handleResize());

  hud.setLoadingProgress(100, 'Circuit Ready');
  hud.hideLoading();

  const clock = new THREE.Clock();
  let elapsed = 0;
  let fpsTime = 0;
  let fpsFrames = 0;

  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;

    fpsTime += dt;
    fpsFrames += 1;
    if (fpsTime >= 0.4) {
      hud.setFps(Math.round(fpsFrames / fpsTime));
      fpsTime = 0;
      fpsFrames = 0;
    }

    engine.updateSky(elapsed);

    if (started) {
      const state = driver.update(dt, input.getState());
      updateCarVisual(playerCar, {
        dt,
        speed: state.speedMs,
        steerAngle: state.steerAngle,
        accel: state.accel,
        braking: state.braking,
      });
      hud.updateTelemetry(state);
      cameraRig.update(playerCar, dt, {
        speed: state.speedMs,
        steerAngle: state.steerAngle,
        boosting: state.boosting,
      });
    } else {
      cameraRig.update(playerCar, dt, { speed: 0, steerAngle: 0, boosting: false });
    }

    engine.updateShadowFocus(playerCar.position.x, playerCar.position.z);
    engine.renderer.render(engine.scene, engine.camera);
    requestAnimationFrame(tick);
  }

  window.__APEX_RACING__ = { engine, circuit, playerCar, opponentCars, cameraRig, driver };
  requestAnimationFrame(tick);
}

bootstrap();

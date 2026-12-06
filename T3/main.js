import * as THREE from 'three';
import { onWindowResize } from '../libs/util/util.js';

import { CONFIG } from './src/core/config.js';
import { createEngine } from './src/core/engine.js';
import { allTextures, finishStage, groupOf, loadAll, manager, model, progress, setMaxAnisotropy, shader, sound, texture } from './src/core/assets.js';
import { Game, GameState } from './src/core/game.js';
import { events } from './src/core/events.js';
import { LoadingScreen, nextPaint } from './src/ui/loadingScreen.js';
import { Hud } from './src/ui/hud.js';
import { Crosshair } from './src/ui/crosshair.js';
import { ScreenFade } from './src/ui/screenFade.js';
import { InputState } from './src/camera/input.js';
import { FirstPersonController } from './src/camera/firstPersonController.js';
import { CameraManager, CameraMode } from './src/camera/cameraManager.js';
import { CameraEffects } from './src/camera/cameraEffects.js';
import { CollisionWorld } from './src/collision/collisionWorld.js';
import { PlayerBody } from './src/collision/playerBody.js';
import { WeaponView } from './src/weapon/weaponView.js';
import { BoltSystem } from './src/weapon/bolts.js';
import { ShieldView } from './src/weapon/shieldView.js';
import { Loadout } from './src/weapon/loadout.js';
import { buildCastle } from './src/world/castle.js';
import { DoorSystem } from './src/world/doors.js';
import { batchStatic } from './src/world/staticBatch.js';
import { MATERIALS, findMaterialViolations } from './src/world/materials.js';
import { DayNightSystem } from './src/lighting/dayNight.js';
import { EnemySystem } from './src/enemies/enemySystem.js';
import { KeySystem } from './src/items/keys.js';
import { PedestalSystem } from './src/world/pedestals.js';
import { Forest } from './src/world/forest.js';
import { AudioSystem } from './src/audio/audioSystem.js';
import { TorchSystem } from './src/world/torches.js';
import { PlayerHealth } from './src/player/playerHealth.js';
import { PlayerHealthBar } from './src/ui/playerHealthBar.js';
import { EndScreen } from './src/ui/endScreen.js';
import { Messages } from './src/ui/messages.js';

const { scene, renderer, onResize, setOverlay, start, warmUp } = createEngine(CONFIG.render);
setMaxAnisotropy(renderer.capabilities?.getMaxAnisotropy?.() ?? 1);

if (CONFIG.debug.showAxes) scene.add(new THREE.AxesHelper(CONFIG.debug.axesSize));

const game = new Game();
const loadingScreen = new LoadingScreen({ manager, groupOf });
const assetsLoaded = loadAll({ stages: ['castelo', 'shaders'] });
loadingScreen.update(progress);
loadingScreen.stage('Construindo o castelo');
await nextPaint();

const collisionWorld = new CollisionWorld();
const castle = buildCastle({ scene, collisionWorld });
collisionWorld.build();
const doorSystem = new DoorSystem(castle.doors);
batchStatic(castle.group);
const dayNight = new DayNightSystem({ scene, shadowBounds: castle.shadowBounds });

const firstPersonCamera = new THREE.PerspectiveCamera(
   CONFIG.camera.fov,
   window.innerWidth / window.innerHeight,
   CONFIG.camera.near,
   CONFIG.camera.far
);
scene.add(firstPersonCamera);

const input = new InputState(renderer.domElement);
const controller = new FirstPersonController({ camera: firstPersonCamera, input, domElement: renderer.domElement });
const cameras = new CameraManager({ scene, renderer, controller });
const cameraFx = new CameraEffects({ camera: firstPersonCamera });
const dynamicBlockers = [...castle.doors];
const body = new PlayerBody({ world: collisionWorld, position: castle.spawnPosition, doors: dynamicBlockers });
body.attachDebugMesh(scene);

const weapon = new WeaponView({ camera: firstPersonCamera });
const bolts = new BoltSystem({ scene, world: collisionWorld, weapon, doors: dynamicBlockers });
const shield = new ShieldView({ camera: firstPersonCamera, materials: { planks: MATERIALS.shieldPlanks, iron: MATERIALS.iron, leather: MATERIALS.leather } });
const loadout = new Loadout({ weapon, shield });

function checkMaterials(root) {
   if (!CONFIG.debug.checkMaterials) return;
   const problems = findMaterialViolations(root);
   if (problems.length) console.warn(`Materiais fora da regra (F17):\n${problems.join('\n')}`);
}
checkMaterials(scene);

const enemies = new EnemySystem({ scene, dayNight, world: collisionWorld, blockers: dynamicBlockers });
const keys = new KeySystem({ scene, count: enemies.enemies.length });
for (const enemy of enemies.enemies) {
   bolts.addTarget(enemy);
   enemy.onDeath = (dead) => keys.drop(dead.index, dead.getCenter(), dead.floorY);
}
const pedestals = new PedestalSystem({ site: castle.portalSite, origin: castle.portalOrigin, keys });
dynamicBlockers.push(pedestals);
const torches = new TorchSystem({ scene, anchors: castle.torchAnchors });

weapon.group.traverse((o) => o.layers.set(CONFIG.render.overlayLayer));
shield.group.traverse((o) => o.layers.set(CONFIG.render.overlayLayer));
scene.traverse((o) => { if (o.isLight) o.layers.enable(CONFIG.render.overlayLayer); });
let pointLights = 0;
scene.traverse((o) => { if (o.isPointLight) pointLights++; });
if (pointLights > CONFIG.render.pointLightBudget) {
   console.warn(`Luzes pontuais: ${pointLights} > orcamento de ${CONFIG.render.pointLightBudget} (E9)`);
}

finishStage('castelo');
loadingScreen.stage(null);

const { failures } = await assetsLoaded;
enemies.attachModels({ slime: model('slime'), blob: model('blob') });
const forest = new Forest({ scene, trees: castle.trees });
forest.attachModels({ pine: model('pine'), oak: model('oak') });
dayNight.attachSky({ vertex: shader('skyVert'), day: shader('skyDayFrag'), night: shader('skyNightFrag') }, CONFIG.camera.far);
dayNight.attachWater(castle.water);
torches.attachModel(model('torch'));
torches.attachFire({ texture: texture('fireTex'), vertexShader: shader('fireVert'), fragmentShader: shader('fireFrag') });
{
   const reflect = castle.water.onBeforeRender;
   castle.water.onBeforeRender = (renderer, scene, camera, ...rest) => {
      forest.setVisible(false);
      reflect(renderer, scene, camera, ...rest);
      forest.setVisible(true);
   };
}
checkMaterials(scene);
loadingScreen.showErrors(failures);

loadingScreen.stage('Compilando shaders');
await nextPaint();
const stopped = new THREE.Vector3();
for (let i = 0; i < CONFIG.player.settleSteps && !body.onGround; i++) body.update(1 / 60, stopped);
body.getEyePosition(firstPersonCamera.position);
await warmUp(firstPersonCamera, allTextures());
finishStage('shaders');
game.ready();
loadingScreen.ready();

if (CONFIG.debug.exposeGlobals) {
   window.__t3 = { scene, renderer, game, body, controller, cameras, dayNight, enemies, keys, pedestals, weapon, bolts, doorSystem, events, shield, loadout, input, torches, castle };
}

const crosshair = new Crosshair();
const hud = new Hud('hud', CONFIG.debug.showHud);
const fade = new ScreenFade();
const drownY = castle.waterLevel - CONFIG.world.exterior.respawnDepth;

const audio = new AudioSystem({ scene, camera: firstPersonCamera, sound });
events.on('game:start', () => audio.start());
if (CONFIG.debug.exposeGlobals) window.__t3.audio = audio;
loadingScreen.onStart(() => {
   input.clearPending();
   game.start();
   controller.lock();
});

const blocker = document.getElementById('blocker');
const controls = document.getElementById('controls');
if (controls) {
   const copy = controls.cloneNode(true);
   copy.removeAttribute('id');
   document.getElementById('instructions')?.appendChild(copy);
}
blocker?.addEventListener('click', () => {
   if (game.state === GameState.PLAYING) controller.lock();
});

onResize(() => {
   cameras.onResize();
   onWindowResize(cameras.activeCamera, renderer);
});

const health = new PlayerHealth();
const healthBar = new PlayerHealthBar();
const endScreen = new EndScreen();
const messages = new Messages();
events.on('key:wrongPedestal', ({ index }) => messages.show(`Esta chave é do pedestal ${CONFIG.keys.palette[index].name}`));
const playerTarget = {
   eye: new THREE.Vector3(),
   capsule: body.capsule,
   onPlayerHit: (position, kind) => health.hit({ position: position.clone(), kind, shielded: loadout.isShieldActive }),
};
events.on('player:hit', (hit) => healthBar.onHit(hit));

let endDelay = -1;
function showEnd(kind) {
   controller.setBlockerSuppressed(true);
   document.exitPointerLock?.();
   endScreen.show(kind, game.elapsed);
}
events.on('player:died', () => {
   game.die();
   showEnd('dead');
});
game.onRestart(() => {
   body.teleport(castle.spawnPosition);
   controller.resetMotion();
   cameraFx.reset();
   health.reset();
   healthBar.reset();
   enemies.reset();
   bolts.reset();
   keys.reset();
   pedestals.reset();
   doorSystem.reset();
   loadout.reset();
   weapon.reset();
   dayNight.reset();
   input.clearPending();
   endDelay = -1;
   messages.hide();
   endScreen.hide();
   controller.setBlockerSuppressed(false);
});
endScreen.onRestart = () => {
   game.restart();
   controller.lock();
};
if (CONFIG.debug.exposeGlobals) Object.assign(window.__t3, { health, endScreen, spawn: castle.spawnPosition });

const eye = new THREE.Vector3();
let frameTime = 1 / 60;
const lastEye = body.getEyePosition(new THREE.Vector3());

start((dt) => {
   if (game.state === GameState.LOADING || game.state === GameState.READY) return null;

   if (input.consumeCameraToggle()) {
      cameras.toggle();
      const inFirstPerson = cameras.mode === CameraMode.FIRST_PERSON;
      crosshair.setVisible(inFirstPerson);
      weapon.setVisible(inFirstPerson);
      shield.setVisible(inFirstPerson);
      setOverlay(inFirstPerson);
      cameraFx.reset();
      audio.setCamera(cameras.activeCamera);
   }

   const shots = input.consumeShots();
   const jump = input.consumeJump();

   if (cameras.mode === CameraMode.FIRST_PERSON) {
      const desiredMove = controller.update(dt);

      if (jump && controller.isLocked) body.requestJump();
      body.update(dt, desiredMove);
      if (body.position.y < drownY) {
         fade.flash(() => {
            body.teleport(castle.spawnPosition);
            controller.resetMotion();
            cameraFx.reset();
         });
      }
      body.getEyePosition(eye);
      const speed = dt > 0 ? Math.hypot(eye.x - lastEye.x, eye.z - lastEye.z) / dt : 0;
      lastEye.copy(eye);
      eye.y += cameraFx.update(dt, { sprintBlend: controller.sprintBlend, speed, onGround: body.onGround });
      firstPersonCamera.position.copy(eye);

      if (controller.isLocked && shots > 0 && loadout.canFire && bolts.fire(firstPersonCamera)) {
         crosshair.pulse();
         events.emit('player:fire');
      }
   }

   if (input.consumeDayNightToggle()) dayNight.toggle();
   dayNight.update(dt);
   castle.water.material.uniforms.time.value += dt * CONFIG.water.speed;
   torches.update(dt, dayNight.nightFactor);
   game.setPaused(cameras.mode === CameraMode.FIRST_PERSON && !controller.isLocked);
   const paused = !game.worldRunning;
   game.tick(dt);
   audio.setPaused(game.state === GameState.PAUSED);
   if (input.consumeMusicToggle()) audio.toggleMusic();
   body.getEyePosition(playerTarget.eye);
   enemies.update(paused ? 0 : dt, cameras.activeCamera, playerTarget);
   if (input.consumeKeysToggle()) keys.toggleCheat();
   keys.update(dt, body.position);
   pedestals.update(dt, body.getEyePosition(eye));
   if (game.worldRunning && pedestals.isPortalOpen && pedestals.isInsideWell(body.position)) {
      pedestals.closePortal();
      game.win();
      endDelay = CONFIG.portal.victory.screenDelay;
   }
   messages.update(dt);
   if (endDelay > 0) {
      endDelay -= dt;
      if (endDelay <= 0) showEnd('won');
   }
   if (input.consumeInvincibleToggle() && game.worldRunning) health.toggleInvincible();
   healthBar.update(dt, { fraction: health.displayFraction, visible: game.inMatch && cameras.mode === CameraMode.FIRST_PERSON, invincible: health.invincible });
   loadout.update(dt, input.shieldHeld && controller.isLocked && cameras.mode === CameraMode.FIRST_PERSON);
   weapon.update(dt);
   bolts.update(dt);
   crosshair.setReady(weapon.loaded);
   doorSystem.update(dt, body.position);

   const active = cameras.update();

   frameTime += (dt - frameTime) * CONFIG.debug.fpsSmoothing;
   hud.set({
      fps: frameTime > 0 ? Math.round(1 / frameTime) : '-',
      desenhos: renderer.info.render.calls,
      hora: dayNight.label,
      camera: cameras.mode,
      pos: body.position.toArray().map((v) => v.toFixed(1)).join(', '),
      chao: body.onGround ? 'sim' : 'nao',
      dardos: bolts.activeCount,
      cuspes: enemies.projectiles.activeCount,
      escudo: loadout.isShieldActive ? 'levantado' : (loadout.raise > 0 ? 'trocando' : 'guardado'),
      vida: `${Math.round(health.value)}${health.invincible ? ' (G)' : ''}`,
      estado: game.state,
      chaves: `${keys.carriedCount} na mao, ${keys.placedCount} nos pedestais${keys.cheatActive ? ' (K)' : ''}`
   });

   input.endFrame();
   return active;
});

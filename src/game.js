/** Сборка игры: сцена, запуск/перезапуск, главный цикл, пролог и отладочный API. */
import * as THREE from 'three';
import { S } from './state.js';
import { EVENTS, MAX_TIME_NORMAL, MAX_TIME_QUICK, ROOM_LIGHTING } from './config.js';
import { gameSettings, applyGraphicsQuality, applyAudioSettings } from './settings.js';
import { t } from './i18n.js';
import {
    initAudio, stopAllAudio, playDoorSound, playDoorCloseSound, ensureAudioContext,
} from './audio.js';
import { buildRoom, updateClockTexture, updateDust } from './world/room.js';
import { buildIntroCorridor, setCorridorLightFactor } from './world/corridor.js';
import { animateDoorTo, updateDoorAnim, setDoorGlow } from './world/door.js';
import { animateMonster, resetMonsterPose } from './world/monster.js';
import {
    bindControls, updatePlayer, resetControlsState, checkOrientation, resumeGame,
    toggleBedHide, toggleWardrobeHide, handleInteraction, setPaused, safeRequestPointerLock,
} from './player/controls.js';
import { triggerRandomEvent, updateEvents, forceEvent, endEvent } from './events.js';
import { triggerGameOver, triggerWin, resetEndScreens } from './gameover.js';
import {
    initHUD, updateHUD, showDoorCountdown, setEventHint, updateDoorCountdownPosition, setHudVisible,
} from './hud.js';
import { initUI, showScreen, requestFullscreen } from './ui.js';

const clock = new THREE.Clock();

function formatTime(seconds) {
    const max = getMaxTime();
    const gameHours = (seconds / max) * 6;
    const h = Math.floor(gameHours);
    const m = Math.floor((gameHours - h) * 60);
    return `0${h}:${m < 10 ? '0' : ''}${m}`;
}

export function getMaxTime() {
    return S.quickPlayMode ? MAX_TIME_QUICK : MAX_TIME_NORMAL;
}

function initPostProcessing() {
    S.renderTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight);
    S.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    S.postScene = new THREE.Scene();

    const vertex = `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = vec4(position, 1.0);
        }
    `;
    const fragment = `
        uniform sampler2D tDiffuse;
        uniform float time;
        uniform float vfxEnabled;
        varying vec2 vUv;

        float rand(vec2 co){
            return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
        }

        void main() {
            vec2 uv = vUv;
            float caOffset = 0.0018 * vfxEnabled;
            float r = texture2D(tDiffuse, uv + vec2(caOffset, 0.0)).r;
            float g = texture2D(tDiffuse, uv).g;
            float b = texture2D(tDiffuse, uv - vec2(caOffset, 0.0)).b;
            vec3 color = vec3(r, g, b);

            // Сцена рендерится в линейном пространстве; переводим в sRGB,
            // иначе картинка получается неестественно тёмной (как было в r128 по умолчанию).
            vec3 srgb = linearToOutputTexel(vec4(color, 1.0)).rgb;

            // Мягкая виньетка (уже в экранном пространстве)
            float dist = distance(uv, vec2(0.5));
            srgb *= smoothstep(1.0, 0.32, dist);

            // Грязноватый зеленовато-жёлтый тон
            srgb *= vec3(0.92, 0.96, 0.86);

            // Лёгкое зерно VHS — в экранном пространстве, чтобы не «съедало» тени
            float noise = (rand(uv + time) - 0.5) * 0.075 * vfxEnabled;
            srgb += vec3(noise);

            // Лёгкие горизонтальные полосы VHS
            float scan = sin(uv.y * 900.0 + time * 2.0) * 0.012 * vfxEnabled;
            srgb -= vec3(scan);

            gl_FragColor = vec4(clamp(srgb, 0.0, 1.0), 1.0);
        }
    `;
    S.postMaterial = new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: {
            tDiffuse: { value: S.renderTarget.texture },
            time: { value: 0 },
            vfxEnabled: { value: gameSettings.vfx === false ? 0.0 : 1.0 },
        },
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), S.postMaterial);
    S.postScene.add(quad);
}

function disposeWorld() {
    if (!S.scene) return;
    S.scene.traverse(obj => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach(mat => {
                for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'alphaMap']) {
                    if (mat[key]) { try { mat[key].dispose(); } catch (e) {} }
                }
                mat.dispose();
            });
        }
    });
    if (S.renderTarget) { S.renderTarget.dispose(); S.renderTarget = null; }
    if (S.postMaterial) { S.postMaterial.dispose(); S.postMaterial = null; }
}

function init3D() {
    S.scene = new THREE.Scene();
    S.scene.background = new THREE.Color(0x030303);
    S.scene.fog = new THREE.FogExp2(0x040404, 0.021);

    S.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 120);
    S.camera.position.set(35, 5, 3);

    S.renderer = new THREE.WebGLRenderer({
        antialias: gameSettings.quality !== 'low',
        powerPreference: 'high-performance',
    });
    // sRGB-вывод: без этого тёмные сцены уходили в почти чёрный цвет.
    // Для пост-обработки сцена пишется в линейный render target (см. initPostProcessing).
    S.renderer.outputEncoding = THREE.sRGBEncoding;
    S.renderer.setSize(window.innerWidth, window.innerHeight);
    S.renderer.shadowMap.enabled = true;
    S.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    S.renderer.domElement.id = 'game-canvas';
    document.body.appendChild(S.renderer.domElement);

    initPostProcessing();

    buildRoom();
    buildIntroCorridor();

    S.introActive = true;
    S.yaw = Math.PI / 2;
    S.pitch = 0;
    S.camera.rotation.set(S.pitch, S.yaw, 0, 'YXZ');
    setCorridorLightFactor(1);
    S.clockText = '';
    updateClockTexture('00:00');

    window.addEventListener('resize', onWindowResize, false);
}

function onWindowResize() {
    if (!S.camera || !S.renderer) return;
    S.camera.aspect = window.innerWidth / window.innerHeight;
    S.camera.updateProjectionMatrix();
    S.renderer.setSize(window.innerWidth, window.innerHeight);
    if (S.renderTarget) S.renderTarget.setSize(window.innerWidth, window.innerHeight);
}

export function startGame() {
    showScreen(null);
    const startScreen = document.getElementById('start-screen');
    if (startScreen) startScreen.style.display = 'none';

    try {
        requestFullscreen();
        ensureAudioContext();
        initAudio();
        applyAudioSettings();

        if (S.renderer) {
            try {
                document.body.removeChild(S.renderer.domElement);
                disposeWorld();
                S.renderer.dispose();
            } catch (e) {}
        }

        S.gameTimeSeconds = 0;
        S.currentEvent = EVENTS.NONE;
        S.lastEvent = EVENTS.NONE;
        S.isPaused = false;
        S.monsterState = 'idle';
        S.monsterPath = [];
        S.monsterTarget = null;
        S.doorAnim = null;
        S.doorOpening = false;
        S.doorOpenAmount = 0;
        S.quickPlayMode = gameSettings.quickPlay;
        resetControlsState();
        resetEndScreens();

        init3D();
        initHUD();
        applyGraphicsQuality();

        S.nextEventTriggerTime = S.quickPlayMode ? 12 : 45;
        S.gameActive = true;
        document.body.classList.add('game-active');
        setHudVisible(true);
        showDoorCountdown(0);
        setEventHint('');

        clock.start();
        if (!S.isTouchDevice) safeRequestPointerLock();
        checkOrientation();
        if (!S.animateRunning) {
            S.animateRunning = true;
            animate();
        }
    } catch (err) {
        console.error('Ошибка запуска игры:', err);
        showScreen('start-screen');
        setHudVisible(false);
    }
}

export function resetGame() {
    resetEndScreens();

    S.gameTimeSeconds = 0;
    S.currentEvent = EVENTS.NONE;
    S.lastEvent = EVENTS.NONE;
    S.isPaused = false;
    S.eventTimer = 0;
    S.eventSubTimer = 0;
    S.quickPlayMode = gameSettings.quickPlay;
    S.nextEventTriggerTime = S.quickPlayMode ? 12 : 45;
    S.monsterState = 'idle';
    S.monsterPath = [];
    S.monsterTarget = null;
    S.doorAnim = null;
    S.doorOpening = false;
    S.doorOpenAmount = 0;
    if (S.doorGroup) S.doorGroup.rotation.y = 0;
    setDoorGlow(0);
    showDoorCountdown(0);
    setEventHint('');

    resetControlsState();

    // Сброс игрока — снова в коридор пролога
    S.introActive = true;
    S.pitch = 0;
    S.yaw = Math.PI / 2;
    if (S.camera) {
        S.camera.position.set(35, 5, 3);
        S.camera.rotation.set(S.pitch, S.yaw, 0, 'YXZ');
    }
    const fade = document.getElementById('screen-fade');
    if (fade) fade.style.opacity = '0';

    // Сброс сцены
    if (S.tvScreenMat) S.tvScreenMat.color.setHex(0x000000);
    if (S.tvLight) S.tvLight.intensity = 0;
    if (S.mainLight) { S.mainLight.color.setHex(0xffdfa0); S.mainLight.intensity = ROOM_LIGHTING.main; }
    if (S.ambientLight) { S.ambientLight.color.setHex(0x404050); S.ambientLight.intensity = ROOM_LIGHTING.ambient; }
    if (S.windowLight) S.windowLight.intensity = ROOM_LIGHTING.window;
    if (S.roomLampBulb) S.roomLampBulb.emissiveIntensity = ROOM_LIGHTING.bulb;
    if (S.scene) S.scene.fog.color.setHex(0x040404);
    if (S.monster) { S.monster.visible = false; resetMonsterPose(); }
    if (S.fuseboxMesh && S.fuseboxMesh.userData.switchObj) {
        S.fuseboxMesh.userData.switchObj.rotation.x = Math.PI / 4;
    }
    if (S.fuseboxMesh && S.fuseboxMesh.userData.markerLight) {
        S.fuseboxMesh.userData.markerLight.intensity = 0.3;
    }
    setCorridorLightFactor(1);
    S.clockText = '';
    updateClockTexture('00:00');

    // Сброс UI укрытий
    document.getElementById('hide-view-bed').style.display = 'none';
    document.getElementById('hide-view-wardrobe').style.display = 'none';
    document.getElementById('pause-screen').style.display = 'none';
    document.getElementById('note-ui').style.display = 'none';

    // Аудио заново
    stopAllAudio();
    initAudio();
    applyAudioSettings();

    S.gameActive = true;
    S.isPaused = false;
    document.body.classList.add('game-active');
    setHudVisible(true);
    S.gameTimeSeconds = 0;
    updateHUD(formatTime(0));

    if (!S.isTouchDevice) safeRequestPointerLock();
    checkOrientation();
    if (!document.fullscreenElement && !document.webkitFullscreenElement) requestFullscreen();
    if (!S.animateRunning) {
        S.animateRunning = true;
        animate();
    }
}

export function exitToMenu() {
    S.gameActive = false;
    S.isPaused = false;
    S.isHidden = false;
    S.isHidingUnderBed = false;
    S.isHidingInWardrobe = false;
    document.body.classList.remove('game-active');
    if (document.pointerLockElement) document.exitPointerLock();
    stopAllAudio();
    setHudVisible(false);
    setDoorGlow(0);
    showDoorCountdown(0);
    setEventHint('');

    document.getElementById('pause-screen').style.display = 'none';
    document.getElementById('game-over-screen').style.display = 'none';
    document.getElementById('win-screen').style.display = 'none';
    document.getElementById('hide-view-bed').style.display = 'none';
    document.getElementById('hide-view-wardrobe').style.display = 'none';
    document.getElementById('note-ui').style.display = 'none';
    const fade = document.getElementById('screen-fade');
    if (fade) fade.style.opacity = '0';
    document.getElementById('start-screen').style.display = 'flex';

    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

/** Пролог: открыть дверь, затемнить экран, перенести в комнату, закрыть дверь */
export function openDoorAndEnter() {
    if (S.doorOpening || !S.introActive || !S.gameActive) return;
    S.doorOpening = true;
    playDoorSound();
    animateDoorTo(Math.PI * 0.62, 1.0);

    setTimeout(() => {
        if (!S.gameActive || !S.introActive) return;
        const fade = document.getElementById('screen-fade');
        fade.style.transition = 'opacity 0.55s';
        fade.style.opacity = '1';

        setTimeout(() => {
            if (!S.gameActive) return;
            S.introActive = false;
            if (S.camera) {
                S.camera.position.set(4, 5, 3);
                S.yaw = Math.PI / 2;
                S.pitch = 0;
                S.camera.rotation.set(S.pitch, S.yaw, 0, 'YXZ');
            }
            // Дверь за спиной закрывается; коридорный свет гаснет, чтобы не текло в комнату
            if (S.doorGroup) S.doorGroup.rotation.y = 0;
            S.doorOpenAmount = 0;
            S.doorAnim = null;
            setCorridorLightFactor(0.04);
            setTimeout(() => { fade.style.opacity = '0'; }, 220);
        }, 560);
    }, 1150);
}

function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.05);

    if (S.gameActive && !S.isPaused) {
        updateDoorAnim(delta);

        if (!S.introActive) {
            S.gameTimeSeconds += delta;
            updateClockTexture(formatTime(S.gameTimeSeconds));
            updateHUD(formatTime(S.gameTimeSeconds));

            if (S.gameTimeSeconds >= getMaxTime()) {
                triggerWin();
                return;
            }
            if (S.gameTimeSeconds >= S.nextEventTriggerTime && S.currentEvent === EVENTS.NONE) {
                triggerRandomEvent();
            }
            updateEvents(delta);
        }

        updatePlayer(delta);
        animateMonster(delta);
        updateDoorCountdownPosition();
        if (gameSettings.quality !== 'low') updateDust(delta);
    }

    if (gameSettings.shaders) {
        S.renderer.setRenderTarget(S.renderTarget);
        S.renderer.render(S.scene, S.camera);
        S.renderer.setRenderTarget(null);
        S.postMaterial.uniforms.time.value += delta;
        S.postMaterial.uniforms.vfxEnabled.value = gameSettings.vfx ? 1.0 : 0.0;
        S.renderer.render(S.postScene, S.postCamera);
    } else {
        S.renderer.setRenderTarget(null);
        S.renderer.render(S.scene, S.camera);
    }
}

/** Отладочный API для скриншотов и тестов (не влияет на обычную игру) */
function setupDebugApi() {
    window.__ARENDA__ = {
        get state() { return S; },
        startGame,
        resetGame,
        exitToMenu,
        openDoorAndEnter,
        forceEvent,
        endEvent,
        pause(paused) { setPaused(!!paused, false); },
        enterRoom() {
            S.introActive = false;
            S.doorOpening = false;
            if (S.camera) {
                S.camera.position.set(4, 5, 3);
                S.yaw = Math.PI / 2;
                S.pitch = 0;
                S.camera.rotation.set(S.pitch, S.yaw, 0, 'YXZ');
            }
            if (S.doorGroup) S.doorGroup.rotation.y = 0;
            S.doorOpenAmount = 0;
            setCorridorLightFactor(0.04);
        },
        teleport(x, z, yaw = S.yaw, pitch = S.pitch) {
            if (!S.camera) return;
            S.camera.position.set(x, 5, z);
            S.yaw = yaw;
            S.pitch = pitch;
            S.camera.rotation.set(pitch, yaw, 0, 'YXZ');
        },
        lookAt(x, y, z) {
            if (!S.camera) return;
            const dx = x - S.camera.position.x;
            const dy = y - S.camera.position.y;
            const dz = z - S.camera.position.z;
            S.yaw = Math.atan2(-dx, -dz);
            S.pitch = Math.atan2(dy, Math.hypot(dx, dz));
            S.camera.rotation.set(S.pitch, S.yaw, 0, 'YXZ');
        },
        hide(where) {
            if (!S.gameActive || S.isPaused) return;
            if (where === 'bed' && !S.isHidingUnderBed) toggleBedHide();
            else if (where === 'wardrobe' && !S.isHidingInWardrobe) toggleWardrobeHide();
        },
        toggleBed: toggleBedHide,
        toggleWardrobe: toggleWardrobeHide,
        unhide() {
            if (S.isHidingUnderBed) toggleBedHide();
            else if (S.isHidingInWardrobe) toggleWardrobeHide();
        },
        /** Принудительное взаимодействие (для автотестов): без клика/pointer lock. */
        interact(type) {
            const objects = {
                door: S.doorHitbox,
                bed: S.bedHitbox,
                wardrobe: S.wardHitbox,
                fusebox: S.fuseboxMesh,
                note: S.noteMesh,
            };
            const obj = objects[type];
            if (obj) handleInteraction(obj);
        },
        setCorridorFactor(factor) { setCorridorLightFactor(factor); },
        setTime(seconds) {
            S.gameTimeSeconds = seconds;
            updateClockTexture(formatTime(seconds));
            updateHUD(formatTime(seconds));
        },
        setDoorGlow(v) { setDoorGlow(v); },
        setDoorAngle(a) { if (S.doorGroup) S.doorGroup.rotation.y = a; },
        gameOver: triggerGameOver,
        win: triggerWin,
        resumeGame,
        events: EVENTS,
    };
}

// --- Инициализация при загрузке страницы ---
function boot() {
    bindControls();
    initUI({ startGame, resetGame, exitToMenu });
    initHUD();
    S.onDoor = openDoorAndEnter;
    setupDebugApi();

    // На случай если Tektur не загрузился — шрифт уже имеет fallback в CSS
    if (S.isTouchDevice) document.body.classList.add('touch-device');
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
} else {
    boot();
}

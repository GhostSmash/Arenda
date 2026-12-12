/** РЈРїСЂР°РІР»РµРЅРёРµ: РџРљ (WASD + РјС‹С€СЊ + pointer lock) Рё РјРѕР±РёР»РєРё (РґР¶РѕР№СЃС‚РёРє + СЃРІР°Р№Рї + РєРЅРѕРїРєРё).
 *  Р—РґРµСЃСЊ Р¶Рµ РєРѕР»Р»РёР·РёРё, РІР·Р°РёРјРѕРґРµР№СЃС‚РІРёРµ, РїР°СѓР·Р° Рё СѓРєСЂС‹С‚РёСЏ. */
import * as THREE from 'three';
import { S } from '../state.js';
import { EVENTS, PLAYER_RADIUS, ROOM } from '../config.js';
import { t } from '../i18n.js';
import { endEvent } from '../events.js';
import {
    playSwitchSound, suspendAudio, resumeAudio, ensureAudioContext,
} from '../audio.js';

const raycaster = new THREE.Raycaster();
const centerVector = new THREE.Vector2(0, 0);
let hoveredObject = null;

const WARDROBE_BASE = new THREE.Vector3(8.15, 4, -8);
const BED_BASE = new THREE.Vector3(-8, 0.32, 7);
// Под кроватью камера зафиксирована и смотрит в комнату — на дверь и место, откуда
// появляется монстр. Иначе игрок после клика по кровати смотрел бы в её же каркас.
const BED_VIEW_YAW = -1.0;

export function bindControls() {
    if (S.controlsBound) return;
    S.controlsBound = true;
    S.isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) ||
        (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    if (S.isTouchDevice) document.body.classList.add('touch-device');

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    if (S.isTouchDevice) setupTouchControls();

    const rotateScreen = document.getElementById('rotate-screen');
    if (rotateScreen) {
        // РµСЃР»Рё РѕСЂРёРµРЅС‚Р°С†РёСЏ РїРѕСЂС‚СЂРµС‚РЅР°СЏ вЂ” СЌРєСЂР°РЅ РїРѕРІРѕСЂРѕС‚Р° РїРѕСЏРІРёС‚СЃСЏ СЃСЂР°Р·Сѓ
        checkOrientation();
    }
}

function applyLook(dx, dy, touchFactor = 1) {
    const sens = 0.002 * touchFactor;
    if (S.isHidingUnderBed) {
        // Обзор из-под кровати зафиксирован правилами события: только небольшие
        // повороты в шкафу, под кроватью — статичная камера.
        S.pitch = 0;
    } else if (S.isHidingInWardrobe) {
        S.yaw -= dx * sens;
        S.pitch -= dy * sens;
        const baseYaw = Math.PI / 2;
        S.yaw = Math.max(baseYaw - 0.7, Math.min(baseYaw + 0.7, S.yaw));
        S.pitch = Math.max(-0.4, Math.min(0.4, S.pitch));
    } else {
        S.yaw -= dx * sens;
        S.pitch -= dy * sens;
        S.pitch = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, S.pitch));
    }
    if (S.camera) S.camera.rotation.set(S.pitch, S.yaw, 0, 'YXZ');
}

function onMouseMove(e) {
    if (!S.gameActive || S.isPaused) return;
    if (document.pointerLockElement !== document.body) return;
    applyLook(e.movementX, e.movementY, 1);
}

function onKeyDown(e) {
    if (e.key === 'Escape') {
        // Р’ РјРµРЅСЋ/РЅР° СЌРєСЂР°РЅР°С… РїР°СѓР·Р° РЅРµ РґРѕР»Р¶РЅР° РѕС‚РєСЂС‹РІР°С‚СЊСЃСЏ вЂ” pointer lock С‚СѓС‚ РЅРё РїСЂРё С‡С‘Рј
        return;
    }
    const key = e.key.toLowerCase();
    if (key === 'w' || key === 'С†') S.moveState.w = true;
    if (key === 'a' || key === 'С„') S.moveState.a = true;
    if (key === 's' || key === 'С‹') S.moveState.s = true;
    if (key === 'd' || key === 'РІ') S.moveState.d = true;
}

function onKeyUp(e) {
    const key = e.key.toLowerCase();
    if (key === 'w' || key === 'С†') S.moveState.w = false;
    if (key === 'a' || key === 'С„') S.moveState.a = false;
    if (key === 's' || key === 'С‹') S.moveState.s = false;
    if (key === 'd' || key === 'РІ') S.moveState.d = false;
}

function onMouseDown(e) {
    if (e.button !== 0) return;

    const noteUI = document.getElementById('note-ui');
    if (noteUI.style.display === 'block') {
        noteUI.style.display = 'none';
        return;
    }

    if (!S.gameActive || S.isPaused) return;

    if (!S.isTouchDevice && document.pointerLockElement !== document.body) {
        safeRequestPointerLock();
        return;
    }

    if (S.isHidden) {
        if (S.isHidingUnderBed) toggleBedHide();
        else if (S.isHidingInWardrobe) toggleWardrobeHide();
        return;
    }

    if (hoveredObject) handleInteraction(hoveredObject);
}

function onPointerLockChange() {
    if (!S.gameActive) return;
    if (document.pointerLockElement === document.body) {
        setPaused(false, true);
    } else {
        // РќР° С‚Р°С‡-СѓСЃС‚СЂРѕР№СЃС‚РІР°С… pointer lock РЅРµ РёСЃРїРѕР»СЊР·СѓРµС‚СЃСЏ вЂ” РЅРµ СЃС‚Р°РІРёРј РїР°СѓР·Сѓ
        if (!S.isTouchDevice) setPaused(true, false);
    }
}

export function setPaused(paused, fromResume) {
    const wasPaused = S.isPaused;
    S.isPaused = paused;
    const pauseScreen = document.getElementById('pause-screen');
    if (paused) {
        // Пока открыто меню паузы, курсор должен быть свободен — иначе клики
        // уходят в захваченный canvas и кнопки меню невозможно нажать.
        if (document.pointerLockElement) document.exitPointerLock();
        if (pauseScreen) pauseScreen.style.display = 'flex';
        if (!wasPaused) suspendAudio();
    } else {
        if (pauseScreen) pauseScreen.style.display = 'none';
        resumeAudio();
        restoreHideOverlays();
    }
    void fromResume;
}

function restoreHideOverlays() {
    const bedUI = document.getElementById('hide-view-bed');
    const wardrobeUI = document.getElementById('hide-view-wardrobe');
    if (bedUI) bedUI.style.display = S.isHidingUnderBed ? 'block' : 'none';
    if (wardrobeUI) wardrobeUI.style.display = S.isHidingInWardrobe ? 'block' : 'none';
}

/** Безопасный pointer lock: браузер может отклонить запрос без жеста
 *  пользователя (например, после автоматического рестарта/теста). */
export function safeRequestPointerLock() {
    if (S.isTouchDevice || document.pointerLockElement === document.body) return;
    try {
        const p = document.body.requestPointerLock();
        if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (_) {
        /* отказ без жеста — не ошибка игры */
    }
}

export function resumeGame() {
    if (!S.gameActive) return;
    if (S.isTouchDevice) {
        setPaused(false, true);
    } else {
        safeRequestPointerLock();
        // Если браузер не дал pointer lock — оставляем экран паузы,
        // пользователь попробует ещё раз.
        setTimeout(() => {
            if (document.pointerLockElement !== document.body) {
                setPaused(true, false);
            }
        }, 400);
    }
}

/** РђРІС‚РѕРјР°С‚РёС‡РµСЃРєР°СЏ РїР°СѓР·Р° РїСЂРё РїРѕС‚РµСЂРµ С„РѕРєСѓСЃР° РѕРєРЅР° (РЅР° РџРљ) */
window.addEventListener('blur', () => {
    if (S.gameActive && !S.isPaused && !S.isTouchDevice) {
        if (document.pointerLockElement !== document.body) setPaused(true, false);
    }
});

/** ==========================================
 * РЎР•РќРЎРћР РќРћР• РЈРџР РђР’Р›Р•РќРР•
 * ========================================== */
function setupTouchControls() {
    const joystickZone = document.getElementById('joystick-zone');
    const joystickBase = document.getElementById('joystick-base');
    const joystickStick = document.getElementById('joystick-stick');
    const btnAction = document.getElementById('btn-touch-action');
    const btnPause = document.getElementById('btn-touch-pause');
    const noteUI = document.getElementById('note-ui');

    const maxStickDist = 45;
    let baseX = 0, baseY = 0;

    joystickZone.addEventListener('touchstart', (e) => {
        if (S.joystickTouchId !== null) return;
        const touch = e.changedTouches[0];
        S.joystickTouchId = touch.identifier;
        baseX = touch.clientX;
        baseY = touch.clientY;
        joystickBase.style.left = (baseX - 65) + 'px';
        joystickBase.style.top = (baseY - 65) + 'px';
        joystickBase.classList.add('active');
        joystickStick.style.transform = 'translate(-50%, -50%)';
    }, { passive: true });

    joystickZone.addEventListener('touchmove', (e) => {
        for (const touch of e.changedTouches) {
            if (touch.identifier !== S.joystickTouchId) continue;
            const dx = touch.clientX - baseX;
            const dy = touch.clientY - baseY;
            const dist = Math.min(Math.hypot(dx, dy), maxStickDist);
            const angle = Math.atan2(dy, dx);
            const clampedX = Math.cos(angle) * dist;
            const clampedY = Math.sin(angle) * dist;
            joystickStick.style.transform = `translate(calc(-50% + ${clampedX}px), calc(-50% + ${clampedY}px))`;
            S.joystickVec.x = clampedX / maxStickDist;
            S.joystickVec.y = clampedY / maxStickDist;
        }
    }, { passive: true });

    function releaseJoystick(e) {
        for (const touch of e.changedTouches) {
            if (touch.identifier !== S.joystickTouchId) continue;
            S.joystickTouchId = null;
            S.joystickVec.x = 0;
            S.joystickVec.y = 0;
            joystickBase.classList.remove('active');
        }
    }
    joystickZone.addEventListener('touchend', releaseJoystick, { passive: true });
    joystickZone.addEventListener('touchcancel', releaseJoystick, { passive: true });

    // РЎРІР°Р№Рї-РІР·РіР»СЏРґ СЃРїСЂР°РІР°
    document.addEventListener('touchstart', (e) => {
        for (const touch of e.changedTouches) {
            if (touch.clientX < window.innerWidth * 0.45) continue;
            if (S.lookTouchId !== null) continue;
            S.lookTouchId = touch.identifier;
            S.lastLookX = touch.clientX;
            S.lastLookY = touch.clientY;
        }
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
        if (!S.gameActive || S.isPaused) return;
        for (const touch of e.changedTouches) {
            if (touch.identifier !== S.lookTouchId) continue;
            const dx = touch.clientX - S.lastLookX;
            const dy = touch.clientY - S.lastLookY;
            S.lastLookX = touch.clientX;
            S.lastLookY = touch.clientY;
            applyLook(dx, dy, 3.2);
        }
    }, { passive: true });

    function releaseLook(e) {
        for (const touch of e.changedTouches) {
            if (touch.identifier === S.lookTouchId) S.lookTouchId = null;
        }
    }
    document.addEventListener('touchend', releaseLook, { passive: true });
    document.addEventListener('touchcancel', releaseLook, { passive: true });

    btnAction.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (noteUI.style.display === 'block') {
            noteUI.style.display = 'none';
            return;
        }
        if (!S.gameActive || S.isPaused) return;
        if (S.isHidden) {
            if (S.isHidingUnderBed) toggleBedHide();
            else if (S.isHidingInWardrobe) toggleWardrobeHide();
            return;
        }
        if (hoveredObject) handleInteraction(hoveredObject);
    }, { passive: false });

    noteUI.addEventListener('touchstart', () => {
        noteUI.style.display = 'none';
    }, { passive: true });

    btnPause.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (!S.gameActive) return;
        setPaused(!S.isPaused, false);
    }, { passive: false });
}

/** ==========================================
 * РћР РР•РќРўРђР¦РРЇ Р­РљР РђРќРђ
 * ========================================== */
export function checkOrientation() {
    if (!S.isTouchDevice) return;
    const rotateScreen = document.getElementById('rotate-screen');
    if (!rotateScreen) return;
    const isPortrait = window.innerHeight > window.innerWidth;

    if (isPortrait) {
        rotateScreen.classList.add('orientation-portrait');
        rotateScreen.style.display = 'flex';
        if (S.gameActive && !S.isPaused) {
            S.orientationPause = true;
            setPaused(true, false);
        }
    } else {
        rotateScreen.classList.remove('orientation-portrait');
        rotateScreen.style.display = 'none';
    }
}

/** ==========================================
 * РљРћР›Р›РР—РР
 * ========================================== */
export function checkCollision(pos) {
    const pr = PLAYER_RADIUS;

    if (S.introActive) {
        if (pos.z < 0.5 + pr || pos.z > 5.5 - pr) return true;
        if (pos.x > 40 - pr) return true;
        if (pos.x < 10 + pr) {
            if (S.doorOpenAmount < 0.35) return true;
        }
        return false;
    }

    if (pos.x < -9.9 + pr) return true;
    if (pos.z < -9 + pr || pos.z > 9 - pr) return true;
    // Р”РІРµСЂСЊ РІ РєРѕРјРЅР°С‚Рµ РІСЃРµРіРґР° Р·Р°РєСЂС‹С‚Р° РґР»СЏ РёРіСЂРѕРєР° вЂ” РІС‹Р№С‚Рё РЅР°СЂСѓР¶Сѓ РЅРµР»СЊР·СЏ
    if (pos.x > 9.9 - pr) return true;

    // Р©РёС‚РѕРє
    if (pos.x > -1.0 - pr && pos.x < 1.0 + pr && pos.z > 9.4 - pr && pos.z < 9.85 + pr) return true;
    // РЁРєР°С„
    if (pos.x > 8 - 1.5 - pr && pos.x < 8 + 1.5 + pr && pos.z > -8 - 1.5 - pr && pos.z < -8 + 1.5 + pr) return true;
    // РўР’-С‚СѓРјР±Р°
    if (pos.x > -2.0 - pr && pos.x < 2.0 + pr && pos.z > -10 - pr && pos.z < -8 + pr) return true;
    // РЎС‚РѕР»
    if (pos.x > -8 - 1.05 - pr && pos.x < -8 + 1.05 + pr && pos.z > -8 - 1.05 - pr && pos.z < -8 + 1.05 + pr) return true;
    // РЎС‚СѓР»
    if (pos.x > -8 - 0.55 - pr && pos.x < -8 + 0.55 + pr && pos.z > -5.9 - 0.55 - pr && pos.z < -5.9 + 0.55 + pr) return true;
    // РљСЂРѕРІР°С‚СЊ (С‚РѕР»СЊРєРѕ РµСЃР»Рё РЅРµ РїСЂСЏС‡РµРјСЃСЏ РїРѕРґ РЅРµР№)
    if (!S.isHidingUnderBed && pos.x > -8 - 1.4 - pr && pos.x < -8 + 1.4 + pr && pos.z > 7 - 2.2 - pr && pos.z < 7 + 2.2 + pr) return true;

    return false;
}

/** ==========================================
 * Р’Р—РђРРњРћР”Р•Р™РЎРўР’РР•
 * ========================================== */
export function handleInteraction(obj) {
    const type = obj.userData.type;
    if (type === 'door') {
        if (S.onDoor) S.onDoor();
    } else if (type === 'note') {
        document.getElementById('note-ui').style.display = 'block';
    } else if (type === 'wardrobe') {
        toggleWardrobeHide();
    } else if (type === 'bed') {
        toggleBedHide();
    } else if (type === 'fusebox') {
        if (S.currentEvent === EVENTS.FUSE && S.monsterState === 'fuse_walking') {
            playSwitchSound();
            if (obj.userData.switchObj) obj.userData.switchObj.rotation.x = Math.PI / 4;
            endEvent();
        } else {
            playSwitchSound();
        }
    }
}

/** ==========================================
 * УКРЫТИЯ
 * ========================================== */
function clearInteractionHint() {
    const hint = document.getElementById('interaction-hint');
    if (hint) hint.style.display = 'none';
}

export function toggleBedHide() {
    if (S.isHidingInWardrobe) return;
    const bedUI = document.getElementById('hide-view-bed');
    if (S.isHidingUnderBed) {
        S.isHidingUnderBed = false;
        S.isHidden = false;
        bedUI.style.display = 'none';
        if (S.preHidePosition) {
            S.camera.position.copy(S.preHidePosition);
            S.yaw = S.preHideRotation.yaw;
            S.pitch = S.preHideRotation.pitch;
            S.camera.rotation.set(S.pitch, S.yaw, 0, 'YXZ');
        }
    } else {
        S.preHidePosition = S.camera.position.clone();
        S.preHideRotation = { yaw: S.yaw, pitch: S.pitch };
        S.isHidingUnderBed = true;
        S.isHidden = true;
        clearInteractionHint();
        S.camera.position.copy(BED_BASE);
        S.yaw = BED_VIEW_YAW;
        S.pitch = 0;
        S.camera.rotation.set(S.pitch, S.yaw, 0, 'YXZ');
        bedUI.style.display = 'block';
    }
}

export function toggleWardrobeHide() {
    if (S.isHidingUnderBed) return;
    const wardrobeUI = document.getElementById('hide-view-wardrobe');
    if (S.isHidingInWardrobe) {
        S.isHidingInWardrobe = false;
        S.isHidden = false;
        wardrobeUI.style.display = 'none';
        if (S.preHidePosition) {
            S.camera.position.copy(S.preHidePosition);
            S.yaw = S.preHideRotation.yaw;
            S.pitch = S.preHideRotation.pitch;
            S.camera.rotation.set(S.pitch, S.yaw, 0, 'YXZ');
        }
    } else {
        S.preHidePosition = S.camera.position.clone();
        S.preHideRotation = { yaw: S.yaw, pitch: S.pitch };
        S.isHidingInWardrobe = true;
        S.isHidden = true;
        clearInteractionHint();
        S.wardrobeOffset.x = 0;
        S.wardrobeOffset.z = 0;
        S.camera.position.copy(WARDROBE_BASE);
        S.yaw = Math.PI / 2;
        S.pitch = 0;
        S.camera.rotation.set(S.pitch, S.yaw, 0, 'YXZ');
        wardrobeUI.style.display = 'block';
    }
}

/** РќРµР±РѕР»СЊС€РѕРµ РїРµСЂРµРјРµС‰РµРЅРёРµ РІРЅСѓС‚СЂРё С€РєР°С„Р° (В±0.5), С‡С‚РѕР±С‹ РјРѕР¶РЅРѕ Р±С‹Р»Рѕ РІС‹РіР»СЏРґС‹РІР°С‚СЊ */
function updateWardrobeMovement(dt) {
    const forward = new THREE.Vector3(-Math.sin(S.yaw), 0, -Math.cos(S.yaw));
    const right = new THREE.Vector3(Math.cos(S.yaw), 0, -Math.sin(S.yaw));
    const move = new THREE.Vector3();
    if (S.moveState.w) move.add(forward);
    if (S.moveState.s) move.sub(forward);
    if (S.moveState.a) move.sub(right);
    if (S.moveState.d) move.add(right);
    if (S.joystickVec.x !== 0 || S.joystickVec.y !== 0) {
        move.add(forward.clone().multiplyScalar(-S.joystickVec.y));
        move.add(right.clone().multiplyScalar(S.joystickVec.x));
    }
    if (move.lengthSq() > 0) {
        move.normalize().multiplyScalar(1.6 * dt);
        S.wardrobeOffset.x = Math.max(-0.45, Math.min(0.45, S.wardrobeOffset.x + move.x));
        S.wardrobeOffset.z = Math.max(-0.4, Math.min(0.4, S.wardrobeOffset.z + move.z));
        S.camera.position.set(
            WARDROBE_BASE.x + S.wardrobeOffset.x,
            WARDROBE_BASE.y,
            WARDROBE_BASE.z + S.wardrobeOffset.z
        );
    }
    S.camera.rotation.set(S.pitch, S.yaw, 0, 'YXZ');
}

/** ==========================================
 * РћР‘РќРћР’Р›Р•РќРР• РР“Р РћРљРђ РљРђР–Р”Р«Р™ РљРђР”Р 
 * ========================================== */
export function updatePlayer(dt) {
    if (S.isHidingInWardrobe) {
        updateWardrobeMovement(dt);
        return;
    }
    if (S.isHidingUnderBed) {
        S.yaw = BED_VIEW_YAW;
        S.pitch = 0;
        S.camera.position.copy(BED_BASE);
        S.camera.rotation.set(S.pitch, S.yaw, 0, 'YXZ');
        return;
    }

    const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), S.yaw);
    const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), S.yaw);

    const moveVec = new THREE.Vector3();
    if (S.moveState.w) moveVec.add(forward);
    if (S.moveState.s) moveVec.sub(forward);
    if (S.moveState.a) moveVec.sub(right);
    if (S.moveState.d) moveVec.add(right);
    if (S.joystickVec.x !== 0 || S.joystickVec.y !== 0) {
        moveVec.add(forward.clone().multiplyScalar(-S.joystickVec.y));
        moveVec.add(right.clone().multiplyScalar(S.joystickVec.x));
    }

    const isMoving = moveVec.lengthSq() > 0;
    if (moveVec.lengthSq() > 1) moveVec.normalize();
    moveVec.multiplyScalar(S.playerSpeed * dt);

    const testX = S.camera.position.clone();
    testX.x += moveVec.x;
    if (!checkCollision(testX)) S.camera.position.x += moveVec.x;

    const testZ = S.camera.position.clone();
    testZ.z += moveVec.z;
    if (!checkCollision(testZ)) S.camera.position.z += moveVec.z;

    // Р›С‘РіРєРѕРµ РїРѕРєР°С‡РёРІР°РЅРёРµ РєР°РјРµСЂС‹ РїСЂРё С…РѕРґСЊР±Рµ
    if (isMoving) S.walkPhase += dt * 9;
    const baseY = 5.0;
    S.camera.position.y = baseY + (isMoving ? Math.sin(S.walkPhase) * 0.045 : 0);
    S.camera.rotation.set(S.pitch, S.yaw, 0, 'YXZ');

    // --- Р РµР№РєР°СЃС‚ ---
    raycaster.setFromCamera(centerVector, S.camera);
    const interactables = S.introActive
        ? [S.doorHitbox]
        : [S.wardrobeMesh, S.wardHitbox, S.fuseboxMesh, S.noteMesh, S.bedHitbox];
    const intersects = raycaster.intersectObjects(interactables.filter(Boolean));
    const hint = document.getElementById('interaction-hint');

    if (intersects.length > 0 && intersects[0].distance < 4.0) {
        hoveredObject = intersects[0].object;
        let text = '';
        const type = hoveredObject.userData.type;
        if (type === 'door') text = t('interaction_door');
        else if (type === 'note') text = t('interaction_note');
        else if (type === 'wardrobe') text = t('interaction_wardrobe');
        else if (type === 'fusebox') text = t('interaction_fusebox');
        else if (type === 'bed') text = t('interaction_bed');
        if (text && !S.isTouchDevice) text = t('lmb_prefix') + text;
        hint.innerText = text;
        hint.style.display = text ? 'block' : 'none';
    } else {
        hoveredObject = null;
        hint.style.display = 'none';
    }

    // Р—Р°РїРёСЃРєР° СЃР°РјР° Р·Р°РєСЂС‹РІР°РµС‚СЃСЏ, РµСЃР»Рё РёРіСЂРѕРє РѕС‚РѕС€С‘Р»
    const noteUIEl = document.getElementById('note-ui');
    if (noteUIEl.style.display === 'block' && S.noteMesh) {
        if (S.camera.position.distanceTo(S.noteMesh.position) > 4.5) {
            noteUIEl.style.display = 'none';
        }
    }
}

/** РЎР±СЂРѕСЃ СЃРѕСЃС‚РѕСЏРЅРёСЏ РёРіСЂРѕРєР° РїСЂРё РЅРѕРІРѕР№ РёРіСЂРµ */
export function resetControlsState() {
    S.moveState.w = S.moveState.a = S.moveState.s = S.moveState.d = false;
    S.joystickVec.x = 0;
    S.joystickVec.y = 0;
    S.joystickTouchId = null;
    S.lookTouchId = null;
    S.isHidden = false;
    S.isHidingUnderBed = false;
    S.isHidingInWardrobe = false;
    S.preHidePosition = null;
    S.preHideRotation = null;
    S.wardrobeOffset.x = 0;
    S.wardrobeOffset.z = 0;
    S.walkPhase = 0;
    S.orientationPause = false;
}

export function ensureAudioReady() {
    ensureAudioContext();
}


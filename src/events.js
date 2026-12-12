/** Игровые события: ТВ, окно, щиток и визит. Здесь же — ИИ монстра. */
import * as THREE from 'three';
import { S } from './state.js';
import { EVENTS, MAX_TIME_NORMAL, MAX_TIME_QUICK, ROOM_LIGHTING } from './config.js';
import { t } from './i18n.js';
import {
    playTVNoise, playKnock, playThunder, playDoorSound, playDoorCloseSound,
    playSwitchSound,
} from './audio.js';
import { animateDoorTo, setDoorGlow } from './world/door.js';
import { showDoorCountdown, setEventHint } from './hud.js';
import { triggerGameOver } from './gameover.js';

let lightning = 0;
let visitDestination = 'tv';
const tmpDir = new THREE.Vector3();

function placeMonster(x, groundY, z) {
    if (!S.monster) return;
    S.monster.position.set(x, groundY, z);
    S.monster.userData.groundY = groundY;
}

export function triggerRandomEvent() {
    if (S.currentEvent !== EVENTS.NONE || S.isHidden) return;

    let possibleEvents = [EVENTS.TV, EVENTS.WINDOW, EVENTS.FUSE, EVENTS.VISIT];
    possibleEvents = possibleEvents.filter(e => e !== S.lastEvent);

    const chosen = possibleEvents[Math.floor(Math.random() * possibleEvents.length)];
    S.lastEvent = chosen;

    if (chosen === EVENTS.TV) startEventTV();
    else if (chosen === EVENTS.WINDOW) startEventWindow();
    else if (chosen === EVENTS.FUSE) startEventFuse();
    else if (chosen === EVENTS.VISIT) startEventVisit();
}

export function startEventTV() {
    S.currentEvent = EVENTS.TV;
    S.eventTimer = 10;
    if (S.tvScreenMat) S.tvScreenMat.color.setHex(0xffffff);
    if (S.tvLight) S.tvLight.intensity = 1.5;
    playTVNoise(true);
    setEventHint('');
}

export function startEventWindow() {
    S.currentEvent = EVENTS.WINDOW;
    S.eventTimer = 5;
    S.eventSubTimer = 0;
    lightning = 1.6;
    if (S.monster) {
        S.monsterState = 'window_watching';
        placeMonster(-11.6, 2.64, 0.0);
        S.monster.visible = true;
        S.monster.rotation.y = Math.PI / 2; // Р»РёС†РѕРј Рє РѕРєРЅСѓ/РёРіСЂРѕРєСѓ
    }
    playKnock();
    playThunder();
}

export function startEventFuse() {
    S.currentEvent = EVENTS.FUSE;
    S.eventTimer = 999;
    S.eventSubTimer = 0;
    if (S.mainLight) S.mainLight.intensity = ROOM_LIGHTING.fuseMain;
    if (S.ambientLight) S.ambientLight.intensity = ROOM_LIGHTING.fuseAmbient;
    if (S.tvLight) S.tvLight.intensity = 0;
    if (S.windowLight) S.windowLight.intensity = ROOM_LIGHTING.fuseWindow;
    if (S.roomLampBulb) S.roomLampBulb.emissiveIntensity = ROOM_LIGHTING.fuseBulb;

    if (S.fuseboxMesh && S.fuseboxMesh.userData.switchObj) {
        S.fuseboxMesh.userData.switchObj.rotation.x = -Math.PI / 4;
    }
    if (S.fuseboxMesh && S.fuseboxMesh.userData.markerLight) {
        S.fuseboxMesh.userData.markerLight.intensity = 1.0;
    }

    // РњРѕРЅСЃС‚СЂ РЅРµРІРёРґРёРј, РёРґС‘С‚ РѕС‚ РґРІРµСЂРё Рє С‰РёС‚РєСѓ
    S.monsterState = 'fuse_walking';
    S.monsterPath = [];
    S.monsterTarget = new THREE.Vector3(0.55, 0, 8.35);
    if (S.monster) {
        S.monster.visible = false;
        S.monster.rotation.y = 0;
        placeMonster(9.2, 0, 3);
    }
    setEventHint(t('event_fuse_hint'));
}

function visitDestinationPoint() {
    if (visitDestination === 'window') return new THREE.Vector3(-7.0, 0, 0.2);
    return new THREE.Vector3(0, 0, -6.55);
}

export function startEventVisit() {
    S.currentEvent = EVENTS.VISIT;
    S.eventTimer = 999;
    S.eventSubTimer = 3.0;
    S.monsterState = 'knocking';
    S.monsterPath = [];
    visitDestination = Math.random() < 0.5 ? 'window' : 'tv';

    if (S.monster) {
        S.monster.visible = false;
        S.monster.rotation.y = -Math.PI / 2;
        placeMonster(23, 0, 3);
    }
    // Р”РІРµСЂСЊ РґРѕР»Р¶РЅР° Р±С‹С‚СЊ Р·Р°РєСЂС‹С‚Р°
    if (S.doorGroup) {
        S.doorGroup.rotation.y = 0;
        S.doorOpenAmount = 0;
    }
    showDoorCountdown(3);
    updateVisitDoorGlow(0.12);
    setEventHint(t('event_visit_hint'));
}

export function endEvent() {
    const wasVisit = S.currentEvent === EVENTS.VISIT;
    S.currentEvent = EVENTS.NONE;
    if (S.tvScreenMat) S.tvScreenMat.color.setHex(0x000000);
    if (S.tvLight) S.tvLight.intensity = 0;
    playTVNoise(false);

    if (S.mainLight) { S.mainLight.color.setHex(0xffdfa0); S.mainLight.intensity = ROOM_LIGHTING.main; }
    if (S.ambientLight) { S.ambientLight.color.setHex(0x404050); S.ambientLight.intensity = ROOM_LIGHTING.ambient; }
    if (S.windowLight) S.windowLight.intensity = ROOM_LIGHTING.window;
    if (S.roomLampBulb) S.roomLampBulb.emissiveIntensity = ROOM_LIGHTING.bulb;

    if (S.monster) S.monster.visible = false;
    S.monsterState = 'idle';
    S.monsterPath = [];
    if (S.fuseboxMesh && S.fuseboxMesh.userData.markerLight) {
        S.fuseboxMesh.userData.markerLight.intensity = 0.3;
    }
    updateVisitDoorGlow(0);
    showDoorCountdown(0);
    setEventHint('');

    // Р•СЃР»Рё РґРІРµСЂСЊ РѕСЃС‚Р°Р»Р°СЃСЊ РѕС‚РєСЂС‹С‚РѕР№ (РЅР°РїСЂРёРјРµСЂ, СЃР±СЂРѕСЃ РїРѕСЃСЂРµРґРё VISIT) вЂ” Р·Р°РєСЂС‹РІР°РµРј
    if (wasVisit && S.doorGroup && S.doorGroup.rotation.y > 0.05) {
        animateDoorTo(0, 0.5);
        playDoorCloseSound();
    }

    S.nextEventTriggerTime = S.gameTimeSeconds + (S.quickPlayMode
        ? 10 + Math.random() * 5
        : 10 + Math.random() * 10);
}

export function updateEvents(delta) {
    if (S.currentEvent === EVENTS.NONE) return;

    S.eventTimer -= delta;

    switch (S.currentEvent) {
        case EVENTS.TV:
            // РњРµСЂС†Р°РЅРёРµ СЌРєСЂР°РЅР°
            if (S.tvLight) S.tvLight.intensity = 1.0 + Math.random() * 0.9;
            if (S.tvScreenMat) {
                const v = 0.75 + Math.random() * 0.25;
                S.tvScreenMat.color.setRGB(v, v, v);
            }
            if (S.eventTimer <= 0) {
                if (S.isHidden) endEvent();
                else triggerGameOver();
            }
            break;

        case EVENTS.WINDOW: {
            lightning = Math.max(0, lightning - delta * 0.8);
            if (S.windowLight) S.windowLight.intensity = ROOM_LIGHTING.window + lightning * 3.0;
            if (S.mainLight) S.mainLight.intensity = Math.max(0.15, ROOM_LIGHTING.main - lightning * 0.5);

            const camDir = new THREE.Vector3();
            S.camera.getWorldDirection(camDir);
            const windowDir = new THREE.Vector3(-1, 0, 0);
            if (camDir.dot(windowDir) > 0.7) {
                S.eventSubTimer += delta;
                if (S.eventSubTimer > 1.0) {
                    triggerGameOver();
                    return;
                }
            } else {
                S.eventSubTimer = Math.max(0, S.eventSubTimer - delta * 2);
            }

            if (S.eventTimer <= 0) endEvent();
            break;
        }

        case EVENTS.FUSE:
            updateMonsterFuse(delta);
            break;

        case EVENTS.VISIT:
            updateMonsterVisit(delta);
            break;
    }
}

/** Р”РІРёР¶РµРЅРёРµ Рє С†РµР»Рё РїРѕ РіРѕСЂРёР·РѕРЅС‚Р°Р»Рё. true вЂ” С†РµР»СЊ РґРѕСЃС‚РёРіРЅСѓС‚Р°. */
export function moveMonsterTowards(target, speed, delta) {
    const m = S.monster;
    if (!m) return true;
    tmpDir.subVectors(target, m.position);
    tmpDir.y = 0;
    const dist = tmpDir.length();
    if (dist < 0.25) return true;
    tmpDir.normalize();
    m.position.addScaledVector(tmpDir, speed * delta);
    m.rotation.y = Math.atan2(tmpDir.x, tmpDir.z);
    return false;
}

function updateMonsterFuse(delta) {
    if (S.monsterState === 'fuse_walking') {
        const reached = moveMonsterTowards(S.monsterTarget, 1.6, delta);
        if (reached) {
            S.monsterState = 'fuse_at_box';
            S.eventSubTimer = 0;
            if (S.mainLight) S.mainLight.intensity = ROOM_LIGHTING.main;
            if (S.ambientLight) S.ambientLight.intensity = ROOM_LIGHTING.ambient;
            if (S.roomLampBulb) S.roomLampBulb.emissiveIntensity = ROOM_LIGHTING.bulb;
            if (S.fuseboxMesh && S.fuseboxMesh.userData.markerLight) {
                S.fuseboxMesh.userData.markerLight.intensity = 0.3;
            }
            if (S.fuseboxMesh && S.fuseboxMesh.userData.switchObj) {
                S.fuseboxMesh.userData.switchObj.rotation.x = Math.PI / 4;
            }
            if (S.monster) {
                S.monster.visible = true;
                S.monster.rotation.y = 0; // Р»РёС†РѕРј Рє С‰РёС‚РєСѓ
            }
            playSwitchSound();
            setEventHint('');
        }
    } else if (S.monsterState === 'fuse_at_box') {
        S.eventSubTimer += delta;
        if (S.eventSubTimer >= 1.0) {
            S.monsterState = 'hunting';
        }
    } else if (S.monsterState === 'hunting') {
        updateMonsterHunting(delta);
    }
}

function updateMonsterHunting(delta) {
    const speed = (S.currentEvent === EVENTS.FUSE) ? 16.0 : 9.0;
    moveMonsterTowards(S.camera.position, speed, delta);
    const dx = S.monster.position.x - S.camera.position.x;
    const dz = S.monster.position.z - S.camera.position.z;
    if (Math.hypot(dx, dz) < 1.6) {
        triggerGameOver();
    }
}

function updateVisitDoorGlow(intensity) {
    setDoorGlow(Math.max(0, Math.min(1.5, intensity)));
}

export function updateMonsterVisit(delta) {
    if (!S.monster) return;

    if (S.monsterState === 'knocking') {
        S.eventSubTimer -= delta;
        const progress = Math.max(0, Math.min(1, 1 - S.eventSubTimer / 3.0));
        // РњРѕРЅСЃС‚СЂ РїРѕРґС…РѕРґРёС‚ Рє РґРІРµСЂРё СЃРЅР°СЂСѓР¶Рё: РїРѕРґСЃРІРµС‚РєР° СѓСЃРёР»РёРІР°РµС‚СЃСЏ РїРѕ РјРµСЂРµ РїСЂРёР±Р»РёР¶РµРЅРёСЏ
        const eased = progress * progress * (3 - 2 * progress);
        S.monster.position.x = 23 + (11.8 - 23) * eased;
        S.monster.rotation.y = -Math.PI / 2;
        const pulse = 0.72 + 0.28 * Math.sin(Date.now() * 0.009);
        updateVisitDoorGlow((0.12 + 0.88 * eased) * (0.8 + 0.2 * pulse));

        const secLeft = Math.max(1, Math.ceil(S.eventSubTimer));
        const el = document.getElementById('visit-countdown');
        if (el && el.textContent !== String(secLeft)) showDoorCountdown(secLeft);

        if (S.eventSubTimer <= 0) {
            showDoorCountdown(0);
            updateVisitDoorGlow(1.0);
            S.monsterState = 'door_opening';
            S.monster.visible = true;
            placeMonster(11.6, 0, 3);
            S.monster.rotation.y = -Math.PI / 2;
            playDoorSound();
            animateDoorTo(Math.PI * 0.62, 0.55, () => {
                S.monsterState = 'entering';
                S.monster.position.set(10.6, 0, 3);
                const dest = visitDestinationPoint();
                S.monsterPath = [new THREE.Vector3(7.4, 0, 3), dest];
                S.monsterTarget = S.monsterPath.shift();
            });
        }
    } else if (S.monsterState === 'door_opening') {
        // Р¶РґС‘Рј РѕРєРѕРЅС‡Р°РЅРёСЏ Р°РЅРёРјР°С†РёРё РґРІРµСЂРё
    } else if (S.monsterState === 'entering' || S.monsterState === 'walking_to_target') {
        const reached = moveMonsterTowards(S.monsterTarget, 3.2, delta);
        if (reached) {
            if (S.monsterPath.length > 0) {
                S.monsterTarget = S.monsterPath.shift();
                S.monsterState = 'walking_to_target';
            } else {
                S.monsterState = 'staring';
                S.eventSubTimer = 0;
                // Р Р°Р·РІРѕСЂР°С‡РёРІР°РµС‚СЃСЏ Рє РѕРєРЅСѓ/РўР’
                if (visitDestination === 'window') S.monster.rotation.y = -Math.PI / 2;
                else S.monster.rotation.y = Math.PI;
            }
        }
    } else if (S.monsterState === 'staring') {
        S.eventSubTimer += delta;
        if (S.eventSubTimer > 1.2) {
            if (S.isHidingUnderBed || S.isHidingInWardrobe) {
                S.monsterState = 'leaving';
                S.monsterTarget = new THREE.Vector3(10.8, 0, 3);
            } else {
                S.monsterState = 'hunting';
            }
        }
    } else if (S.monsterState === 'hunting') {
        updateMonsterHunting(delta);
    } else if (S.monsterState === 'leaving') {
        const reached = moveMonsterTowards(S.monsterTarget, 4.0, delta);
        if (reached) {
            S.monsterState = 'leaving_door';
            animateDoorTo(0, 0.5, () => {
                playDoorCloseSound();
                endEvent();
            });
        }
    } else if (S.monsterState === 'leaving_door') {
        // Р¶РґС‘Рј Р·Р°РєСЂС‹С‚РёСЏ РґРІРµСЂРё
    }
}

/** РџСѓР±Р»РёС‡РЅС‹Рµ Р·РЅР°С‡РµРЅРёСЏ РґР»СЏ HUD/С‚РµСЃС‚РѕРІ */
export function getMaxTime() {
    return S.quickPlayMode ? MAX_TIME_QUICK : MAX_TIME_NORMAL;
}

/** Р”Р»СЏ РѕС‚Р»Р°РґРѕС‡РЅС‹С… СЃРєСЂРёРЅС€РѕС‚РѕРІ: РїСЂРёРЅСѓРґРёС‚РµР»СЊРЅРѕ Р·Р°РїСѓСЃС‚РёС‚СЊ СЃРѕР±С‹С‚РёРµ РїРѕ РЅРѕРјРµСЂСѓ. */
export function forceEvent(type) {
    if (S.currentEvent !== EVENTS.NONE) endEvent();
    if (type === EVENTS.TV) startEventTV();
    else if (type === EVENTS.WINDOW) startEventWindow();
    else if (type === EVENTS.FUSE) startEventFuse();
    else if (type === EVENTS.VISIT) startEventVisit();
}


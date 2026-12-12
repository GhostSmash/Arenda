/** Настоящая дверь: рама, полотно с филёнками, ручки с обеих сторон,
 *  плавное открытие/закрытие и красная подсветка для события VISIT.
 *  Никаких «заплаток» и телепортации сквозь стену — монстр открывает эту же дверь. */
import * as THREE from 'three';
import { S } from '../state.js';
import { ROOM } from '../config.js';
import { makeWoodTexture } from './textures.js';

const HINGE_Z = ROOM.doorZ0 + 0.03; // 1.93
const DOOR_WIDTH = 2.12;
const DOOR_HEIGHT = 7.8;
const DOOR_THICKNESS = 0.14;
const FRAME_X = 10;

export function buildDoor() {
    const group = new THREE.Group();
    group.name = 'door';

    const doorTex = makeWoodTexture(101, '#3a2415', 96, true);
    doorTex.repeat.set(1.6, 3.0);
    const doorMat = new THREE.MeshStandardMaterial({
        map: doorTex, color: 0x6d5136, roughness: 0.66, metalness: 0.04,
    });
    const doorEdgeMat = new THREE.MeshStandardMaterial({ color: 0x1d120a, roughness: 0.7 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x24160d, roughness: 0.72 });
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x3d2918, roughness: 0.66 });
    const darkPanelMat = new THREE.MeshStandardMaterial({ color: 0x1a0f08, roughness: 0.78 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x8a7a55, metalness: 0.85, roughness: 0.28 });

    // --- Рама (с обеих сторон стены) ---
    const jambGeo = new THREE.BoxGeometry(0.44, ROOM.doorHeight + 0.3, 0.28);
    const jambL = new THREE.Mesh(jambGeo, frameMat);
    jambL.position.set(FRAME_X, ROOM.doorHeight / 2, ROOM.doorZ0 - 0.14);
    jambL.castShadow = true;
    group.add(jambL);
    const jambR = new THREE.Mesh(jambGeo, frameMat);
    jambR.position.set(FRAME_X, ROOM.doorHeight / 2, ROOM.doorZ1 + 0.14);
    jambR.castShadow = true;
    group.add(jambR);

    const headerGeo = new THREE.BoxGeometry(0.44, 0.32, ROOM.doorZ1 - ROOM.doorZ0 + 0.62);
    const header = new THREE.Mesh(headerGeo, frameMat);
    header.position.set(FRAME_X, ROOM.doorHeight + 0.16, (ROOM.doorZ0 + ROOM.doorZ1) / 2);
    header.castShadow = true;
    group.add(header);

    // Наличники со стороны комнаты и коридора — закрывают стык рамы со стеной
    const trimGeoV = new THREE.BoxGeometry(0.06, ROOM.doorHeight + 0.5, 0.16);
    [ROOM.doorZ0 - 0.32, ROOM.doorZ1 + 0.32].forEach(z => {
        [FRAME_X - 0.25, FRAME_X + 0.25].forEach(x => {
            const trim = new THREE.Mesh(trimGeoV, frameMat);
            trim.position.set(x, ROOM.doorHeight / 2, z);
            group.add(trim);
        });
    });
    const trimTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, ROOM.doorZ1 - ROOM.doorZ0 + 0.8), frameMat);
    trimTop.position.set(FRAME_X - 0.25, ROOM.doorHeight + 0.35, (ROOM.doorZ0 + ROOM.doorZ1) / 2);
    group.add(trimTop);
    const trimTop2 = trimTop.clone();
    trimTop2.position.x = FRAME_X + 0.25;
    group.add(trimTop2);

    // --- Полотно двери на петлях ---
    const hingeGroup = new THREE.Group();
    hingeGroup.position.set(FRAME_X, 0, HINGE_Z);
    group.add(hingeGroup);

    const slabGeo = new THREE.BoxGeometry(DOOR_THICKNESS, DOOR_HEIGHT, DOOR_WIDTH);
    const slab = new THREE.Mesh(slabGeo, [doorMat, doorMat, doorEdgeMat, doorEdgeMat, doorMat, doorMat]);
    slab.position.set(0, DOOR_HEIGHT / 2 + 0.02, DOOR_WIDTH / 2 + 0.02);
    slab.castShadow = true;
    slab.receiveShadow = true;
    hingeGroup.add(slab);

    // Филёнки — объёмные, с двух сторон
    const panelW = 1.5;
    const panelH = 1.75;
    for (const sideX of [-1, 1]) {
        for (let row = 0; row < 3; row++) {
            const y = -2.55 + row * 2.55;
            const outer = new THREE.Mesh(
                new THREE.BoxGeometry(0.035, panelH + 0.16, panelW + 0.16),
                darkPanelMat
            );
            outer.position.set(sideX * (DOOR_THICKNESS / 2 + 0.018), y, 0.02);
            slab.add(outer);
            const inner = new THREE.Mesh(
                new THREE.BoxGeometry(0.045, panelH, panelW),
                panelMat
            );
            inner.position.set(sideX * (DOOR_THICKNESS / 2 + 0.03), y, 0.02);
            slab.add(inner);
        }
    }

    // Ручки с двух сторон (рычажные)
    const handleBaseGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.05, 12);
    const handleLeverGeo = new THREE.BoxGeometry(0.07, 0.07, 0.42);
    for (const sideX of [-1, 1]) {
        const base = new THREE.Mesh(handleBaseGeo, metalMat);
        base.rotation.z = Math.PI / 2;
        base.position.set(sideX * (DOOR_THICKNESS / 2 + 0.05), 3.9, DOOR_WIDTH / 2 - 0.28);
        slab.add(base);
        const lever = new THREE.Mesh(handleLeverGeo, metalMat);
        lever.position.set(sideX * (DOOR_THICKNESS / 2 + 0.1), 3.9, DOOR_WIDTH / 2 - 0.5);
        lever.rotation.x = 0.06;
        slab.add(lever);
    }

    // Петли
    const hingeGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.28, 8);
    [1.6, 3.9, 6.2].forEach(y => {
        const h = new THREE.Mesh(hingeGeo, metalMat);
        h.position.set(0, y, 0.03);
        hingeGroup.add(h);
    });

    S.doorGroup = hingeGroup;
    S.doorSlab = slab;
    S.scene.add(group);
    S.doorRoot = group;
    group.userData.hinge = hingeGroup;
    group.userData.slab = slab;

    // Невидимый хитбокс для взаимодействия
    const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitbox = new THREE.Mesh(new THREE.BoxGeometry(0.7, ROOM.doorHeight, DOOR_WIDTH + 0.4), hitboxMat);
    hitbox.position.set(FRAME_X, ROOM.doorHeight / 2, (ROOM.doorZ0 + ROOM.doorZ1) / 2);
    hitbox.userData = { type: 'door' };
    S.scene.add(hitbox);
    S.doorHitbox = hitbox;

    // Красная подсветка VISIT: точечный свет + светящаяся полоса под дверью
    S.doorGlowLight = new THREE.PointLight(0xff1a00, 0, 9);
    S.doorGlowLight.position.set(10.7, 3.4, 3);
    S.scene.add(S.doorGlowLight);

    const glowMat = new THREE.MeshBasicMaterial({
        color: 0xff2200, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const underGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.3), glowMat);
    underGlow.rotation.x = -Math.PI / 2;
    underGlow.position.set(9.35, 0.025, 3);
    S.scene.add(underGlow);
    S.doorUnderGlow = underGlow;

    setDoorAngle(0);
    return group;
}

export function setDoorAngle(angle) {
    if (!S.doorGroup) return;
    S.doorGroup.rotation.y = angle;
    S.doorOpenAmount = Math.max(0, Math.min(1, angle / (Math.PI * 0.62)));
}

/** Запускает анимацию двери. duration в секундах. */
export function animateDoorTo(angle, duration, onDone) {
    S.doorAnim = {
        from: S.doorGroup ? S.doorGroup.rotation.y : 0,
        to: angle,
        t: 0,
        duration: Math.max(0.001, duration),
        onDone,
    };
}

export function updateDoorAnim(dt) {
    const a = S.doorAnim;
    if (!a || !S.doorGroup) return;
    a.t += dt;
    const k = Math.min(a.t / a.duration, 1);
    const eased = 1 - Math.pow(1 - k, 3);
    const angle = a.from + (a.to - a.from) * eased;
    setDoorAngle(angle);
    if (k >= 1) {
        S.doorAnim = null;
        if (a.onDone) a.onDone();
    }
}

/** Подсветка двери: intensity 0..1. Пульсация и «дыхание» добавляются снаружи. */
export function setDoorGlow(intensity) {
    if (!S.doorGlowLight) return;
    S.doorGlowLight.intensity = intensity * 5.5;
    if (S.doorUnderGlow) S.doorUnderGlow.material.opacity = intensity * 0.55;
}

/** Коридор пролога: длинный, тёмный, с висящими лампами и дверью в комнату. */
import * as THREE from 'three';
import { S } from '../state.js';
import { CORRIDOR, ROOM } from '../config.js';
import { makeConcreteTexture, makeWallTexture, makeWoodTexture, makePosterTexture } from './textures.js';

function plane(parent, w, h, mat, x, y, z, rotY = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    m.receiveShadow = true;
    parent.add(m);
    return m;
}

function box(parent, w, h, d, mat, x, y, z, cast = false) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    parent.add(m);
    return m;
}

export function buildIntroCorridor() {
    const root = new THREE.Group();
    root.name = 'corridor';
    S.scene.add(root);
    S.corridorRoot = root;
    S.corridorLights = [];

    const concTex = makeConcreteTexture(67);
    const floorTex = makeWoodTexture(69, '#1d1712', 54, false);
    floorTex.repeat.set(8, 3);
    const wallTex = makeConcreteTexture(71);
    wallTex.repeat.set(4, 1.5);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 });
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95 });
    const ceilTex = makeWallTexture(73, '#2e2a24');
    ceilTex.repeat.set(6, 1);
    const ceilMat = new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 1 });
    const darkWood = new THREE.MeshStandardMaterial({ map: makeWoodTexture(75, '#1a120c', 80, true), roughness: 0.8 });

    const len = CORRIDOR.endX - CORRIDOR.startX;
    const midX = (CORRIDOR.startX + CORRIDOR.endX) / 2;
    const width = CORRIDOR.z1 - CORRIDOR.z0;

    // Пол/потолок
    const floor = plane(root, len, width, floorMat, midX, 0, 3);
    floor.rotation.x = -Math.PI / 2;
    const ceil = plane(root, len, width, ceilMat, midX, 10, 3);
    ceil.rotation.x = Math.PI / 2;

    // Боковые стены
    plane(root, len, 10, wallMat, midX, 5, CORRIDOR.z0, 0);
    plane(root, len, 10, wallMat, midX, 5, CORRIDOR.z1, Math.PI);
    // Тупик за спиной
    plane(root, width, 10, wallMat, CORRIDOR.endX, 5, 3, -Math.PI / 2);

    // Стена со стороны комнаты (X=10) вокруг дверного проёма — коридорная сторона
    plane(root, 1.4, 8, wallMat, 10.01, 4, 1.2, Math.PI / 2);
    plane(root, 1.4, 8, wallMat, 10.01, 4, 4.8, Math.PI / 2);
    plane(root, 5.0, 2, wallMat, 10.01, 9, 3, Math.PI / 2);

    // Плинтус
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0x15100a, roughness: 0.9 });
    box(root, len, 0.35, 0.1, plinthMat, midX, 0.18, CORRIDOR.z0 + 0.05);
    box(root, len, 0.35, 0.1, plinthMat, midX, 0.18, CORRIDOR.z1 - 0.05);

    // Трубы под потолком
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x3a322a, metalness: 0.5, roughness: 0.6 });
    [1.0, 1.35].forEach(z => {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, len, 8), pipeMat);
        pipe.rotation.z = Math.PI / 2;
        pipe.position.set(midX, 9.3, z);
        root.add(pipe);
    });
    // Крепления труб
    for (let x = 13; x < 40; x += 6) {
        box(root, 0.08, 0.5, 0.08, pipeMat, x, 9.55, 1.15);
    }

    // Случайные «двери» на стене для фактуры
    for (let x = 19; x <= 33; x += 7) {
        box(root, 1.9, 5.2, 0.12, darkWood, x, 2.6, CORRIDOR.z0 + 0.08, false);
        const handle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshStandardMaterial({ color: 0x776644, metalness: 0.7, roughness: 0.3 }));
        handle.position.set(x + 0.7, 2.6, CORRIDOR.z0 + 0.17);
        root.add(handle);
    }

    // Старые плакаты с объявлениями
    const posterMat = new THREE.MeshStandardMaterial({ map: makePosterTexture(81), roughness: 0.95 });
    [[24, 5.6], [31, 4.2]].forEach(([x, y]) => {
        const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.9), posterMat);
        poster.position.set(x, y, CORRIDOR.z0 + 0.09);
        root.add(poster);
    });

    // --- Висящие лампы ---
    function createHangingLamp(x, z, intensity, range) {
        const group = new THREE.Group();
        group.position.set(x, 10, z);

        const wireMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 6), wireMat);
        wire.position.y = -0.7;
        group.add(wire);

        const shadeMat = new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide });
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.32, 12, 1, true), shadeMat);
        shade.position.y = -1.4;
        group.add(shade);

        const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe9b3, emissive: 0xffcc66, emissiveIntensity: 1.5 });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), bulbMat);
        bulb.position.y = -1.56;
        group.add(bulb);

        root.add(group);

        const light = new THREE.PointLight(0xcbb894, intensity, range);
        light.position.set(x, 8.4, z);
        light.userData.originalIntensity = intensity;
        root.add(light);
        S.corridorLights.push(light);
    }

    createHangingLamp(16, 3, 0.95, 18);
    createHangingLamp(28, 3, 0.95, 18);
    createHangingLamp(38, 3, 0.85, 16);

    const ambientCorr = new THREE.AmbientLight(0x554433, 0.35);
    ambientCorr.userData.originalIntensity = 0.35;
    ambientCorr.userData.isAmbient = true;
    S.scene.add(ambientCorr);
    S.corridorLights.push(ambientCorr);

    // Свет у двери — притягивает игрока вперёд
    const doorLight = new THREE.PointLight(0xffcc88, 0.55, 9);
    doorLight.position.set(11.2, 5.8, 3);
    doorLight.userData.originalIntensity = 0.55;
    root.add(doorLight);
    S.corridorLights.push(doorLight);

    return root;
}

/** Приглушает/выключает свет коридора после того, как игрок вошёл в комнату.
 *  factor: 1 — обычный свет, 0 — полностью выключен. */
export function setCorridorLightFactor(factor) {
    S.corridorLights.forEach(light => {
        const base = light.userData.originalIntensity !== undefined ? light.userData.originalIntensity : 1;
        light.intensity = base * factor;
    });
}

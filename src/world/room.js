/** Комната: стены, окно, мебель, щиток, часы, свет, пыль и монстр.
 *  Никаких «зашитых» заплаток — стены собраны панелями вокруг настоящих проёмов. */
import * as THREE from 'three';
import { S } from '../state.js';
import { ROOM, ROOM_LIGHTING } from '../config.js';
import { t } from '../i18n.js';
import {
    makeWallTexture, makeFloorTexture, makeCeilingTexture, makeWoodTexture,
    makeFabricTexture, makeNoteTexture,
} from './textures.js';
import { buildDoor } from './door.js';
import { createMonster } from './monster.js';

function box(parent, w, h, d, mat, x, y, z, cast = true, receive = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
}

function plane(parent, w, h, mat, x, y, z, rotY = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    m.receiveShadow = true;
    parent.add(m);
    return m;
}

export function buildRoom() {
    const root = new THREE.Group();
    root.name = 'room';
    S.scene.add(root);
    S.roomRoot = root;

    // --- Материалы стен/пола/потолка ---
    const wallTex = makeWallTexture(7, '#4a3f32');
    wallTex.repeat.set(3, 2);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.92 });
    const wallMatSide = wallMat;
    const floorTex = makeFloorTexture(23);
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95 });
    const ceilTex = makeCeilingTexture(31);
    const ceilMat = new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 1 });

    // --- Пол и потолок ---
    const floor = plane(root, 20, 20, floorMat, 0, 0, 0);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const ceiling = plane(root, 20, 20, ceilMat, 0, 10, 0);
    ceiling.rotation.x = Math.PI / 2;

    // --- Стены ---
    // Задняя (-Z) и передняя (+Z)
    plane(root, 20, 10, wallMat, 0, 5, -10, 0);
    plane(root, 20, 10, wallMat, 0, 5, 10, Math.PI);

    // Правая стена (X=+10) с проёмом под дверь
    plane(root, 20, 2, wallMatSide, 10, 9, 0, -Math.PI / 2);
    plane(root, 11.9, 8, wallMatSide, 10, 4, -4.05, -Math.PI / 2);
    plane(root, 5.9, 8, wallMatSide, 10, 4, 7.05, -Math.PI / 2);

    // Левая стена (X=-10) с окном 6×4 (Z -3..3, Y 3..7)
    plane(root, 20, 3, wallMatSide, -10, 8.5, 0, Math.PI / 2);
    plane(root, 20, 3, wallMatSide, -10, 1.5, 0, Math.PI / 2);
    plane(root, 7, 4, wallMatSide, -10, 5, -6.5, Math.PI / 2);
    plane(root, 7, 4, wallMatSide, -10, 5, 6.5, Math.PI / 2);

    // --- Плинтусы и карнизы ---
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x23160d, roughness: 0.8 });
    box(root, 20, 0.42, 0.12, trimMat, 0, 0.21, -9.93, false, true);
    box(root, 20, 0.42, 0.12, trimMat, 0, 0.21, 9.93, false, true);
    box(root, 0.12, 0.42, 19.8, trimMat, -9.93, 0.21, 0, false, true);
    box(root, 0.12, 0.42, 11.7, trimMat, 9.93, 0.21, -4.1, false, true);
    box(root, 0.12, 0.42, 5.7, trimMat, 9.93, 0.21, 7.1, false, true);
    box(root, 20, 0.22, 0.1, trimMat, 0, 9.86, -9.95, false, false);
    box(root, 20, 0.22, 0.1, trimMat, 0, 9.86, 9.95, false, false);

    // --- Окно ---
    const windowMat = new THREE.MeshStandardMaterial({
        color: 0x0a1420, transparent: true, opacity: 0.22, roughness: 0.08,
        metalness: 0.35, side: THREE.DoubleSide,
    });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), windowMat);
    glass.position.set(-10.02, 5, 0);
    glass.rotation.y = Math.PI / 2;
    root.add(glass);

    const winFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e140c, roughness: 0.75 });
    box(root, 0.3, 0.24, 6.8, winFrameMat, -9.86, 7.08, 0);
    box(root, 0.3, 0.24, 6.8, winFrameMat, -9.86, 2.92, 0);
    box(root, 0.3, 4.3, 0.24, winFrameMat, -9.86, 5, -3.28);
    box(root, 0.3, 4.3, 0.24, winFrameMat, -9.86, 5, 3.28);
    // Стеклодержатели
    box(root, 0.16, 4.1, 0.12, winFrameMat, -10.0, 5, 0, false, false);
    box(root, 0.16, 0.12, 6.2, winFrameMat, -10.0, 5, 0, false, false);
    // Подоконник
    box(root, 0.55, 0.14, 6.9, winFrameMat, -9.72, 2.86, 0);

    // Шторы
    const curtainMat = new THREE.MeshStandardMaterial({ color: 0x261713, roughness: 1, side: THREE.DoubleSide });
    [-1, 1].forEach(side => {
        const curtain = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 5.4), curtainMat);
        curtain.position.set(-9.55, 4.9, side * 4.55);
        curtain.rotation.y = Math.PI / 2;
        root.add(curtain);
        // складки
        for (let i = 0; i < 4; i++) {
            const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5.3, 6), curtainMat);
            fold.position.set(-9.52, 4.9, side * 4.55 + (i - 1.5) * 0.16);
            root.add(fold);
        }
    });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 9.2, 8), winFrameMat);
    rod.rotation.x = Math.PI / 2;
    rod.position.set(-9.5, 7.62, 0);
    root.add(rod);

    // --- Ночной мир за окном ---
    const skyMat = new THREE.MeshBasicMaterial({ color: 0x03060d });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), skyMat);
    sky.position.set(-26, 12, 0);
    sky.rotation.y = Math.PI / 2;
    root.add(sky);

    const moon = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32), new THREE.MeshBasicMaterial({ color: 0xb9b7a5, transparent: true, opacity: 0.75 }));
    moon.position.set(-25.7, 15, -7);
    moon.rotation.y = Math.PI / 2;
    root.add(moon);

    const starGeo = new THREE.BufferGeometry();
    const starCount = 360;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
        starPos[i * 3] = -25.5 + Math.random() * 0.3;
        starPos[i * 3 + 1] = Math.random() * 45 - 2;
        starPos[i * 3 + 2] = Math.random() * 90 - 45;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    root.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, transparent: true, opacity: 0.65 })));

    // Балкон/пожарная лестница за окном, чтобы монстру было где стоять
    const balconyMat = new THREE.MeshStandardMaterial({ color: 0x171513, roughness: 0.9, metalness: 0.3 });
    box(root, 3.2, 0.18, 8.4, balconyMat, -11.7, 2.55, 0, false, true);
    for (let i = -4; i <= 4; i += 2) {
        box(root, 0.06, 1.0, 0.06, balconyMat, -13.2, 3.1, i, false, false);
    }
    box(root, 0.08, 0.08, 8.4, balconyMat, -13.2, 3.6, 0, false, false);

    // --- Освещение ---
    S.ambientLight = new THREE.AmbientLight(0x404050, ROOM_LIGHTING.ambient);
    S.scene.add(S.ambientLight);

    S.mainLight = new THREE.PointLight(0xffdfa0, ROOM_LIGHTING.main, 30);
    S.mainLight.position.set(0, 8.6, 0);
    S.mainLight.castShadow = true;
    S.mainLight.shadow.mapSize.width = 1024;
    S.mainLight.shadow.mapSize.height = 1024;
    S.mainLight.shadow.camera.near = 0.5;
    S.mainLight.shadow.camera.far = 30;
    S.scene.add(S.mainLight);

    // Лампа на потолке
    const lampGroup = new THREE.Group();
    lampGroup.position.set(0, 10, 0);
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), wireMat);
    wire.position.y = -0.55;
    lampGroup.add(wire);
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0x2e2822, roughness: 0.4, metalness: 0.35, side: THREE.DoubleSide });
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.45, 16, 1, true), shadeMat);
    shade.position.y = -1.12;
    lampGroup.add(shade);
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe6b0, emissive: 0xffbb55, emissiveIntensity: ROOM_LIGHTING.bulb });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), bulbMat);
    bulb.position.y = -1.32;
    lampGroup.add(bulb);
    root.add(lampGroup);
    S.roomLampBulb = bulbMat;

    // Холодный свет из окна
    S.windowLight = new THREE.PointLight(0x6d8ab8, ROOM_LIGHTING.window, 20);
    S.windowLight.position.set(-8.6, 6.2, 0);
    S.scene.add(S.windowLight);

    // --- Кровать ---
    const bedGroup = new THREE.Group();
    bedGroup.position.set(-8, 0, 7);
    root.add(bedGroup);
    const bedWoodMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture(151, '#2a1a10', 96, false), roughness: 0.78 });
    const mattressTex = makeFabricTexture(41, '#514638');
    const mattressMat = new THREE.MeshStandardMaterial({ map: mattressTex, roughness: 0.96 });
    const blanketTex = makeFabricTexture(43, '#38251f');
    const blanketMat = new THREE.MeshStandardMaterial({ map: blanketTex, roughness: 1 });
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0x8a806c, roughness: 0.95 });

    box(bedGroup, 2.6, 0.4, 4.2, bedWoodMat, 0, 0.45, 0);
    box(bedGroup, 2.8, 2.0, 0.16, bedWoodMat, 0, 1.4, 2.03); // изголовье
    box(bedGroup, 2.8, 1.0, 0.14, bedWoodMat, 0, 0.9, -2.03); // изножье
    box(bedGroup, 2.4, 0.36, 4.0, mattressMat, 0, 0.83, 0);
    box(bedGroup, 2.45, 0.14, 2.4, blanketMat, 0, 1.07, -0.65);
    box(bedGroup, 1.55, 0.24, 0.75, pillowMat, 0, 1.13, 1.5);
    // Ножки
    [[-1.15, -1.9], [1.15, -1.9], [-1.15, 1.9], [1.15, 1.9]].forEach(([lx, lz]) => {
        box(bedGroup, 0.18, 0.28, 0.18, bedWoodMat, lx, 0.14, lz);
    });

    S.bedMesh = bedGroup;
    S.bedHitbox = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.5, 6.5), new THREE.MeshBasicMaterial({ visible: false }));
    S.bedHitbox.position.set(-8, 1.2, 7);
    S.bedHitbox.userData = { type: 'bed' };
    root.add(S.bedHitbox);

    // --- Шкаф (полый, с приоткрытой дверцей) ---
    const wardrobe = new THREE.Group();
    wardrobe.position.set(8, 0, -8);
    root.add(wardrobe);
    const wardrobeWood = new THREE.MeshStandardMaterial({ map: makeWoodTexture(171, '#22150d', 80, true), roughness: 0.75 });
    const wardrobeInner = new THREE.MeshStandardMaterial({ color: 0x070605, roughness: 1 });
    // Задняя стенка
    box(wardrobe, 0.12, 7.95, 3.0, wardrobeWood, 1.44, 4.0, 0);
    // Боковины
    box(wardrobe, 3.0, 7.95, 0.12, wardrobeWood, 0, 4.0, -1.44);
    box(wardrobe, 3.0, 7.95, 0.12, wardrobeWood, 0, 4.0, 1.44);
    // Верх/низ
    box(wardrobe, 3.0, 0.15, 3.0, wardrobeWood, 0, 7.92, 0);
    box(wardrobe, 3.0, 0.15, 3.0, wardrobeWood, 0, 0.08, 0);
    // Задняя внутренняя тёмная панель
    box(wardrobe, 0.05, 7.6, 2.75, wardrobeInner, 1.35, 4.0, 0, false, false);
    // Карниз
    box(wardrobe, 3.3, 0.22, 3.3, wardrobeWood, 0, 8.05, 0);
    // Передние стойки
    box(wardrobe, 0.12, 7.95, 0.18, wardrobeWood, -1.46, 4.0, -1.4);
    box(wardrobe, 0.12, 7.95, 0.18, wardrobeWood, -1.46, 4.0, 1.4);
    box(wardrobe, 0.12, 0.25, 3.0, wardrobeWood, -1.46, 7.75, 0);

    // Дверцы: одна приоткрыта
    const doorPanelMat = new THREE.MeshStandardMaterial({ map: makeWoodTexture(173, '#2a1a10', 70, true), roughness: 0.7 });
    function wardrobeDoor(zCenter, angle) {
        const hinge = new THREE.Group();
        hinge.position.set(-1.44, 0, zCenter < 0 ? -1.46 : 1.46);
        hinge.rotation.y = angle;
        wardrobe.add(hinge);
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 7.5, 1.42), doorPanelMat);
        panel.position.set(0, 3.9, zCenter < 0 ? 0.72 : -0.72);
        panel.castShadow = true;
        hinge.add(panel);
        const handle = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshStandardMaterial({ color: 0x9a8555, metalness: 0.8, roughness: 0.3 }));
        handle.position.set(-0.1, 3.9, zCenter < 0 ? 1.35 : -1.35);
        hinge.add(handle);
        return panel;
    }
    // Обе дверцы приоткрыты наружу, чтобы из шкафа был виден свет комнаты и монстр.
    const doorLeft = wardrobeDoor(-0.7, -1.15);
    wardrobeDoor(0.7, 0.95);
    doorLeft.userData = { type: 'wardrobe' };

    S.wardrobeMesh = doorLeft;
    S.wardHitbox = new THREE.Mesh(new THREE.BoxGeometry(4.5, 8, 4.5), new THREE.MeshBasicMaterial({ visible: false }));
    S.wardHitbox.position.set(8, 4, -8);
    S.wardHitbox.userData = { type: 'wardrobe' };
    root.add(S.wardHitbox);

    // --- Стол с запиской и стул ---
    const tableGroup = new THREE.Group();
    tableGroup.position.set(-8, 0, -8);
    root.add(tableGroup);
    const tableWood = new THREE.MeshStandardMaterial({ map: makeWoodTexture(191, '#2c1b10', 64, false), roughness: 0.72 });
    box(tableGroup, 2.1, 0.18, 2.1, tableWood, 0, 2.4, 0);
    [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]].forEach(([lx, lz]) => {
        box(tableGroup, 0.14, 2.32, 0.14, tableWood, lx, 1.16, lz);
    });
    // Ящик
    box(tableGroup, 0.7, 0.25, 0.8, tableWood, 0.35, 2.1, 0.4, false, false);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshStandardMaterial({ color: 0x8a7550, metalness: 0.7, roughness: 0.4 }));
    knob.position.set(0.35, 2.08, 0.82);
    tableGroup.add(knob);

    // Стул
    const chair = new THREE.Group();
    chair.position.set(-8, 0, -5.9);
    root.add(chair);
    box(chair, 0.9, 0.12, 0.9, tableWood, 0, 1.15, 0);
    [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]].forEach(([lx, lz]) => {
        box(chair, 0.1, 1.12, 0.1, tableWood, lx, 0.56, lz);
    });
    box(chair, 0.9, 1.25, 0.1, tableWood, 0, 1.8, 0.42);

    // Записка (3D)
    const noteTex = makeNoteTexture([t('rules_line1'), t('rules_line2'), t('rules_line3')]);
    const noteMat = new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.9, side: THREE.DoubleSide });
    S.noteMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.05), noteMat);
    S.noteMesh.position.set(-8, 2.52, -8);
    S.noteMesh.rotation.x = -Math.PI / 2;
    S.noteMesh.rotation.z = 0.18;
    S.noteMesh.userData = { type: 'note' };
    root.add(S.noteMesh);

    // --- Телевизор на тумбе ---
    const tvGroup = new THREE.Group();
    tvGroup.position.set(0, 0, -9);
    root.add(tvGroup);
    const tvWood = new THREE.MeshStandardMaterial({ map: makeWoodTexture(211, '#241710', 96, false), roughness: 0.7 });
    const tvMetal = new THREE.MeshStandardMaterial({ color: 0x2b2a28, metalness: 0.55, roughness: 0.45 });
    box(tvGroup, 4.0, 1.4, 2.0, tvWood, 0, 0.7, 0);
    // Тумба: дверцы
    box(tvGroup, 1.7, 1.1, 0.08, tvWood, -0.95, 0.7, 1.02, false, false);
    box(tvGroup, 1.7, 1.1, 0.08, tvWood, 0.95, 0.7, 1.02, false, false);
    box(tvGroup, 3.7, 0.08, 0.1, tvMetal, 0, 1.34, 1.05, false, false);
    // Корпус ТВ
    box(tvGroup, 3.0, 2.3, 1.4, tvMetal, 0, 2.65, 0);
    // Экран
    S.tvScreenMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.8), S.tvScreenMat);
    screen.position.set(0, 2.65, 0.71);
    tvGroup.add(screen);
    // Рамка экрана
    box(tvGroup, 2.66, 0.06, 0.05, tvMetal, 0, 3.56, 0.73, false, false);
    box(tvGroup, 2.66, 0.06, 0.05, tvMetal, 0, 1.74, 0.73, false, false);
    box(tvGroup, 0.06, 1.9, 0.05, tvMetal, -1.3, 2.65, 0.73, false, false);
    box(tvGroup, 0.06, 1.9, 0.05, tvMetal, 1.3, 2.65, 0.73, false, false);
    // Ручки/кнопки
    [-0.55, -0.25, 0.05].forEach((x, i) => {
        const knobT = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10), tvMetal);
        knobT.rotation.x = Math.PI / 2;
        knobT.position.set(x, 1.58, 0.74);
        tvGroup.add(knobT);
    });
    // Антенна
    const antennaMat = new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.8, roughness: 0.3 });
    [-1, 1].forEach(side => {
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.01, 1.5, 6), antennaMat);
        ant.position.set(side * 0.35, 4.3, 0);
        ant.rotation.z = side * -0.5;
        tvGroup.add(ant);
    });

    S.tvMesh = tvGroup;
    S.tvLight = new THREE.PointLight(0xbfd4ff, 0, 16);
    S.tvLight.position.set(0, 3.0, -7.2);
    S.scene.add(S.tvLight);

    // --- Щиток ---
    const fuseGroup = new THREE.Group();
    fuseGroup.position.set(0, 5, 9.85);
    root.add(fuseGroup);
    S.fuseboxGroup = fuseGroup;
    const fuseMetal = new THREE.MeshStandardMaterial({ color: 0x3d3d3d, metalness: 0.7, roughness: 0.45 });
    box(fuseGroup, 1.5, 2.2, 0.24, fuseMetal, 0, 0, 0);
    const fPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.0), new THREE.MeshStandardMaterial({ color: 0x0d0d0d, roughness: 0.9 }));
    fPanel.position.set(0, 0, -0.125);
    fPanel.rotation.y = Math.PI;
    fuseGroup.add(fPanel);

    const brGeo = new THREE.BoxGeometry(0.1, 0.3, 0.12);
    const brMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.6 });
    for (let i = 0; i < 5; i++) {
        const br = new THREE.Mesh(brGeo, brMat);
        br.position.set(-0.4 + i * 0.2, 0.4, -0.15);
        fuseGroup.add(br);
    }
    const mainSw = box(fuseGroup, 0.2, 0.5, 0.18, new THREE.MeshStandardMaterial({ color: 0x8a0505, roughness: 0.5 }), 0.3, -0.4, -0.16, false, false);
    mainSw.rotation.x = Math.PI / 4;
    const warn = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), new THREE.MeshBasicMaterial({ color: 0x9a7a00 }));
    warn.position.set(-0.32, -0.5, -0.13);
    warn.rotation.y = Math.PI;
    fuseGroup.add(warn);

    const fuseMarker = new THREE.PointLight(0xffaa33, 0.3, 4);
    fuseMarker.position.set(0, 0, -0.6);
    fuseGroup.add(fuseMarker);

    S.fuseboxMesh = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.5, 0.6), new THREE.MeshBasicMaterial({ visible: false }));
    S.fuseboxMesh.position.set(0, 5, 9.7);
    S.fuseboxMesh.userData = { type: 'fusebox', switchObj: mainSw, markerLight: fuseMarker };
    root.add(S.fuseboxMesh);

    // --- Часы ---
    const clockCanvas = document.createElement('canvas');
    clockCanvas.width = 256; clockCanvas.height = 128;
    S.clockCtx = clockCanvas.getContext('2d');
    S.clockTex = new THREE.CanvasTexture(clockCanvas);
    const clockFrame = box(root, 2.2, 1.2, 0.14, new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.6 }), -5, 7, -9.9, false, false);
    const clockScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.95), new THREE.MeshBasicMaterial({ map: S.clockTex }));
    clockScreen.position.set(-5, 7, -9.82);
    root.add(clockScreen);
    updateClockTexture('00:00');

    // --- Ковёр ---
    const rugTex = makeFabricTexture(61, '#3a2018');
    rugTex.repeat.set(3, 2);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 5.5), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.012, 2.2);
    rug.receiveShadow = true;
    root.add(rug);

    // --- Пыль в воздухе ---
    const dustCount = 260;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);
    const dustVel = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
        dustPos[i * 3] = (Math.random() - 0.5) * 19;
        dustPos[i * 3 + 1] = Math.random() * 8 + 0.5;
        dustPos[i * 3 + 2] = (Math.random() - 0.5) * 19;
        dustVel[i * 3] = (Math.random() - 0.5) * 0.04;
        dustVel[i * 3 + 1] = 0.02 + Math.random() * 0.04;
        dustVel[i * 3 + 2] = (Math.random() - 0.5) * 0.04;
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
        color: 0xa89f8a, size: 0.035, transparent: true, opacity: 0.28, depthWrite: false,
    }));
    dust.userData.vel = dustVel;
    root.add(dust);
    S.dust = dust;

    // --- Дверь в комнате (настоящая, закрытая) ---
    buildDoor();

    // --- Монстр ---
    createMonster();
    S.monster.position.set(-11.8, 0, 0);
    S.monster.visible = false;

    return root;
}

export function updateClockTexture(timeStr) {
    const ctx = S.clockCtx;
    if (!ctx) return;
    if (S.clockText === timeStr) return;
    S.clockText = timeStr;
    ctx.fillStyle = '#070707';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.shadowBlur = 12;
    ctx.shadowColor = '#ff0000';
    ctx.fillStyle = '#ff1a0a';
    ctx.font = 'bold 82px "Courier New"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(timeStr, 128, 66);
    ctx.shadowBlur = 0;
    S.clockTex.needsUpdate = true;
}

/** Анимация пыли — медленно плавает вверх */
export function updateDust(dt) {
    const dust = S.dust;
    if (!dust) return;
    const pos = dust.geometry.attributes.position;
    const vel = dust.userData.vel;
    for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) + vel[i * 3 + 1] * dt;
        let x = pos.getX(i) + vel[i * 3] * dt;
        let z = pos.getZ(i) + vel[i * 3 + 2] * dt;
        if (y > 9.5) { y = 0.4; x = (Math.random() - 0.5) * 19; z = (Math.random() - 0.5) * 19; }
        if (x < -9.5) x = 9.5; if (x > 9.5) x = -9.5;
        if (z < -9.5) z = 9.5; if (z > 9.5) z = -9.5;
        pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
}

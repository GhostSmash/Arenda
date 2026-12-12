/** Монстр: иерархическая гуманоидная модель из примитивов с суставами,
 *  длинными руками, светящимися глазами и процедурными анимациями
 *  ходьбы/бега/дыхания. Лицом всегда по направлению движения (+Z). */
import * as THREE from 'three';
import { S } from '../state.js';

export function createMonster() {
    const root = new THREE.Group();
    root.name = 'monster';

    const skinMat = new THREE.MeshStandardMaterial({
        color: 0x0d0b0a, roughness: 0.82, metalness: 0.04,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.95 });
    const faceMat = new THREE.MeshStandardMaterial({ color: 0x221b17, roughness: 0.68 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4a22 });
    const mouthMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const toothMat = new THREE.MeshStandardMaterial({ color: 0xb8ae94, roughness: 0.5 });

    const parts = {};

    // --- Таз и ноги ---
    const pelvis = new THREE.Group();
    pelvis.position.y = 2.2;
    root.add(pelvis);
    parts.pelvis = pelvis;

    const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.4, 0.46), skinMat);
    pelvisMesh.position.y = 0;
    pelvisMesh.castShadow = true;
    pelvis.add(pelvisMesh);

    function makeLeg(side) {
        const thigh = new THREE.Group();
        thigh.position.set(side * 0.27, 0, 0);
        pelvis.add(thigh);
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 1.15, 8), skinMat);
        upper.position.y = -0.575;
        upper.castShadow = true;
        thigh.add(upper);
        const knee = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), skinMat);
        knee.position.y = -1.15;
        thigh.add(knee);

        const shin = new THREE.Group();
        shin.position.y = -1.15;
        thigh.add(shin);
        const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.085, 1.05, 8), skinMat);
        lower.position.y = -0.525;
        lower.castShadow = true;
        shin.add(lower);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.16, 0.6), darkMat);
        foot.position.set(0, -1.05, 0.14);
        foot.castShadow = true;
        shin.add(foot);
        return { thigh, shin };
    }
    const legL = makeLeg(-1);
    const legR = makeLeg(1);
    parts.legL = legL;
    parts.legR = legR;

    // --- Торс ---
    const torso = new THREE.Group();
    torso.position.y = 0.18;
    torso.rotation.x = 0.17;
    pelvis.add(torso);
    parts.torso = torso;

    const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.95, 8), skinMat);
    abdomen.position.y = 0.55;
    abdomen.castShadow = true;
    torso.add(abdomen);

    // Широкая, чуть сплющенная грудная клетка — силуэт не должен быть «манекеном»
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.9, 0.56), skinMat);
    chest.position.y = 1.28;
    chest.castShadow = true;
    torso.add(chest);

    const chestUpper = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 8), skinMat);
    chestUpper.scale.set(1.06, 0.58, 0.56);
    chestUpper.position.y = 1.66;
    chestUpper.castShadow = true;
    torso.add(chestUpper);

    // Ключицы/плечи
    [-1, 1].forEach(side => {
        const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.29, 8, 8), skinMat);
        shoulder.position.set(side * 0.72, 1.6, 0);
        shoulder.castShadow = true;
        torso.add(shoulder);
    });

    // Позвоночные наросты на спине
    for (let i = 0; i < 5; i++) {
        const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 5), skinMat);
        ridge.position.set(0, 0.42 + i * 0.32, -0.28 - i * 0.018);
        ridge.rotation.x = -0.5;
        torso.add(ridge);
    }

    // --- Руки (очень длинные, с локтями и пальцами) ---
    function makeArm(side) {
        const arm = new THREE.Group();
        arm.position.set(side * 0.8, 1.52, 0);
        arm.rotation.z = side * 0.1;
        torso.add(arm);
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.1, 1.3, 8), skinMat);
        upper.position.y = -0.65;
        upper.castShadow = true;
        arm.add(upper);
        const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 8), skinMat);
        elbow.position.y = -1.3;
        arm.add(elbow);

        const forearm = new THREE.Group();
        forearm.position.y = -1.3;
        arm.add(forearm);
        const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.06, 1.35, 8), skinMat);
        lower.position.y = -0.675;
        lower.castShadow = true;
        forearm.add(lower);

        const hand = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.14), skinMat);
        hand.position.y = -1.42;
        forearm.add(hand);
        for (let i = 0; i < 4; i++) {
            const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.012, 0.4, 5), skinMat);
            finger.position.set(-0.085 + i * 0.057, -1.72, 0.02);
            finger.rotation.x = 0.08;
            forearm.add(finger);
        }
        return { arm, forearm };
    }
    const armL = makeArm(-1);
    const armR = makeArm(1);
    parts.armL = armL;
    parts.armR = armR;

    // --- Шея и голова ---
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.38, 8), skinMat);
    neck.position.y = 1.92;
    neck.rotation.x = 0.18;
    torso.add(neck);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 2.16, 0.08);
    headGroup.rotation.x = -0.14;
    torso.add(headGroup);
    parts.headGroup = headGroup;

    // Вытянутый, чуть сплющенный по бокам череп
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 12), faceMat);
    skull.scale.set(0.82, 1.5, 0.86);
    skull.castShadow = true;
    headGroup.add(skull);

    // Надбровный валик и скулы — лицо перестаёт быть «шариком»
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.12), faceMat);
    brow.position.set(0, 0.14, 0.35);
    headGroup.add(brow);
    [-1, 1].forEach(side => {
        const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), faceMat);
        cheek.scale.set(1.1, 0.7, 0.8);
        cheek.position.set(side * 0.25, -0.16, 0.25);
        headGroup.add(cheek);
    });

    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.38), darkMat);
    jaw.position.set(0, -0.47, 0.1);
    jaw.rotation.x = 0.08;
    headGroup.add(jaw);
    const chin = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 6), faceMat);
    chin.position.set(0, -0.62, 0.14);
    chin.rotation.x = Math.PI;
    headGroup.add(chin);

    // Глаза — глубоко посаженные, с тёмными глазницами
    const eyes = [];
    [-1, 1].forEach(side => {
        const socket = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), darkMat);
        socket.scale.set(1.1, 0.8, 0.6);
        socket.position.set(side * 0.16, 0.06, 0.34);
        headGroup.add(socket);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
        eye.position.set(side * 0.16, 0.06, 0.4);
        headGroup.add(eye);
        eyes.push(eye);
    });

    // Рот — вытянутая чёрная щель с зубами
    const mouth = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.4), mouthMat);
    mouth.position.set(0, -0.28, 0.4);
    headGroup.add(mouth);
    for (let i = 0; i < 6; i++) {
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.11, 0.025), toothMat);
        tooth.position.set(-0.1 + i * 0.04, -0.12 + (i % 2) * 0.03, 0.41);
        headGroup.add(tooth);
    }

    // Свет вокруг монстра
    const eyeLight = new THREE.PointLight(0xff2a08, 1.6, 7);
    eyeLight.position.set(0, 0.05, 0.5);
    headGroup.add(eyeLight);
    const bodyGlow = new THREE.PointLight(0xff1800, 0.5, 5);
    bodyGlow.position.set(0, 0.6, 0.3);
    torso.add(bodyGlow);

    root.userData = {
        parts, eyes, eyeMat, eyeLight, bodyGlow, phase: 0, idle: 0, glitch: 0,
    };
    root.position.set(-11.5, 0, 0);
    root.visible = false;
    S.scene.add(root);
    S.monster = root;
    return root;
}

/** Анимация монстра: ходьба/бег/дыхание + глитч головы. Вызывается каждый кадр. */
export function animateMonster(dt) {
    const m = S.monster;
    if (!m || !m.visible) return;
    const u = m.userData;
    const parts = u.parts;
    const state = S.monsterState;

    let speed = 0;
    if (state === 'hunting') speed = (S.currentEvent === 3) ? 15 : 6.5;
    else if (state === 'walking_to_target' || state === 'entering' || state === 'leaving') speed = 3;
    else if (state === 'fuse_walking') speed = 4;
    else if (state === 'knocking') speed = 0.9;

    u.phase += dt * (2.0 + speed * 1.25);
    u.idle += dt;
    const amp = Math.min(0.75, 0.14 + speed * 0.12);
    const swing = Math.sin(u.phase) * amp;

    // Ноги
    parts.legL.thigh.rotation.x = swing;
    parts.legR.thigh.rotation.x = -swing;
    parts.legL.shin.rotation.x = Math.max(0, -Math.sin(u.phase)) * amp * 1.2;
    parts.legR.shin.rotation.x = Math.max(0, Math.sin(u.phase)) * amp * 1.2;

    // Руки (противофаза)
    parts.armL.arm.rotation.x = -swing * 0.75;
    parts.armR.arm.rotation.x = swing * 0.75;
    parts.armL.forearm.rotation.x = -0.25 - Math.abs(swing) * 0.4;
    parts.armR.forearm.rotation.x = -0.25 - Math.abs(swing) * 0.4;

    // Наклон и покачивание корпуса
    const targetLean = speed > 10 ? 0.4 : (speed > 0.5 ? 0.22 : 0.17);
    parts.torso.rotation.x += (targetLean - parts.torso.rotation.x) * Math.min(1, dt * 6);
    const bob = speed > 0.2 ? Math.abs(Math.sin(u.phase)) * 0.06 : Math.sin(u.idle * 1.4) * 0.012;
    const groundY = m.userData.groundY || 0;
    m.position.y = groundY + bob;

    // Дыхание
    const breathe = 1 + Math.sin(u.idle * 1.6) * 0.012;
    parts.torso.scale.set(breathe, 1, breathe);

    // Глитч головы — иногда дёргается
    if (Math.random() < dt * (state === 'hunting' ? 9 : 3)) {
        u.glitch = 0.5 + Math.random() * 0.5;
    }
    u.glitch *= Math.pow(0.001, dt);
    const glitch = u.glitch;
    parts.headGroup.rotation.z = (Math.random() - 0.5) * 0.5 * glitch;
    parts.headGroup.rotation.x = -0.14 + (Math.random() - 0.5) * 0.2 * glitch;
    parts.headGroup.position.x = (Math.random() - 0.5) * 0.12 * glitch;

    // Пульс глаз
    const pulse = 0.75 + 0.25 * Math.sin(u.idle * 3.0);
    u.eyeMat.color.setRGB(1.0 * pulse, 0.22 * pulse, 0.08 * pulse);
    u.eyeLight.intensity = 1.3 + pulse * 0.7;
}

/** Сброс позы монстра (при телепорте/скрытии) */
export function resetMonsterPose() {
    const m = S.monster;
    if (!m) return;
    const p = m.userData.parts;
    p.legL.thigh.rotation.x = 0;
    p.legR.thigh.rotation.x = 0;
    p.legL.shin.rotation.x = 0;
    p.legR.shin.rotation.x = 0;
    p.armL.arm.rotation.x = 0;
    p.armR.arm.rotation.x = 0;
    p.armL.forearm.rotation.x = -0.2;
    p.armR.forearm.rotation.x = -0.2;
    p.headGroup.rotation.z = 0;
    p.headGroup.rotation.x = -0.14;
    p.headGroup.position.x = 0;
    m.userData.groundY = 0;
    m.position.y = 0;
}

/** ==========================================
 * АУДИО ДВИЖОК (Web Audio API)
 * ========================================== */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
const masterGain = audioCtx.createGain();
masterGain.connect(audioCtx.destination);
masterGain.gain.value = 0.8;

let ambientOsc, tvNoiseNode;

function initAudio() {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    
    // Эмбиент (низкий гул)
    ambientOsc = audioCtx.createOscillator();
    ambientOsc.type = 'sine';
    ambientOsc.frequency.value = 55; // Низкая частота для давления
    const ambientGain = audioCtx.createGain();
    ambientGain.gain.value = 0.15;
    ambientOsc.connect(ambientGain);
    ambientGain.connect(masterGain);
    ambientOsc.start();
}

function playTVNoise(play) {
    if (play) {
        if (tvNoiseNode) return;
        const bufferSize = audioCtx.sampleRate * 2; 
        const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const output = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
        }
        tvNoiseNode = audioCtx.createBufferSource();
        tvNoiseNode.buffer = buffer;
        tvNoiseNode.loop = true;
        
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1000;
        
        const gain = audioCtx.createGain();
        gain.gain.value = 0.3;
        
        tvNoiseNode.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);
        tvNoiseNode.start();
    } else {
        if (tvNoiseNode) {
            tvNoiseNode.stop();
            tvNoiseNode.disconnect();
            tvNoiseNode = null;
        }
    }
}

function playKnock() {
    let startTime = audioCtx.currentTime;
    for (let i = 0; i < 3; i++) {
        let osc = audioCtx.createOscillator();
        let gain = audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(80, startTime + i * 0.3);
        osc.frequency.exponentialRampToValueAtTime(40, startTime + i * 0.3 + 0.1);
        
        gain.gain.setValueAtTime(0.8, startTime + i * 0.3);
        gain.gain.exponentialRampToValueAtTime(0.01, startTime + i * 0.3 + 0.1);
        
        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(startTime + i * 0.3);
        osc.stop(startTime + i * 0.3 + 0.1);
    }
}

function playJumpscare(eventType) {
    // Жуткий дисторшн аккорд
    const duration = 1.8;
    const now = audioCtx.currentTime;

    // Небольшие вариации звука по типу события, чтобы скримеры не звучали одинаково
    let shriekBase = 1800, shriekPeak = 2600, impactStart = 180;
    if (eventType === EVENTS.WINDOW) { shriekBase = 2400; shriekPeak = 3400; impactStart = 150; }
    else if (eventType === EVENTS.FUSE) { shriekBase = 1200; shriekPeak = 1800; impactStart = 220; }

    const osc1 = audioCtx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(100, now);
    osc1.frequency.exponentialRampToValueAtTime(600, now + 0.5);
    
    const osc2 = audioCtx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(50, now);
    
    // Белый шум
    const bufferSize = audioCtx.sampleRate * duration;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(1.5, now);
    gain.gain.linearRampToValueAtTime(0.01, now + duration);

    // Простой дисторшн (WaveShaper)
    const distortion = audioCtx.createWaveShaper();
    function makeDistortionCurve(amount) {
        let k = typeof amount === 'number' ? amount : 50,
            n_samples = 44100, curve = new Float32Array(n_samples), deg = Math.PI / 180, i = 0, x;
        for ( ; i < n_samples; ++i ) {
            x = i * 2 / n_samples - 1;
            curve[i] = ( 3 + k ) * x * 20 * deg / ( Math.PI + k * Math.abs(x) );
        }
        return curve;
    }
    distortion.curve = makeDistortionCurve(400);

    osc1.connect(distortion);
    osc2.connect(distortion);
    noise.connect(distortion);
    distortion.connect(gain);
    gain.connect(masterGain);
    
    osc1.start(now); osc2.start(now); noise.start(now);
    osc1.stop(now + duration);
    osc2.stop(now + duration);

    // --- Дополнительный резкий "удар" (низкочастотный импакт) прямо в момент скримера ---
    const impactOsc = audioCtx.createOscillator();
    impactOsc.type = 'sine';
    impactOsc.frequency.setValueAtTime(impactStart, now);
    impactOsc.frequency.exponentialRampToValueAtTime(30, now + 0.35);

    const impactGain = audioCtx.createGain();
    impactGain.gain.setValueAtTime(2.2, now);
    impactGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    impactOsc.connect(impactGain);
    impactGain.connect(masterGain);
    impactOsc.start(now);
    impactOsc.stop(now + 0.45);

    // --- Резкий пронзительный "визг" сверху для испуга ---
    const shriek = audioCtx.createOscillator();
    shriek.type = 'sawtooth';
    shriek.frequency.setValueAtTime(shriekBase, now);
    shriek.frequency.exponentialRampToValueAtTime(shriekPeak, now + 0.15);
    shriek.frequency.exponentialRampToValueAtTime(shriekBase * 0.5, now + 0.5);

    const shriekFilter = audioCtx.createBiquadFilter();
    shriekFilter.type = 'bandpass';
    shriekFilter.frequency.value = shriekBase * 1.1;
    shriekFilter.Q.value = 4;

    const shriekGain = audioCtx.createGain();
    shriekGain.gain.setValueAtTime(0.9, now);
    shriekGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    shriek.connect(shriekFilter);
    shriekFilter.connect(shriekGain);
    shriekGain.connect(masterGain);
    shriek.start(now);
    shriek.stop(now + 0.65);
}

function playWinSound() {
    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, audioCtx.currentTime); // A4
    osc.frequency.setValueAtTime(554.37, audioCtx.currentTime + 0.5); // C#5
    osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 1.0); // E5
    
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.4, audioCtx.currentTime + 1);
    gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 4);
    
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start();
    osc.stop(audioCtx.currentTime + 4);
}

// Звук переключения тумблера
function playSwitchSound() {
    if (audioCtx.state === 'suspended') return;
    const t = audioCtx.currentTime;
    
    // Первый щелчок
    let osc1 = audioCtx.createOscillator();
    let gain1 = audioCtx.createGain();
    osc1.type = 'square';
    osc1.frequency.setValueAtTime(800, t);
    osc1.frequency.exponentialRampToValueAtTime(100, t + 0.03);
    gain1.gain.setValueAtTime(0.15, t);
    gain1.gain.exponentialRampToValueAtTime(0.01, t + 0.03);
    osc1.connect(gain1); gain1.connect(masterGain);
    osc1.start(t); osc1.stop(t + 0.03);

    // Второй щелчок (с небольшим запозданием)
    let osc2 = audioCtx.createOscillator();
    let gain2 = audioCtx.createGain();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(600, t + 0.04);
    osc2.frequency.exponentialRampToValueAtTime(100, t + 0.07);
    gain2.gain.setValueAtTime(0.15, t + 0.04);
    gain2.gain.exponentialRampToValueAtTime(0.01, t + 0.07);
    osc2.connect(gain2); gain2.connect(masterGain);
    osc2.start(t + 0.04); osc2.stop(t + 0.07);
}

function playDoorSound() {
    if (audioCtx.state === 'suspended') return;
    const t = audioCtx.currentTime;

    // Низкий скрип петель (медленный шум через фильтр с растущей частотой)
    const bufferSize = audioCtx.sampleRate * 0.9;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const creakFilter = audioCtx.createBiquadFilter();
    creakFilter.type = 'bandpass';
    creakFilter.Q.value = 12;
    creakFilter.frequency.setValueAtTime(300, t);
    creakFilter.frequency.linearRampToValueAtTime(900, t + 0.5);
    creakFilter.frequency.linearRampToValueAtTime(500, t + 0.9);

    const creakGain = audioCtx.createGain();
    creakGain.gain.setValueAtTime(0.001, t);
    creakGain.gain.linearRampToValueAtTime(0.5, t + 0.15);
    creakGain.gain.linearRampToValueAtTime(0.3, t + 0.7);
    creakGain.gain.linearRampToValueAtTime(0.001, t + 0.9);

    noise.connect(creakFilter);
    creakFilter.connect(creakGain);
    creakGain.connect(masterGain);
    noise.start(t);
    noise.stop(t + 0.9);

    // Глухой стук в конце, когда дверь распахивается до упора
    const thud = audioCtx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(90, t + 0.85);
    thud.frequency.exponentialRampToValueAtTime(40, t + 1.05);
    const thudGain = audioCtx.createGain();
    thudGain.gain.setValueAtTime(0.5, t + 0.85);
    thudGain.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    thud.connect(thudGain);
    thudGain.connect(masterGain);
    thud.start(t + 0.85);
    thud.stop(t + 1.1);
}

/** ==========================================
 * ГРАФИКА (Three.js & Постпроцессинг)
 * ========================================== */
let scene, camera, renderer;
let postScene, postCamera, postMaterial, renderTarget;
let mainLight, ambientLight;

// Объекты сцены
let tvMesh, tvScreenMat, tvLight;
let wardrobeMesh, fuseboxMesh, noteMesh, clockMat, clockCtx, clockTex;
let monsterMesh; // Добавлен монстр
let bedMesh, bedHitbox; // Кровать (укрытие)

// Пролог (коридор -> дверь -> комната)
let introActive = false; // true, пока игрок ещё в коридоре и не вошёл в комнату
let doorGroup, doorMesh, doorHitbox;
let doorOpening = false;
let doorOpenAmount = 0; // 0 = закрыта, 1 = полностью открыта

// --- Загруженные 3D-модели и текстуры (assets/) ---
const ASSET_PATHS = {
    doorModel: 'assets/door_wooden_old-18mb.glb',
    windowModel: 'assets/window__wooden_4_mb.glb',
    bedModel: 'assets/old_dirty_bed.glb',
    tvModel: 'assets/vintage_tv.glb',
    tvStandModel: 'assets/psx_tv_stand.glb',
    lampModel: 'assets/dirty_old_lamp.glb',
    wallpaperColor: 'assets/wallpaper/Wallpaper001C_1K-JPG_Color.jpg',
    wallpaperNormal: 'assets/wallpaper/Wallpaper001C_1K-JPG_NormalGL.jpg',
    wallpaperRoughness: 'assets/wallpaper/Wallpaper001C_1K-JPG_Roughness.jpg',
    floorColor: 'assets/floor/textures/stained_pine_diff_1k.jpg',
    floorNormal: 'assets/floor/textures/stained_pine_nor_gl_1k.jpg',
    floorRoughness: 'assets/floor/textures/stained_pine_rough_1k.jpg',
    plasterColor: 'assets/potolok+plaster/plastered_wall_diff_1k.jpg',
    plasterNormal: 'assets/potolok+plaster/plastered_wall_nor_gl_1k.jpg',
    plasterRoughness: 'assets/potolok+plaster/plastered_wall_rough_1k.jpg'
};
let loadedAssets = {}; // сюда складываются загруженные THREE.Group/Texture по тем же ключам, что и ASSET_PATHS

/** Загружает все модели и текстуры из ASSET_PATHS. Возвращает Promise, который
 *  резолвится, когда всё готово (или если что-то не загрузилось — тот ассет
 *  просто останется undefined, и сцена использует процедурный fallback). */
function loadAllAssets(onProgress) {
    const gltfLoader = new THREE.GLTFLoader();
    const texLoader = new THREE.TextureLoader();

    const modelKeys = ['doorModel', 'windowModel', 'bedModel', 'tvModel', 'tvStandModel', 'lampModel'];
    const textureKeys = Object.keys(ASSET_PATHS).filter(k => !modelKeys.includes(k));

    const total = modelKeys.length + textureKeys.length;
    let done = 0;
    const tick = () => { done++; if (onProgress) onProgress(done / total); };

    const modelPromises = modelKeys.map(key => new Promise((resolve) => {
        gltfLoader.load(
            ASSET_PATHS[key],
            (gltf) => { loadedAssets[key] = gltf.scene; tick(); resolve(); },
            undefined,
            (err) => { console.warn('Не удалось загрузить модель', key, err); tick(); resolve(); }
        );
    }));

    const texturePromises = textureKeys.map(key => new Promise((resolve) => {
        texLoader.load(
            ASSET_PATHS[key],
            (tex) => {
                tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
                loadedAssets[key] = tex;
                tick(); resolve();
            },
            undefined,
            (err) => { console.warn('Не удалось загрузить текстуру', key, err); tick(); resolve(); }
        );
    }));

    return Promise.all([...modelPromises, ...texturePromises]);
}

// Состояние игры
let gameActive = false;
let isPaused = false;
let gameTimeSeconds = 0; // 0 = 00:00, 360 = 06:00
const MAX_TIME = 360;
let isHidden = false;

// Состояние игрока
let pitch = 0, yaw = 0;
const moveState = { w: false, a: false, s: false, d: false };
const playerSpeed = 8.0;

// --- Сенсорное управление (мобильные устройства) ---
const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
let joystickVec = { x: 0, y: 0 }; // Вектор от джойстика: x = влево/вправо, y = вперёд/назад
let joystickTouchId = null;
let lookTouchId = null;
let lastLookX = 0, lastLookY = 0;
const touchLookSensitivity = 0.0035;

// Рейкастер
const raycaster = new THREE.Raycaster();
const centerVector = new THREE.Vector2(0, 0);
let hoveredObject = null;

// Система событий
const EVENTS = { NONE: 0, TV: 1, WINDOW: 2, FUSE: 3 };
let currentEvent = EVENTS.NONE;
let lastEvent = EVENTS.NONE; // Память для предотвращения повторений
let eventTimer = 0;
let eventSubTimer = 0;
let nextEventTriggerTime = 45; // Первое событие через 45 сек (было 15)

function init3D() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040404);
    scene.fog = new THREE.FogExp2(0x040404, 0.02);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 5, 0);

    renderer = new THREE.WebGLRenderer({ antialias: false });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(renderer.domElement);

    // Настройка Постпроцессинга (Кастомный шейдер для одиночного файла)
    renderTarget = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight);
    postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    postScene = new THREE.Scene();

    const postShaders = {
        vertex: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = vec4(position, 1.0);
            }
        `,
        fragment: `
            uniform sampler2D tDiffuse;
            uniform float time;
            varying vec2 vUv;
            
            // Random noise generator
            float rand(vec2 co){
                return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
            }

            void main() {
                vec2 uv = vUv;
                
                // Chromatic Aberration
                float caOffset = 0.004;
                float r = texture2D(tDiffuse, uv + vec2(caOffset, 0.0)).r;
                float g = texture2D(tDiffuse, uv).g;
                float b = texture2D(tDiffuse, uv - vec2(caOffset, 0.0)).b;
                vec3 color = vec3(r, g, b);
                
                // Film Grain / Noise
                float noise = rand(uv + time) * 0.15;
                color -= vec3(noise);
                
                // Vignette (затемнение по краям)
                float dist = distance(uv, vec2(0.5));
                color *= smoothstep(1.0, 0.35, dist);
                
                // Легкий грязно-зеленоватый оттенок
                color *= vec3(0.9, 0.95, 0.85);

                gl_FragColor = vec4(color, 1.0);
            }
        `
    };

    postMaterial = new THREE.ShaderMaterial({
        vertexShader: postShaders.vertex,
        fragmentShader: postShaders.fragment,
        uniforms: {
            tDiffuse: { value: renderTarget.texture },
            time: { value: 0 }
        }
    });
    const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMaterial);
    postScene.add(postQuad);

    buildRoom();
    buildIntroCorridor();
    setupControls();
    window.addEventListener('resize', onWindowResize, false);

    // Игрок стартует в коридоре, а не сразу в комнате
    introActive = true;
    camera.position.set(0, 5, 22);
    yaw = 0; // forward = (0,0,-1) при yaw=0, значит смотрим в сторону убывания Z — то есть на дверь (Z=10)
    pitch = 0;
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
}

/** ==========================================
 * ПРОЛОГ: КОРИДОР -> ДВЕРЬ -> КОМНАТА
 * ========================================== */
function buildIntroCorridor() {
    const corrWallMat = new THREE.MeshStandardMaterial({ color: 0x3a3226, roughness: 0.9, side: THREE.BackSide });
    const corrFloorMat = new THREE.MeshStandardMaterial({ color: 0x241f18, roughness: 1.0, side: THREE.BackSide });
    const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.7 });

    // Коридор — узкий длинный короб перед комнатой (комната начинается на Z = 10, дверь на Z = 10)
    const corrLength = 30; // от Z=10 (дверь) до Z=40 (тупик за спиной) — сделан длиннее
    const corrGeo = new THREE.BoxGeometry(5, 10, corrLength);
    const corrMesh = new THREE.Mesh(corrGeo, [corrWallMat, corrWallMat, corrWallMat, corrFloorMat, corrWallMat, corrWallMat]);
    corrMesh.position.set(0, 5, 25); // центр коридора между Z=10 и Z=40
    corrMesh.receiveShadow = true;
    scene.add(corrMesh);

    // Более яркое, тёплое освещение по всей длине коридора (несколько ламп, чтобы не было тёмных провалов)
    const corrLight1 = new THREE.PointLight(0xcbb894, 1.1, 22);
    corrLight1.position.set(0, 8.5, 16);
    scene.add(corrLight1);
    const corrLight2 = new THREE.PointLight(0xcbb894, 1.1, 22);
    corrLight2.position.set(0, 8.5, 28);
    scene.add(corrLight2);
    const corrLight3 = new THREE.PointLight(0xcbb894, 0.9, 20);
    corrLight3.position.set(0, 8.5, 38);
    scene.add(corrLight3);
    const ambientCorr = new THREE.AmbientLight(0x554433, 0.55);
    scene.add(ambientCorr);
    const doorLight = new THREE.PointLight(0xffcc88, 0.7, 8);
    doorLight.position.set(0, 6, 11);
    scene.add(doorLight);

    // Дверной проём (в торцевой стене коридора на Z=10, это же и есть стена комнаты)
    // Рама двери
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 0.3), doorFrameMat);
    frameTop.position.set(0, 8.1, 10);
    scene.add(frameTop);
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.1, 0.3), doorFrameMat);
    frameL.position.set(-1.1, 6.05, 10);
    scene.add(frameL);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.1, 0.3), doorFrameMat);
    frameR.position.set(1.1, 6.05, 10);
    scene.add(frameR);

    // Сама дверь — крепится на группу, вращается вокруг петли (левого края)
    doorGroup = new THREE.Group();
    doorGroup.position.set(-0.95, 4, 10); // точка петли (левый край проёма)

    if (loadedAssets.doorModel) {
        doorMesh = loadedAssets.doorModel.clone();
        // Модель door_wooden_old имеет размеры ~102x232x17, но её bounding box НЕ центрирован
        // относительно локального нуля модели — считаем точное смещение, чтобы дверь легла
        // ровно в проём (ширина 1.9, высота 4) и висела на петле по левому краю (X=0 группы).
        const scaleXZ = 1.9 / 102, scaleY = 4.0 / 232;
        doorMesh.scale.set(scaleXZ, scaleY, scaleXZ);
        // Точный центр bounding box модели в масштабированных локальных координатах
        // (посчитан из min/max аксессоров модели: X:[-63.66,38.57] Y:[-78.80,153.20] Z:[-8.87,8.25])
        const bboxCenterX = -0.2337, bboxCenterY = 0.6414, bboxCenterZ = -0.0058;
        // 0.95 = смещение так, чтобы левый край створки совпал с петлёй (X=0 группы)
        doorMesh.position.set(0.95 - bboxCenterX, -bboxCenterY, -bboxCenterZ);
        doorMesh.traverse(o => { if (o.isMesh) o.castShadow = true; });
    } else {
        const doorFrameMat2 = new THREE.MeshStandardMaterial({ color: 0x3a2415, roughness: 0.6 });
        const doorGeo = new THREE.BoxGeometry(1.9, 4, 0.15);
        doorMesh = new THREE.Mesh(doorGeo, doorFrameMat2);
        doorMesh.position.set(0.95, 0, 0); // смещение так, чтобы дверь висела на петле слева
        doorMesh.castShadow = true;
    }
    doorGroup.add(doorMesh);

    // Дверная ручка
    const handleGeo = new THREE.SphereGeometry(0.08, 8, 8);
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xccaa44, metalness: 0.7, roughness: 0.3 });
    const handle = new THREE.Mesh(handleGeo, handleMat);
    handle.position.set(1.7, 0, 0.12);
    doorGroup.add(handle);

    scene.add(doorGroup);

    // Невидимый хитбокс для клика/тапа по двери (чуть больше самой двери, чтобы легче попасть)
    doorHitbox = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.2, 0.6), new THREE.MeshBasicMaterial({ visible: false }));
    doorHitbox.position.set(0, 6, 10);
    doorHitbox.userData = { type: 'door' };
    scene.add(doorHitbox);
}

/** Плавно открывает дверь и переносит игрока в комнату */
function openDoorAndEnter() {
    if (doorOpening || !introActive) return;
    doorOpening = true;
    playDoorSound();

    const startTime = performance.now();
    const duration = 900; // мс

    function animateDoor() {
        const t = Math.min((performance.now() - startTime) / duration, 1);
        doorOpenAmount = t;
        doorGroup.rotation.y = -t * (Math.PI * 0.72); // дверь распахивается внутрь комнаты

        if (t < 1) {
            requestAnimationFrame(animateDoor);
        } else {
            // Небольшая пауза перед телепортом, чтобы игрок увидел открытую дверь
            setTimeout(() => {
                introActive = false;
                // Переносим игрока внутрь комнаты, лицом от двери — вглубь комнаты (к ТВ, в сторону -Z)
                camera.position.set(0, 5, 6);
                yaw = 0;
                pitch = 0;
                camera.rotation.set(pitch, yaw, 0, 'YXZ');

                // "Комната без дверей": как только игрок вошёл, дверной проём наглухо
                // заделывается стеновой панелью — визуально назад пути в коридор нет
                sealDoorway();
            }, 350);
        }
    }
    requestAnimationFrame(animateDoor);
}

let doorwaySealMesh = null;
/** Визуально закрывает дверной проём в задней стене комнаты стеновой панелью */
function sealDoorway() {
    if (doorwaySealMesh) return; // уже закрыт
    const wallFrontMat = new THREE.MeshStandardMaterial({ color: 0x4a4030, roughness: 0.9 });
    doorwaySealMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 8.1), wallFrontMat);
    doorwaySealMesh.position.set(0, 4, 9.95);
    doorwaySealMesh.rotation.y = Math.PI;
    doorwaySealMesh.receiveShadow = true;
    scene.add(doorwaySealMesh);

    // Дверь и коридор больше не нужны — скрываем, чтобы не тратить ресурсы рендера
    if (doorGroup) doorGroup.visible = false;
}

/** Открывает проём обратно (используется при resetGame) */
function unsealDoorway() {
    if (doorwaySealMesh) {
        scene.remove(doorwaySealMesh);
        doorwaySealMesh.geometry.dispose();
        doorwaySealMesh.material.dispose();
        doorwaySealMesh = null;
    }
    if (doorGroup) doorGroup.visible = true;
}

function buildRoom() {
    // Текстуры и материалы (Добавлено side: THREE.BackSide для рендера изнутри)
    // Используем реальные PBR-текстуры (обои/дерево) из assets/, если они успешно загрузились,
    // иначе остаёмся на прежних плоских цветах как fallback.
    const wpColor = loadedAssets.wallpaperColor, wpNormal = loadedAssets.wallpaperNormal, wpRough = loadedAssets.wallpaperRoughness;
    const flColor = loadedAssets.floorColor, flNormal = loadedAssets.floorNormal, flRough = loadedAssets.floorRoughness;

    // Обои повторяются по стенам комнаты (20x10) — задаём repeat, чтобы текстура не растягивалась мыльно
    [wpColor, wpNormal, wpRough].forEach(t => { if (t) t.repeat.set(4, 2); });
    [flColor, flNormal, flRough].forEach(t => { if (t) t.repeat.set(4, 4); });

    const wallMatOpts = { roughness: 0.9, side: THREE.BackSide };
    if (wpColor) { wallMatOpts.map = wpColor; wallMatOpts.color = 0xffffff; } else { wallMatOpts.color = 0x4a3f32; }
    if (wpNormal) wallMatOpts.normalMap = wpNormal;
    if (wpRough) wallMatOpts.roughnessMap = wpRough;
    const wallMat = new THREE.MeshStandardMaterial(wallMatOpts);

    const wallFrontOpts = Object.assign({}, wallMatOpts, { side: THREE.FrontSide });
    const wallFrontMat = new THREE.MeshStandardMaterial(wallFrontOpts); // Для ручных стен (смотрят внутрь)

    const invMat = new THREE.MeshBasicMaterial({ visible: false }); // Невидимый материал для вырезания окна

    const floorMatOpts = { roughness: 1.0, side: THREE.BackSide };
    if (flColor) { floorMatOpts.map = flColor; floorMatOpts.color = 0xffffff; } else { floorMatOpts.color = 0x2a221a; }
    if (flNormal) floorMatOpts.normalMap = flNormal;
    if (flRough) floorMatOpts.roughnessMap = flRough;
    const floorMat = new THREE.MeshStandardMaterial(floorMatOpts);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.8 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.8, roughness: 0.4 });
    const windowMat = new THREE.MeshBasicMaterial({ color: 0x02050a }); // Очень Темно-синее небо

    // Комната
    const roomGeo = new THREE.BoxGeometry(20, 10, 20);
    // Заменяем левую стену (индекс 1, окно) и заднюю стену (индекс 4, +Z, дверной проём) на невидимые
    const roomMesh = new THREE.Mesh(roomGeo, [wallMat, invMat, wallMat, floorMat, invMat, wallMat]);
    roomMesh.position.y = 5;
    roomMesh.receiveShadow = true;
    scene.add(roomMesh);

    // Ручная сборка задней стены (Z = 10) с проёмом под дверь пролога
    const backWallTop = new THREE.Mesh(new THREE.PlaneGeometry(20, 1.9), wallFrontMat);
    backWallTop.position.set(0, 9.05, 10);
    backWallTop.rotation.y = Math.PI;
    backWallTop.receiveShadow = true;
    scene.add(backWallTop);
    const backWallLeft = new THREE.Mesh(new THREE.PlaneGeometry(8.9, 8), wallFrontMat);
    backWallLeft.position.set(-5.55, 4, 10);
    backWallLeft.rotation.y = Math.PI;
    backWallLeft.receiveShadow = true;
    scene.add(backWallLeft);
    const backWallRight = new THREE.Mesh(new THREE.PlaneGeometry(8.9, 8), wallFrontMat);
    backWallRight.position.set(5.55, 4, 10);
    backWallRight.rotation.y = Math.PI;
    backWallRight.receiveShadow = true;
    scene.add(backWallRight);

    // Ручная сборка левой стены с проемом под окно (X = -10)
    // Верхняя часть стены
    const wallTop = new THREE.Mesh(new THREE.PlaneGeometry(20, 3), wallFrontMat);
    wallTop.position.set(-10, 8.5, 0);
    wallTop.rotation.y = Math.PI / 2;
    wallTop.receiveShadow = true;
    scene.add(wallTop);
    // Нижняя часть стены
    const wallBot = new THREE.Mesh(new THREE.PlaneGeometry(20, 3), wallFrontMat);
    wallBot.position.set(-10, 1.5, 0);
    wallBot.rotation.y = Math.PI / 2;
    wallBot.receiveShadow = true;
    scene.add(wallBot);
    // Левая часть стены (от окна)
    const wallLeft = new THREE.Mesh(new THREE.PlaneGeometry(7, 4), wallFrontMat);
    wallLeft.position.set(-10, 5, -6.5);
    wallLeft.rotation.y = Math.PI / 2;
    wallLeft.receiveShadow = true;
    scene.add(wallLeft);
    // Правая часть стены (от окна)
    const wallRight = new THREE.Mesh(new THREE.PlaneGeometry(7, 4), wallFrontMat);
    wallRight.position.set(-10, 5, 6.5);
    wallRight.rotation.y = Math.PI / 2;
    wallRight.receiveShadow = true;
    scene.add(wallRight);

    // Освещение (Заполняющий свет + Основная лампочка)
    ambientLight = new THREE.AmbientLight(0x404050, 0.8); // Более светлый фоновый свет
    scene.add(ambientLight);

    mainLight = new THREE.PointLight(0xffdfa0, 1.2, 30); // Сделал ярче (1.2 вместо 0.9)
    mainLight.position.set(0, 9, 0);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 1024;
    mainLight.shadow.mapSize.height = 1024;
    scene.add(mainLight);

    // Внешний мир (Небо глубоко за окном)
    const skyGeo = new THREE.PlaneGeometry(80, 50);
    const skyMesh = new THREE.Mesh(skyGeo, windowMat);
    skyMesh.position.set(-25, 5, 0); // Подвинули ближе
    skyMesh.rotation.y = Math.PI / 2;
    scene.add(skyMesh);
    
    // ДОБАВЛЕНО: Луна на небе
    const moonGeo = new THREE.CircleGeometry(1.5, 32);
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xaaaa99, transparent: true, opacity: 0.8 });
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    moonMesh.position.set(-24.9, 10, -6); // Подвинули ближе и чуть ниже
    moonMesh.rotation.y = Math.PI / 2;
    scene.add(moonMesh);
    
    // Звезды на небе
    const starsGeo = new THREE.BufferGeometry();
    const starsCount = 400;
    const starsPos = new Float32Array(starsCount * 3);
    for(let i = 0; i < starsCount; i++) {
        starsPos[i*3] = -24.8 + Math.random() * 0.2; // X: подвинули ближе вместе с луной
        starsPos[i*3+1] = Math.random() * 50 - 5;    // Y: высота
        starsPos[i*3+2] = Math.random() * 80 - 40;   // Z: ширина
    }
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starsPos, 3));
    const starsMat = new THREE.PointsMaterial({color: 0xffffff, size: 0.05, transparent: true, opacity: 0.7});
    const stars = new THREE.Points(starsGeo, starsMat);
    scene.add(stars);

    // Стекло в окне (БЕЗ отражений)
    const glassMat = new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.4, side: THREE.DoubleSide });
    const glassMesh = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), glassMat);
    glassMesh.position.set(-10, 5, 0);
    glassMesh.rotation.y = Math.PI / 2;
    scene.add(glassMesh);

    // Рама окна (по краям проема) — используем реальную модель, если она загрузилась
    if (loadedAssets.windowModel) {
        const winFrame = loadedAssets.windowModel.clone();
        // Модель window_wooden_4 имеет размеры ~163x176x15, её bounding box центрирован по X/Z,
        // но смещён по Y на +56.18 (из-за подоконника) — компенсируем это смещение после масштаба
        const wScale = 6.4 / 162.70;
        const wScaleY = 4.0 / 175.64;
        winFrame.scale.set(wScale, wScaleY, wScale);
        const yOffset = 56.18 * wScaleY; // смещение центра bbox по Y в масштабированных координатах
        winFrame.position.set(-9.9, 5 - yOffset, 0);
        winFrame.rotation.y = Math.PI / 2;
        winFrame.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        scene.add(winFrame);
    } else {
        const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 6.4), woodMat);
        frameTop.position.set(-9.9, 7.1, 0);
        scene.add(frameTop);
        const frameBot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 6.4), woodMat);
        frameBot.position.set(-9.9, 2.9, 0);
        scene.add(frameBot);
        const frameSide1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.0, 0.2), woodMat);
        frameSide1.position.set(-9.9, 5, -3.1);
        scene.add(frameSide1);
        const frameSide2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.0, 0.2), woodMat);
        frameSide2.position.set(-9.9, 5, 3.1);
        scene.add(frameSide2);

        // Перекладины (Крестовина окна) — только для процедурного fallback-варианта
        const barGeo1 = new THREE.BoxGeometry(0.1, 4.0, 0.1);
        const barMesh1 = new THREE.Mesh(barGeo1, woodMat);
        barMesh1.position.set(-9.95, 5, 0);
        scene.add(barMesh1);
        const barGeo2 = new THREE.BoxGeometry(0.1, 0.1, 6.0);
        const barMesh2 = new THREE.Mesh(barGeo2, woodMat);
        barMesh2.position.set(-9.95, 5, 0);
        scene.add(barMesh2);
    }

    // Монстр за окном (теперь между стеклом и небом)
    const monsterGroup = new THREE.Group();
    const blackMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 16), blackMat);
    head.position.y = 2.2;
    monsterGroup.add(head);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.2, 4, 8), blackMat);
    monsterGroup.add(body);
    // Светящие глаза монстра
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), eyeMat);
    leftEye.position.set(0.6, 2.3, -0.25);
    monsterGroup.add(leftEye);
    const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), eyeMat);
    rightEye.position.set(0.6, 2.3, 0.25);
    monsterGroup.add(rightEye);
    // Красное свечение от глаз
    const eyeLight = new THREE.PointLight(0xff0000, 3, 10);
    eyeLight.position.set(0.8, 2.3, 0);
    monsterGroup.add(eyeLight);

    monsterMesh = monsterGroup;
    monsterMesh.position.set(-11.5, 3.0, 0); // Прячется за окном
    monsterMesh.visible = false;
    scene.add(monsterMesh);

    // Телевизор (Тумба + Экран) Z = -9
    // Если модели загрузились — используем их вместо процедурных боксов
    if (loadedAssets.tvStandModel) {
        const stand = loadedAssets.tvStandModel.clone();
        // Модель psx_tv_stand нормализована в границах ~[-1,1] — масштабируем под нужный размер тумбы (4x2x2)
        stand.scale.set(2.0, 1.0, 1.0);
        stand.position.set(0, 1, -9);
        stand.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        scene.add(stand);
    } else {
        const tvBaseGeo = new THREE.BoxGeometry(4, 2, 2);
        const tvBase = new THREE.Mesh(tvBaseGeo, woodMat);
        tvBase.position.set(0, 1, -9);
        tvBase.castShadow = true;
        scene.add(tvBase);
    }

    if (loadedAssets.tvModel) {
        tvMesh = loadedAssets.tvModel.clone();
        // Модель vintage_tv нормализована в границах ~[-1,1] — подгоняем под прежний размер корпуса (3x2.5x1.5)
        tvMesh.scale.set(1.5, 1.25, 0.75);
        tvMesh.position.set(0, 3.0, -9);
        tvMesh.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
        scene.add(tvMesh);
    } else {
        const tvBodyGeo = new THREE.BoxGeometry(3, 2.5, 1.5);
        tvMesh = new THREE.Mesh(tvBodyGeo, metalMat);
        tvMesh.position.set(0, 3.25, -9);
        tvMesh.castShadow = true;
        scene.add(tvMesh);
    }

    // Невидимая плоскость поверх экрана — управляет свечением при событии ТВ
    // (проще и надёжнее, чем искать нужный material внутри иерархии GLTF-модели)
    tvScreenMat = new THREE.MeshBasicMaterial({ color: 0x000000 }); // Изначально выключен
    const tvScreenGeo = new THREE.PlaneGeometry(2.6, 2.0);
    const tvScreen = new THREE.Mesh(tvScreenGeo, tvScreenMat);
    tvScreen.position.set(0, 3.25, -8.24);
    scene.add(tvScreen);

    // Свет от ТВ (изначально 0)
    tvLight = new THREE.PointLight(0xffffff, 0, 15);
    tvLight.position.set(0, 3.5, -7);
    scene.add(tvLight);

    // Шкаф (для прятанья) X = 8, Z = -8
    const wardGeo = new THREE.BoxGeometry(3, 8, 3);
    wardrobeMesh = new THREE.Mesh(wardGeo, woodMat);
    wardrobeMesh.position.set(8, 4, -8);
    wardrobeMesh.castShadow = true;
    wardrobeMesh.receiveShadow = true;
    wardrobeMesh.userData = { type: 'wardrobe' };
    scene.add(wardrobeMesh);

    // Кровать (укрытие) — в углу у окна, X = -8, Z = 7
    if (loadedAssets.bedModel) {
        bedMesh = loadedAssets.bedModel.clone();
        // Модель old_dirty_bed нормализована в границах ~[-1,1] — масштабируем под габариты кровати ~4x1.6x2.4
        bedMesh.scale.set(2.0, 0.8, 1.2);
        bedMesh.position.set(-8, 0.8, 7);
        bedMesh.rotation.y = Math.PI / 2; // изголовьем к окну
        bedMesh.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        scene.add(bedMesh);
    } else {
        const bedGeo = new THREE.BoxGeometry(2.4, 1.6, 4);
        bedMesh = new THREE.Mesh(bedGeo, woodMat);
        bedMesh.position.set(-8, 0.8, 7);
        bedMesh.castShadow = true;
        bedMesh.receiveShadow = true;
        scene.add(bedMesh);
    }
    // Невидимый хитбокс для взаимодействия "спрятаться под кровать"
    bedHitbox = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 4.2), new THREE.MeshBasicMaterial({ visible: false }));
    bedHitbox.position.set(-8, 0.9, 7);
    bedHitbox.userData = { type: 'bed' };
    scene.add(bedHitbox);

    // Электрический щиток X = 0, Z = 9.9
    const fuseGroup = new THREE.Group();
    fuseGroup.position.set(0, 5, 9.85);
    
    // Корпус щитка
    const fBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.2, 0.2), metalMat);
    fBase.castShadow = true;
    fuseGroup.add(fBase);

    // Внутренняя темная панель
    const fPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.0), new THREE.MeshStandardMaterial({color: 0x111111}));
    fPanel.position.set(0, 0, 0.105);
    fuseGroup.add(fPanel);

    // Маленькие черные тумблеры
    const brGeo = new THREE.BoxGeometry(0.1, 0.3, 0.15);
    const brMat = new THREE.MeshStandardMaterial({color: 0x050505});
    for(let i=0; i<5; i++) {
        let br = new THREE.Mesh(brGeo, brMat);
        br.position.set(-0.4 + i*0.2, 0.4, 0.12);
        fuseGroup.add(br);
    }

    // Главный рубильник (красный)
    const mainSwGeo = new THREE.BoxGeometry(0.2, 0.5, 0.2);
    const mainSwMat = new THREE.MeshStandardMaterial({color: 0x770000, roughness: 0.5}); 
    const mainSwitch = new THREE.Mesh(mainSwGeo, mainSwMat);
    mainSwitch.position.set(0.3, -0.4, 0.12);
    mainSwitch.rotation.x = Math.PI / 4; // Изначально включен (вверх)
    fuseGroup.add(mainSwitch);

    // Желтая предупреждающая наклейка
    const warnGeo = new THREE.PlaneGeometry(0.5, 0.3);
    const warnMat = new THREE.MeshBasicMaterial({color: 0xaa8800}); 
    const warn = new THREE.Mesh(warnGeo, warnMat);
    warn.position.set(-0.3, -0.5, 0.11);
    fuseGroup.add(warn);

    scene.add(fuseGroup);

    // Невидимый хитбокс для взаимодействия
    fuseboxMesh = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.5, 0.5), new THREE.MeshBasicMaterial({visible: false}));
    fuseboxMesh.position.copy(fuseGroup.position);
    fuseboxMesh.userData = { type: 'fusebox', switchObj: mainSwitch };
    scene.add(fuseboxMesh);

    // Стол с запиской
    const tableGeo = new THREE.BoxGeometry(2, 2.5, 2);
    const table = new THREE.Mesh(tableGeo, woodMat);
    table.position.set(-8, 1.25, -8);
    table.castShadow = true;
    scene.add(table);

    const noteGeo = new THREE.PlaneGeometry(0.8, 1.1);
    const noteMaterial = new THREE.MeshStandardMaterial({ color: 0xfffdd0 }); // Желтоватая бумага
    noteMesh = new THREE.Mesh(noteGeo, noteMaterial);
    noteMesh.position.set(-8, 2.51, -8);
    noteMesh.rotation.x = -Math.PI / 2;
    noteMesh.rotation.z = Math.random();
    noteMesh.userData = { type: 'note' };
    scene.add(noteMesh);

    // Динамические часы на стене (Используем CanvasTexture)
    const clockCanvas = document.createElement('canvas');
    clockCanvas.width = 256; clockCanvas.height = 128;
    clockCtx = clockCanvas.getContext('2d');
    clockTex = new THREE.CanvasTexture(clockCanvas);
    clockMat = new THREE.MeshBasicMaterial({ map: clockTex });
    const clockMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 0.1), clockMat);
    clockMesh.position.set(-5, 7, -9.9);
    scene.add(clockMesh);
    updateClockTexture("00:00");
}

function updateClockTexture(timeStr) {
    if (!clockCtx) return;
    clockCtx.fillStyle = '#0a0a0a';
    clockCtx.fillRect(0, 0, 256, 128);
    
    // Эффект свечения цифровых часов
    clockCtx.shadowBlur = 10;
    clockCtx.shadowColor = '#ff0000';
    clockCtx.fillStyle = '#ff0000';
    clockCtx.font = 'bold 80px "Courier New"';
    clockCtx.textAlign = 'center';
    clockCtx.textBaseline = 'middle';
    clockCtx.fillText(timeStr, 128, 64);
    clockCtx.shadowBlur = 0; // Сброс
    
    clockTex.needsUpdate = true;
}

/** ==========================================
 * УПРАВЛЕНИЕ И ВЗАИМОДЕЙСТВИЕ
 * ========================================== */
function setupControls() {
    document.addEventListener('mousemove', (e) => {
        if (document.pointerLockElement === document.body && gameActive && !isHidden) {
            yaw -= e.movementX * 0.002;
            pitch -= e.movementY * 0.002;
            pitch = Math.max(-Math.PI/2 + 0.1, Math.min(Math.PI/2 - 0.1, pitch));
            camera.rotation.set(pitch, yaw, 0, 'YXZ');
        }
    });

    document.addEventListener('keydown', (e) => {
        const key = e.key.toLowerCase();
        if (key === 'w' || key === 'ц') moveState.w = true;
        if (key === 'a' || key === 'ф') moveState.a = true;
        if (key === 's' || key === 'ы') moveState.s = true;
        if (key === 'd' || key === 'в') moveState.d = true;
    });

    document.addEventListener('keyup', (e) => {
        const key = e.key.toLowerCase();
        if (key === 'w' || key === 'ц') moveState.w = false;
        if (key === 'a' || key === 'ф') moveState.a = false;
        if (key === 's' || key === 'ы') moveState.s = false;
        if (key === 'd' || key === 'в') moveState.d = false;
    });

    document.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return; // Только ЛКМ
        
        // Скрытие записки при клике
        const noteUI = document.getElementById('note-ui');
        if (noteUI.style.display === 'block') {
            noteUI.style.display = 'none';
            return;
        }

        if (document.pointerLockElement !== document.body && gameActive && !isPaused) {
            safeRequestPointerLock();
            return;
        }

        if (hoveredObject && gameActive && !isHidden && !isPaused) {
            handleInteraction(hoveredObject);
        }
    });

    // Обработчик паузы при выходе из PointerLock (нажатие ESC)
    document.addEventListener('pointerlockchange', () => {
        if (gameActive) {
            if (document.pointerLockElement === document.body) {
                // Возврат в игру
                isPaused = false;
                document.getElementById('pause-screen').style.display = 'none';
                if (audioCtx.state === 'suspended') audioCtx.resume();
            } else {
                // Пауза (нажат ESC)
                isPaused = true;
                document.getElementById('pause-screen').style.display = 'flex';
                if (audioCtx.state === 'running') audioCtx.suspend();
            }
        }
    });

    if (isTouchDevice) {
        setupTouchControls();
    }
}

/** ==========================================
 * СЕНСОРНОЕ УПРАВЛЕНИЕ (джойстик, взгляд свайпом, кнопка действия/паузы)
 * ========================================== */
function setupTouchControls() {
    document.body.classList.add('touch-device');

    const joystickZone = document.getElementById('joystick-zone');
    const joystickBase = document.getElementById('joystick-base');
    const joystickStick = document.getElementById('joystick-stick');
    const btnAction = document.getElementById('btn-touch-action');
    const btnPause = document.getElementById('btn-touch-pause');
    const noteUI = document.getElementById('note-ui');

    const maxStickDist = 45; // px, радиус хода стика от центра базы
    let baseX = 0, baseY = 0;

    // Пересчитываем реальный центр базы (она зафиксирована через CSS: left 18%, bottom 14%)
    function getJoystickBaseCenter() {
        const rect = joystickBase.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }

    // --- Джойстик (левая часть экрана) — перемещение ---
    // База зафиксирована на месте; палец может коснуться в любой точке зоны,
    // стик просто "тянется" в сторону касания от центра фиксированной базы.
    joystickZone.addEventListener('touchstart', (e) => {
        if (joystickTouchId !== null) return;
        const touch = e.changedTouches[0];
        joystickTouchId = touch.identifier;

        const center = getJoystickBaseCenter();
        baseX = center.x;
        baseY = center.y;

        joystickBase.classList.add('active');

        // Сразу применяем смещение от текущей точки касания
        applyJoystickTouch(touch.clientX, touch.clientY);
    }, { passive: true });

    function applyJoystickTouch(touchX, touchY) {
        let dx = touchX - baseX;
        let dy = touchY - baseY;
        const dist = Math.min(Math.hypot(dx, dy), maxStickDist);
        const angle = Math.atan2(dy, dx);
        const clampedX = Math.cos(angle) * dist;
        const clampedY = Math.sin(angle) * dist;

        joystickStick.style.transform = `translate(calc(-50% + ${clampedX}px), calc(-50% + ${clampedY}px))`;

        // Нормализованный вектор ввода (-1..1)
        joystickVec.x = clampedX / maxStickDist;
        joystickVec.y = clampedY / maxStickDist;
    }

    joystickZone.addEventListener('touchmove', (e) => {
        for (const touch of e.changedTouches) {
            if (touch.identifier !== joystickTouchId) continue;
            applyJoystickTouch(touch.clientX, touch.clientY);
        }
    }, { passive: true });

    function releaseJoystick(e) {
        for (const touch of e.changedTouches) {
            if (touch.identifier !== joystickTouchId) continue;
            joystickTouchId = null;
            joystickVec.x = 0;
            joystickVec.y = 0;
            joystickBase.classList.remove('active');
            joystickStick.style.transform = 'translate(-50%, -50%)';
        }
    }
    joystickZone.addEventListener('touchend', releaseJoystick, { passive: true });
    joystickZone.addEventListener('touchcancel', releaseJoystick, { passive: true });

    // --- Взгляд (свайп по правой части экрана, вместо мыши) ---
    document.addEventListener('touchstart', (e) => {
        for (const touch of e.changedTouches) {
            // Игнорируем касания на джойстике и кнопках
            if (touch.clientX < window.innerWidth * 0.45) continue;
            if (lookTouchId !== null) continue;
            lookTouchId = touch.identifier;
            lastLookX = touch.clientX;
            lastLookY = touch.clientY;
        }
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
        if (!gameActive || isHidden || isPaused) return;
        for (const touch of e.changedTouches) {
            if (touch.identifier !== lookTouchId) continue;
            const movementX = touch.clientX - lastLookX;
            const movementY = touch.clientY - lastLookY;
            lastLookX = touch.clientX;
            lastLookY = touch.clientY;

            yaw -= movementX * touchLookSensitivity * 2.2;
            pitch -= movementY * touchLookSensitivity * 2.2;
            pitch = Math.max(-Math.PI/2 + 0.1, Math.min(Math.PI/2 - 0.1, pitch));
            camera.rotation.set(pitch, yaw, 0, 'YXZ');
        }
    }, { passive: true });

    function releaseLook(e) {
        for (const touch of e.changedTouches) {
            if (touch.identifier === lookTouchId) lookTouchId = null;
        }
    }
    document.addEventListener('touchend', releaseLook, { passive: true });
    document.addEventListener('touchcancel', releaseLook, { passive: true });

    // --- Кнопка действия (замена ЛКМ): закрыть записку / спрятаться / включить щиток ---
    btnAction.addEventListener('touchstart', (e) => {
        e.preventDefault();

        if (noteUI.style.display === 'block') {
            noteUI.style.display = 'none';
            return;
        }

        if (!gameActive) return;

        if (hoveredObject && !isHidden && !isPaused) {
            handleInteraction(hoveredObject);
        }
    }, { passive: false });

    // Тап по записке тоже закрывает её (удобнее на маленьком экране)
    noteUI.addEventListener('touchstart', () => {
        noteUI.style.display = 'none';
    }, { passive: true });

    // --- Кнопка паузы ---
    btnPause.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (!gameActive) return;
        isPaused = !isPaused;
        document.getElementById('pause-screen').style.display = isPaused ? 'flex' : 'none';
        if (isPaused) {
            if (audioCtx.state === 'running') audioCtx.suspend();
        } else {
            if (audioCtx.state === 'suspended') audioCtx.resume();
        }
    }, { passive: false });

    // Кнопка "Продолжить" на паузе — для тач-устройств не запрашивает pointer lock
    document.getElementById('btn-resume').addEventListener('touchstart', (e) => {
        e.preventDefault();
        isPaused = false;
        document.getElementById('pause-screen').style.display = 'none';
        if (audioCtx.state === 'suspended') audioCtx.resume();
    }, { passive: false });
}

/** ==========================================
 * ПРОВЕРКА ОРИЕНТАЦИИ ЭКРАНА (требуем горизонтальное положение)
 * ========================================== */
function checkOrientation() {
    if (!isTouchDevice) return;
    const rotateScreen = document.getElementById('rotate-screen');
    const isPortrait = window.innerHeight > window.innerWidth;

    if (isPortrait) {
        rotateScreen.classList.add('orientation-portrait');
        rotateScreen.style.display = 'flex';
        if (gameActive && !isPaused) {
            isPaused = true;
            if (audioCtx && audioCtx.state === 'running') audioCtx.suspend();
        }
    } else {
        rotateScreen.classList.remove('orientation-portrait');
        rotateScreen.style.display = 'none';
    }
}

window.addEventListener('resize', checkOrientation);
window.addEventListener('orientationchange', checkOrientation);
document.addEventListener('DOMContentLoaded', checkOrientation);
if (document.readyState !== 'loading') checkOrientation();

// Функция проверки коллизий с мебелью и стенами
function checkCollision(pos) {
    const pr = 0.8; // Радиус игрока (отступ от объектов)

    if (introActive) {
        // --- Коллизии в коридоре пролога ---
        // Стены коридора: X от -1.5 до 1.5 (ширина 5, минус отступ), Z от 10 до 24
        if (pos.x < -1.5 + pr || pos.x > 1.5 - pr) return true;
        if (pos.z > 40 - pr) return true; // тупик в конце коридора

        // Дверной проём на Z=10: пока дверь не открыта достаточно, это стена
        if (pos.z < 10 + pr) {
            if (doorOpenAmount < 0.35) return true; // дверь ещё закрыта/чуть приоткрыта — не пройти
        }
        return false;
    }

    // --- Коллизии в комнате ---
    // Стены комнаты (границы -9 до 9 по X, -9 до 9.9 по Z)
    if (pos.x < -9 + pr || pos.x > 9 - pr) return true;
    if (pos.z < -9 + pr) return true;
    // Задняя стена (Z=10) — дверной проём пролога закрывается за спиной, как только игрок
    // оказался в комнате: назад в коридор вернуться нельзя (комната "без дверей", как задумано)
    if (pos.z > 9.9 - pr) return true;

    // Щиток на стене у входа (координаты совпадают с fuseGroup.position: 0, 5, 9.85)
    // Плоский объект у самой стены — не даём проходить сквозь него
    if (pos.x > 0 - 1.0 - pr && pos.x < 0 + 1.0 + pr && pos.z > 9.85 - 0.4 - pr && pos.z < 9.85 + 0.4 + pr) return true;

    // Шкаф: центр (8, 4, -8), ширина 3, глубина 3
    if (pos.x > 8 - 1.5 - pr && pos.x < 8 + 1.5 + pr && pos.z > -8 - 1.5 - pr && pos.z < -8 + 1.5 + pr) return true;
    
    // Тумбочка с ТВ: центр (0, 1, -9), ширина 4, глубина 2
    if (pos.x > 0 - 2.0 - pr && pos.x < 0 + 2.0 + pr && pos.z > -9 - 1.0 - pr && pos.z < -9 + 1.0 + pr) return true;
    
    // Стол с запиской: центр (-8, 1.25, -8), ширина 2, глубина 2
    if (pos.x > -8 - 1.0 - pr && pos.x < -8 + 1.0 + pr && pos.z > -8 - 1.0 - pr && pos.z < -8 + 1.0 + pr) return true;

    // Кровать: центр (-8, ..., 7), ширина 2.6 (по X после поворота), длина 4.2 (по Z)
    if (!isHidden && pos.x > -8 - 1.3 - pr && pos.x < -8 + 1.3 + pr && pos.z > 7 - 2.1 - pr && pos.z < 7 + 2.1 + pr) return true;
    
    return false; // Нет коллизии
}

function handleInteraction(obj) {
    const type = obj.userData.type;

    if (type === 'door') {
        openDoorAndEnter();
    }
    else if (type === 'note') {
        document.getElementById('note-ui').style.display = 'block';
    } 
    else if (type === 'wardrobe') {
        if (currentEvent === EVENTS.TV) {
            isHidden = true;
            document.getElementById('blackout').style.display = 'flex';
        }
    }
    else if (type === 'fusebox') {
        playSwitchSound(); // Воспроизводим звук переключателя
        if (currentEvent === EVENTS.FUSE) {
            // Поднимаем рубильник вверх
            if (obj.userData.switchObj) {
                obj.userData.switchObj.rotation.x = Math.PI / 4;
            }
            endEvent();
        }
    }
}

/** ==========================================
 * ИГРОВАЯ ЛОГИКА И СОБЫТИЯ
 * ========================================== */
function formatTime(seconds) {
    // 0 сек = 00:00, 360 сек = 06:00. Каждые 60 сек = 1 час.
    let h = Math.floor(seconds / 60);
    let m = Math.floor((seconds % 60) * (60/60)); // Игровые минуты идут так же как реальные секунды в часе
    return `0${h}:${m < 10 ? '0' : ''}${m}`;
}

function triggerRandomEvent() {
    if (currentEvent !== EVENTS.NONE || isHidden) return;
    
    // Выбираем случайное событие, исключая то, которое было последним
    let possibleEvents = [EVENTS.TV, EVENTS.WINDOW, EVENTS.FUSE];
    possibleEvents = possibleEvents.filter(e => e !== lastEvent);
    
    const randIndex = Math.floor(Math.random() * possibleEvents.length);
    const chosenEvent = possibleEvents[randIndex];
    
    lastEvent = chosenEvent; // Запоминаем для следующего раза

    if (chosenEvent === EVENTS.TV) {
        startEventTV();
    } else if (chosenEvent === EVENTS.WINDOW) {
        startEventWindow();
    } else if (chosenEvent === EVENTS.FUSE) {
        startEventFuse();
    }
}

function startEventTV() {
    currentEvent = EVENTS.TV;
    eventTimer = 10; // 10 секунд чтобы спрятаться
    tvScreenMat.color.setHex(0xffffff);
    tvLight.intensity = 1.5;
    playTVNoise(true);
}

function startEventWindow() {
    currentEvent = EVENTS.WINDOW;
    eventTimer = 5; // Событие длится 5 секунд
    eventSubTimer = 0; // Время непрерывного взгляда на окно
    monsterMesh.visible = true; // Показываем монстра
    playKnock();
}

function startEventFuse() {
    currentEvent = EVENTS.FUSE;
    eventTimer = 15; // 15 секунд чтобы найти щиток
    mainLight.intensity = 0.05; // Почти полная темнота
    ambientLight.intensity = 0.02; // Выключаем фоновый свет
    if (tvLight) tvLight.intensity = 0;
    
    // Опускаем рубильник вниз
    if (fuseboxMesh.userData.switchObj) {
        fuseboxMesh.userData.switchObj.rotation.x = -Math.PI / 4;
    }
}

function endEvent() {
    currentEvent = EVENTS.NONE;
    tvScreenMat.color.setHex(0x000000);
    tvLight.intensity = 0;
    playTVNoise(false);
    mainLight.intensity = 1.2; // Возвращаем новую яркость
    ambientLight.intensity = 0.8; // Возвращаем новую яркость
    monsterMesh.visible = false; // Прячем монстра
    
    if (isHidden) {
        isHidden = false;
        document.getElementById('blackout').style.display = 'none';
    }
    
    // Планируем следующее событие через 10-20 секунд (было 30-50)
    nextEventTriggerTime = gameTimeSeconds + 10 + Math.random() * 10;
}

/** ==========================================
 * ПРОЦЕДУРНАЯ ОТРИСОВКА СКРИМЕРОВ (Canvas 2D)
 * ========================================== */

/** Рисует силуэт гуманоидной фигуры ("монстра") с заданными пропорциями и цветом.
 *  cx, cy — центр фигуры (примерно на уровне груди), scale — общий масштаб,
 *  leanX/leanY — небольшой наклон/смещение головы для "органичности" */
function drawMonsterSilhouette(ctx, cx, cy, scale, options) {
    const opts = Object.assign({
        fillColor: '#000000',
        eyeColor: '#ffffff',
        eyeGlow: 'rgba(255,255,255,0.9)',
        headTilt: 0,
        mouthOpen: 0.6,
        limbs: true
    }, options || {});

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.rotate(opts.headTilt * 0.08);

    ctx.fillStyle = opts.fillColor;

    // Торс (вытянутый овал)
    ctx.beginPath();
    ctx.ellipse(0, 90, 55, 110, 0, 0, Math.PI * 2);
    ctx.fill();

    // Руки — длинные, тонкие, слегка согнутые (жуткие пропорции)
    if (opts.limbs) {
        ctx.lineWidth = 16;
        ctx.strokeStyle = opts.fillColor;
        ctx.lineCap = 'round';
        // Левая рука
        ctx.beginPath();
        ctx.moveTo(-45, 40);
        ctx.quadraticCurveTo(-100, 90, -85, 190);
        ctx.stroke();
        // Правая рука
        ctx.beginPath();
        ctx.moveTo(45, 40);
        ctx.quadraticCurveTo(100, 90, 85, 190);
        ctx.stroke();
    }

    // Голова (вытянутый овал, чуть уже торса)
    ctx.beginPath();
    ctx.ellipse(0, -60, 48, 62, 0, 0, Math.PI * 2);
    ctx.fill();

    // Рот — тёмный провал
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, -30, 16 * opts.mouthOpen, 22 * opts.mouthOpen, 0, 0, Math.PI * 2);
    ctx.fill();

    // Глаза — светящиеся точки
    const eyeY = -68;
    const eyeDX = 20;
    [-1, 1].forEach(side => {
        const ex = side * eyeDX;
        const grad = ctx.createRadialGradient(ex, eyeY, 0, ex, eyeY, 22);
        grad.addColorStop(0, opts.eyeGlow);
        grad.addColorStop(0.4, opts.eyeColor);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 22, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = opts.eyeColor;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 7, 0, Math.PI * 2);
        ctx.fill();
    });

    ctx.restore();
}

let jumpscareRAF = null;

/** ТВ: белая фигура резко "выпрыгивает" из центра экрана, будто вылезла из телевизора */
function runScareTV(canvas, ctx, duration, onDone) {
    const start = performance.now();
    function frame(now) {
        const t = Math.min((now - start) / duration, 1);
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        // Затемнённый статичный фон
        ctx.fillStyle = 'rgba(5,5,5,0.6)';
        ctx.fillRect(0, 0, w, h);

        // Резкий поп-ап: масштаб быстро растёт первые 40%, потом лёгкая тряска
        const popT = Math.min(t / 0.35, 1);
        const scale = (0.2 + easeOutBack(popT) * 1.3) * (h / 700);
        const jitterX = t > 0.35 ? (Math.random() - 0.5) * 14 : 0;
        const jitterY = t > 0.35 ? (Math.random() - 0.5) * 14 : 0;

        drawMonsterSilhouette(ctx, w / 2 + jitterX, h / 2 + jitterY, scale, {
            fillColor: '#f2f2f2',
            eyeColor: '#ffffff',
            eyeGlow: 'rgba(255,255,255,1)',
            mouthOpen: 0.8 + Math.sin(t * 40) * 0.15,
            headTilt: Math.sin(t * 30) * 0.3
        });

        // Белая вспышка в первый момент появления
        if (t < 0.12) {
            ctx.fillStyle = `rgba(255,255,255,${(1 - t / 0.12) * 0.7})`;
            ctx.fillRect(0, 0, w, h);
        }

        if (t < 1) {
            jumpscareRAF = requestAnimationFrame(frame);
        } else if (onDone) onDone();
    }
    jumpscareRAF = requestAnimationFrame(frame);
}

/** Окно: тёмная фигура вбегает сбоку экрана к центру, покачиваясь на бегу */
function runScareWindow(canvas, ctx, duration, onDone) {
    const start = performance.now();
    const fromLeft = Math.random() < 0.5;
    function frame(now) {
        const t = Math.min((now - start) / duration, 1);
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        ctx.fillStyle = 'rgba(8,4,10,0.55)';
        ctx.fillRect(0, 0, w, h);

        // Позиция по X: вбегает с одного края к центру за первые 55% времени, потом рывком ближе к камере
        const runT = Math.min(t / 0.55, 1);
        const eased = easeInQuad(runT);
        const startX = fromLeft ? -w * 0.25 : w * 1.25;
        const endX = w / 2;
        const cx = startX + (endX - startX) * eased;

        // "Бег" — покачивание вверх-вниз
        const bob = Math.sin(t * 26) * 18 * (1 - runT * 0.3);
        const cy = h / 2 + bob;

        const scale = (0.5 + eased * 1.1) * (h / 700);

        drawMonsterSilhouette(ctx, cx, cy, scale, {
            fillColor: '#0a0a0a',
            eyeColor: '#dabaff',
            eyeGlow: 'rgba(170,100,255,0.9)',
            mouthOpen: 0.5,
            headTilt: Math.sin(t * 22) * 0.4,
            limbs: true
        });

        if (t < 1) {
            jumpscareRAF = requestAnimationFrame(frame);
        } else if (onDone) onDone();
    }
    jumpscareRAF = requestAnimationFrame(frame);
}

/** Щиток: фигура резко надвигается из темноты по центру, будто бежит прямо на камеру */
function runScareFuse(canvas, ctx, duration, onDone) {
    const start = performance.now();
    function frame(now) {
        const t = Math.min((now - start) / duration, 1);
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        // Почти полная темнота, чуть подсвечена в центре
        ctx.fillStyle = '#020202';
        ctx.fillRect(0, 0, w, h);

        const growT = Math.min(t / 0.6, 1);
        const scale = (0.15 + easeInQuad(growT) * 1.8) * (h / 700);
        const jitterX = (Math.random() - 0.5) * 10;
        const jitterY = (Math.random() - 0.5) * 10;

        drawMonsterSilhouette(ctx, w / 2 + jitterX, h / 2 + jitterY, scale, {
            fillColor: '#000000',
            eyeColor: '#ffcc55',
            eyeGlow: 'rgba(255,200,80,0.95)',
            mouthOpen: 0.7,
            headTilt: Math.sin(t * 18) * 0.2,
            limbs: true
        });

        if (t < 1) {
            jumpscareRAF = requestAnimationFrame(frame);
        } else if (onDone) onDone();
    }
    jumpscareRAF = requestAnimationFrame(frame);
}

function easeOutBack(x) {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}
function easeInQuad(x) { return x * x; }

function triggerGameOver() {
    gameActive = false;
    document.exitPointerLock();
    playTVNoise(false);
    playJumpscare(currentEvent);

    const goScreen = document.getElementById('game-over-screen');
    const canvas = document.getElementById('jumpscare-canvas');
    const ctx = canvas.getContext('2d');

    // Подгоняем canvas под реальный размер экрана. Рисуем в логических CSS-пикселях —
    // canvas.width/height хранят физические (умноженные на DPR) пиксели, а ctx.scale(dpr,dpr)
    // делает так, что все дальнейшие вызовы рисования используют CSS-координаты.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = window.innerWidth, cssH = window.innerHeight;
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);

    if (jumpscareRAF) cancelAnimationFrame(jumpscareRAF);

    goScreen.style.display = 'flex';
    goScreen.style.opacity = '1';
    goScreen.classList.remove('show-text');
    canvas.classList.remove('play');
    void canvas.offsetWidth; // форсируем reflow, чтобы CSS-анимация тряски перезапустилась
    canvas.classList.add('play');

    // Функции отрисовки используют canvas.width/height как логические размеры,
    // поэтому передаём объект с CSS-размерами (реальный canvas уже смасштабирован через ctx.scale)
    const logicalCanvas = { width: cssW, height: cssH };

    let drawFn = runScareTV;
    if (currentEvent === EVENTS.WINDOW) drawFn = runScareWindow;
    else if (currentEvent === EVENTS.FUSE) drawFn = runScareFuse;

    drawFn(logicalCanvas, ctx, 900, () => {});

    // Красный "флэш"-фон появляется, когда скример уже почти закончился
    setTimeout(() => { goScreen.classList.add('flash'); }, 900);

    // Текст и кнопка появляются только ПОСЛЕ полного скримера (0.9с анимации + пауза)
    setTimeout(() => { goScreen.classList.add('show-text'); }, 1300);
}

function triggerWin() {
    gameActive = false;
    document.exitPointerLock();
    playTVNoise(false);
    if(ambientOsc) ambientOsc.stop();
    
    mainLight.color.setHex(0xffaa55);
    mainLight.intensity = 1.5;
    ambientLight.color.setHex(0xffaa55);
    ambientLight.intensity = 1.0;
    scene.fog.color.setHex(0x332211);
    
    playWinSound();
    
    document.getElementById('win-screen').style.display = 'flex';
    setTimeout(() => { document.getElementById('win-screen').style.opacity = '1'; }, 50);
}

function updateEvents(delta) {
    if (currentEvent === EVENTS.NONE) return;

    eventTimer -= delta;

    switch (currentEvent) {
        case EVENTS.TV:
            if (eventTimer <= 0) {
                if (isHidden) {
                    endEvent(); // Выжил!
                } else {
                    triggerGameOver(); // Не спрятался
                }
            }
            break;

        case EVENTS.WINDOW:
            // Анимация монстра
            if (monsterMesh.visible) {
                monsterMesh.position.y = 3.5 + Math.sin(Date.now() * 0.005) * 0.1;
                monsterMesh.position.z = Math.sin(Date.now() * 0.002) * 0.3;
            }

            // Проверка, смотрит ли игрок в окно
            const camDir = new THREE.Vector3();
            camera.getWorldDirection(camDir);
            const windowDir = new THREE.Vector3(-1, 0, 0); // Окно слева (X=-10)
            
            // Dot product оценивает совпадение направлений
            if (camDir.dot(windowDir) > 0.7) { 
                eventSubTimer += delta;
                if (eventSubTimer > 1.0) { // Смотрел дольше 1 секунды
                    triggerGameOver();
                }
            } else {
                eventSubTimer = Math.max(0, eventSubTimer - delta * 2); // Быстро убывает если отвернулся
            }

            if (eventTimer <= 0) {
                endEvent(); // Успешно проигнорировал окно
            }
            break;

        case EVENTS.FUSE:
            if (eventTimer <= 0) {
                triggerGameOver(); // Не успел включить свет
            }
            break;
    }
}

/** ==========================================
 * ГЛАВНЫЙ ЦИКЛ (Update & Render)
 * ========================================== */
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);

    const delta = clock.getDelta();

    if (gameActive && !isPaused) {
        if (!introActive) {
            // --- Обновление времени ---
            gameTimeSeconds += delta;
            updateClockTexture(formatTime(gameTimeSeconds));

            if (gameTimeSeconds >= MAX_TIME) {
                triggerWin();
            }

            // --- Триггер новых событий ---
            if (gameTimeSeconds >= nextEventTriggerTime && currentEvent === EVENTS.NONE) {
                triggerRandomEvent();
            }

            // --- Обновление текущего события ---
            updateEvents(delta);
        }

        // --- Движение игрока (работает и в коридоре пролога, и в комнате) ---
        if (!isHidden) {
            const forward = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
            const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
            
            const moveVec = new THREE.Vector3();
            if (moveState.w) moveVec.add(forward);
            if (moveState.s) moveVec.sub(forward);
            if (moveState.a) moveVec.sub(right);
            if (moveState.d) moveVec.add(right);

            // Ввод с виртуального джойстика (мобильные устройства)
            if (joystickVec.x !== 0 || joystickVec.y !== 0) {
                moveVec.add(forward.clone().multiplyScalar(-joystickVec.y));
                moveVec.add(right.clone().multiplyScalar(joystickVec.x));
            }

            if (moveVec.lengthSq() > 1) moveVec.normalize();
            moveVec.multiplyScalar(playerSpeed * delta);
            
            // Проверка коллизий и движение (отдельно по осям для скольжения вдоль объектов)
            const testX = camera.position.clone();
            testX.x += moveVec.x;
            if (!checkCollision(testX)) camera.position.x += moveVec.x;

            const testZ = camera.position.clone();
            testZ.z += moveVec.z;
            if (!checkCollision(testZ)) camera.position.z += moveVec.z;

            // --- Рейкастинг для взаимодействия ---
            raycaster.setFromCamera(centerVector, camera);
            const interactables = introActive
                ? [doorHitbox]
                : [wardrobeMesh, fuseboxMesh, noteMesh];
            const intersects = raycaster.intersectObjects(interactables);
            
            const hint = document.getElementById('interaction-hint');
            if (intersects.length > 0 && intersects[0].distance < 4.0) {
                hoveredObject = intersects[0].object;
                let text = "";
                if (hoveredObject.userData.type === 'door') text = "ЛКМ - Открыть дверь";
                else if (hoveredObject.userData.type === 'note') text = "ЛКМ - Читать записку";
                else if (hoveredObject.userData.type === 'wardrobe') text = "ЛКМ - Спрятаться";
                else if (hoveredObject.userData.type === 'fusebox') text = "ЛКМ - Включить щиток";
                
                hint.innerText = text;
                hint.style.display = 'block';
            } else {
                hoveredObject = null;
                hint.style.display = 'none';
            }
        }
    } // Конец if (gameActive && !isPaused)

    // --- Рендеринг с постпроцессингом ---
    renderer.setRenderTarget(renderTarget);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    
    postMaterial.uniforms.time.value += delta;
    renderer.render(postScene, postCamera);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderTarget.setSize(window.innerWidth, window.innerHeight);
}

/** ==========================================
 * ИНИЦИАЛИЗАЦИЯ
 * ========================================== */

// На тач-устройствах Pointer Lock либо не нужен (взгляд через свайп),
// либо не поддерживается браузером — поэтому запрашиваем его только на desktop.
function safeRequestPointerLock() {
    if (isTouchDevice) return;
    document.body.requestPointerLock();
}

// Запрашивает полноэкранный режим (кросс-браузерно), чтобы скрыть адресную строку
// и другие элементы UI браузера — особенно важно на мобилках в горизонтальной ориентации.
function requestFullscreen() {
    const el = document.documentElement;
    const request = el.requestFullscreen || el.webkitRequestFullscreen ||
                     el.mozRequestFullScreen || el.msRequestFullscreen;
    if (request) {
        request.call(el).catch(() => {
            // Некоторые браузеры (напр. iOS Safari) могут отклонить запрос — это не критично,
            // игра продолжает работать в обычном окне.
        });
    }
    // Пытаемся также залочить ориентацию в альбомную, если API поддерживается
    if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {});
    }
}

function startGame() {
    document.getElementById('start-screen').style.display = 'none';
    requestFullscreen();
    initAudio();

    // Показываем экран загрузки, пока подгружаются 3D-модели и текстуры (assets/)
    const loadingScreen = document.getElementById('loading-screen');
    const loadingBar = document.getElementById('loading-bar-fill');
    loadingScreen.style.display = 'flex';
    if (loadingBar) loadingBar.style.width = '0%';

    loadAllAssets((progress) => {
        if (loadingBar) loadingBar.style.width = Math.round(progress * 100) + '%';
    }).then(() => {
        loadingScreen.style.display = 'none';
        init3D();
        gameActive = true;
        clock.start();
        safeRequestPointerLock();
        checkOrientation();
        animate();
    });
}

document.getElementById('btn-start').addEventListener('click', startGame);
document.getElementById('btn-start').addEventListener('touchend', (e) => {
    e.preventDefault();
    startGame();
}, { passive: false });

function resetGame() {
    // Сброс времени и логики
    gameTimeSeconds = 0;
    currentEvent = EVENTS.NONE;
    lastEvent = EVENTS.NONE; // Сбрасываем память событий
    isHidden = false;
    isPaused = false;
    eventTimer = 0;
    eventSubTimer = 0;
    nextEventTriggerTime = 45;
    
    // Сброс рубильника
    if (fuseboxMesh && fuseboxMesh.userData.switchObj) {
        fuseboxMesh.userData.switchObj.rotation.x = Math.PI / 4;
    }

    // Сброс игрока — снова в коридор пролога, дверь закрыта
    introActive = true;
    doorOpening = false;
    doorOpenAmount = 0;
    if (doorGroup) doorGroup.rotation.y = 0;
    unsealDoorway();
    pitch = 0; yaw = 0;
    camera.position.set(0, 5, 22);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    
    // Сброс визуала сцены
    tvScreenMat.color.setHex(0x000000);
    tvLight.intensity = 0;
    mainLight.color.setHex(0xffdfa0);
    mainLight.intensity = 1.2;
    ambientLight.color.setHex(0x404050);
    ambientLight.intensity = 0.8;
    scene.fog.color.setHex(0x040404);
    if (monsterMesh) monsterMesh.visible = false;
    
    // Сброс UI
    const goScreen = document.getElementById('game-over-screen');
    goScreen.style.display = 'none';
    goScreen.style.opacity = '0';
    goScreen.classList.remove('flash');
    goScreen.classList.remove('show-text');
    if (jumpscareRAF) { cancelAnimationFrame(jumpscareRAF); jumpscareRAF = null; }
    const jumpCanvas = document.getElementById('jumpscare-canvas');
    jumpCanvas.classList.remove('play');
    const jctx = jumpCanvas.getContext('2d');
    jctx.clearRect(0, 0, jumpCanvas.width, jumpCanvas.height);
    document.getElementById('win-screen').style.display = 'none';
    document.getElementById('win-screen').style.opacity = '0';
    document.getElementById('blackout').style.display = 'none';
    document.getElementById('pause-screen').style.display = 'none';
    
    // Сброс Аудио
    if (audioCtx.state === 'suspended') audioCtx.resume();
    playTVNoise(false);
    if (ambientOsc) {
        try { ambientOsc.stop(); } catch(e){}
    }
    initAudio(); // Перезапуск фонового гула
    
    updateClockTexture("00:00");
    
    gameActive = true;
    safeRequestPointerLock();
    checkOrientation();
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        requestFullscreen();
    }
}

document.getElementById('btn-restart').addEventListener('click', resetGame);
document.getElementById('btn-restart-win').addEventListener('click', resetGame);
document.getElementById('btn-restart').addEventListener('touchend', (e) => { e.preventDefault(); resetGame(); }, { passive: false });
document.getElementById('btn-restart-win').addEventListener('touchend', (e) => { e.preventDefault(); resetGame(); }, { passive: false });

document.getElementById('btn-resume').addEventListener('click', () => {
    safeRequestPointerLock();
});


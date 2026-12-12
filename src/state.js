import { EVENTS } from './config.js';

/** Единое изменяемое состояние игры.
 *  Модули импортируют S и работают с его полями — это заменяет прежние глобальные
 *  переменные из одного файла и позволяет не плодить циклические импорты. */
export const S = {
    // Аудио
    audioCtx: null,
    masterGain: null,
    ambientGainNode: null,
    ambientOsc: null,
    tvNoiseNode: null,
    roomMusicNodes: [],

    // Three.js
    scene: null,
    camera: null,
    renderer: null,
    postScene: null,
    postCamera: null,
    postMaterial: null,
    renderTarget: null,
    mainLight: null,
    ambientLight: null,
    roomLampBulb: null,
    windowLight: null,
    tvLight: null,
    doorGlowLight: null,
    corridorLights: [],
    fpsSample: 0,

    // Объекты мира
    roomRoot: null,
    corridorRoot: null,
    doorGroup: null,
    doorRoot: null,
    doorHitbox: null,
    doorSlab: null,
    doorUnderGlow: null,
    wardrobeMesh: null,
    wardHitbox: null,
    fuseboxMesh: null,
    fuseboxGroup: null,
    noteMesh: null,
    bedMesh: null,
    bedHitbox: null,
    tvMesh: null,
    tvScreenMat: null,
    clockCtx: null,
    clockTex: null,
    monster: null,
    dust: null,
    windowMonsterAnchor: null,

    // Дверь / пролог
    introActive: true,
    doorOpening: false,
    doorOpenAmount: 0,
    doorAnim: null,

    // Игра
    gameActive: false,
    isPaused: false,
    gameTimeSeconds: 0,
    quickPlayMode: false,
    isHidden: false,
    isHidingUnderBed: false,
    isHidingInWardrobe: false,

    // Игрок
    pitch: 0,
    yaw: Math.PI / 2,
    moveState: { w: false, a: false, s: false, d: false },
    joystickVec: { x: 0, y: 0 },
    playerSpeed: 8.0,
    preHidePosition: null,
    preHideRotation: null,
    wardrobeOffset: { x: 0, z: 0 },
    walkPhase: 0,
    onDoor: null,
    orientationPause: false,
    isTouchDevice: false,
    controlsBound: false,
    lookTouchId: null,
    joystickTouchId: null,
    lastLookX: 0,
    lastLookY: 0,

    // События
    currentEvent: EVENTS.NONE,
    lastEvent: EVENTS.NONE,
    eventTimer: 0,
    eventSubTimer: 0,
    nextEventTriggerTime: 15,
    monsterState: 'idle',
    monsterPath: [],
    monsterTarget: null,
    monsterAnimTime: 0,

    // Служебное
    animateRunning: false,
    jumpscareRAF: null,
    clockText: '',
    doorCountdownEl: null,
};

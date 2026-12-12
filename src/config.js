/** Общие константы игры */
export const EVENTS = Object.freeze({ NONE: 0, TV: 1, WINDOW: 2, FUSE: 3, VISIT: 4 });

export const MAX_TIME_NORMAL = 360; // 360 сек = 06:00
export const MAX_TIME_QUICK = 150;

export const PLAYER_EYE_HEIGHT = 5.0;
export const PLAYER_RADIUS = 0.8;

export const ROOM = Object.freeze({
    minX: -10, maxX: 10,
    minZ: -10, maxZ: 10,
    height: 10,
    centerX: 0, centerZ: 0,
    doorZ0: 1.9, doorZ1: 4.1, doorHeight: 8,
});

export const CORRIDOR = Object.freeze({
    startX: 10, endX: 40,
    z0: 0.5, z1: 5.5,
    height: 10,
});

/** Базовые интенсивности света в комнате. Держим в одном месте, чтобы сброс игры,
 *  конец события и WIN не возвращали «старую» яркость. */
export const ROOM_LIGHTING = Object.freeze({
    main: 0.9,
    ambient: 0.28,
    window: 0.34,
    bulb: 1.4,
    fuseMain: 0.035,
    fuseAmbient: 0.012,
    fuseWindow: 0.015,
    fuseBulb: 0.04,
});

/** Пресеты качества графики */
export const QUALITY_PRESETS = Object.freeze({
    low: { pixelRatioCap: 1, shadows: false, shadowMapSize: 512, dust: false },
    medium: { pixelRatioCap: 1.5, shadows: true, shadowMapSize: 1024, dust: true },
    high: { pixelRatioCap: 2, shadows: true, shadowMapSize: 2048, dust: true },
});

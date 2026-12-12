/** ==========================================
 * НАСТРОЙКИ (графика, звук) — persist в localStorage
 * ========================================== */
import { S } from './state.js';
import { QUALITY_PRESETS } from './config.js';

const DEFAULT_SETTINGS = {
    quality: 'medium',      // 'low' | 'medium' | 'high'
    shaders: true,          // пост-обработка (хроматическая аберрация, виньетка и т.д.)
    vfx: true,              // VHS/глитч поверх пост-обработки
    quickPlay: false,       // быстрый режим: короче партия, чаще события — для теста скримеров
    masterVolume: 0.8,
    scareVolume: 1.0,
    ambientVolume: 0.5,
};

function loadSettings() {
    try {
        const raw = localStorage.getItem('arenda_settings');
        if (!raw) return Object.assign({}, DEFAULT_SETTINGS);
        const parsed = JSON.parse(raw);
        return Object.assign({}, DEFAULT_SETTINGS, parsed);
    } catch (e) {
        return Object.assign({}, DEFAULT_SETTINGS);
    }
}

export const gameSettings = loadSettings();

function saveSettings() {
    try {
        localStorage.setItem('arenda_settings', JSON.stringify(gameSettings));
    } catch (e) { /* приватный режим браузера может блокировать localStorage — не критично */ }
}

/** Применяет текущие настройки звука к аудио-графу */
export function applyAudioSettings() {
    if (S.masterGain) S.masterGain.gain.value = gameSettings.masterVolume;
    if (S.ambientGainNode) S.ambientGainNode.gain.value = 0.15 * gameSettings.ambientVolume;
}

/** Применяет качество графики к рендереру и сцене (пиксельная плотность, тени) */
export function applyGraphicsQuality() {
    if (!S.renderer) return;
    const preset = QUALITY_PRESETS[gameSettings.quality] || QUALITY_PRESETS.medium;
    S.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatioCap));
    S.renderer.shadowMap.enabled = preset.shadows;

    if (S.mainLight && S.mainLight.shadow) {
        S.mainLight.shadow.mapSize.width = preset.shadowMapSize;
        S.mainLight.shadow.mapSize.height = preset.shadowMapSize;
        if (S.mainLight.shadow.map) {
            S.mainLight.shadow.map.dispose();
            S.mainLight.shadow.map = null;
        }
    }
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('resize'));
}

export function updateSetting(key, value) {
    gameSettings[key] = value;
    saveSettings();

    if (key === 'quality') applyGraphicsQuality();
    if (key === 'masterVolume' || key === 'ambientVolume') applyAudioSettings();
    if (key === 'quickPlay') S.quickPlayMode = value;
}

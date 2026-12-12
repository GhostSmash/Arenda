/** UI: главное меню, правила, настройки, пауза, конец игры. */
import { gameSettings, updateSetting } from './settings.js';
import { t, applyTranslations, setLanguage, getLang } from './i18n.js';
import { resumeGame } from './player/controls.js';
import { setHudVisible } from './hud.js';

let rulesMode = 'view';
let settingsReturnTo = 'start-screen';
let handlers = {};

export function initUI(gameHandlers) {
    handlers = gameHandlers || {};

    bindTap(document.getElementById('btn-play'), openRulesBeforePlay);
    bindTap(document.getElementById('btn-open-settings'), () => {
        settingsReturnTo = 'start-screen';
        showScreen('settings-screen');
        refreshSettingsUI();
    });
    bindTap(document.getElementById('btn-open-rules'), () => {
        rulesMode = 'view';
        showScreen('rules-screen');
    });
    bindTap(document.getElementById('btn-rules-continue'), onRulesContinue);
    bindTap(document.getElementById('btn-fullscreen'), requestFullscreen);

    document.querySelectorAll('#quality-control button').forEach(btn => {
        bindTap(btn, () => {
            updateSetting('quality', btn.dataset.value);
            refreshSettingsUI();
        });
    });
    document.getElementById('toggle-shaders').addEventListener('change', (e) => updateSetting('shaders', e.target.checked));
    document.getElementById('toggle-vfx').addEventListener('change', (e) => updateSetting('vfx', e.target.checked));
    document.getElementById('toggle-quickplay').addEventListener('change', (e) => updateSetting('quickPlay', e.target.checked));
    document.getElementById('slider-master').addEventListener('input', (e) => updateSetting('masterVolume', e.target.value / 100));
    document.getElementById('slider-scare').addEventListener('input', (e) => updateSetting('scareVolume', e.target.value / 100));
    document.getElementById('slider-ambient').addEventListener('input', (e) => updateSetting('ambientVolume', e.target.value / 100));
    document.querySelectorAll('#language-control button').forEach(btn => {
        bindTap(btn, () => {
            setLanguage(btn.dataset.value);
            refreshSettingsUI();
        });
    });

    bindTap(document.getElementById('btn-settings-back'), goBackFromSettings);

    bindTap(document.getElementById('btn-pause-settings'), () => {
        settingsReturnTo = 'pause-screen';
        document.getElementById('pause-screen').style.display = 'none';
        document.getElementById('settings-screen').style.display = 'flex';
        refreshSettingsUI();
    });

    bindTap(document.getElementById('btn-pause-exit'), () => {
        if (handlers.exitToMenu) handlers.exitToMenu();
    });
    bindTap(document.getElementById('btn-restart'), () => {
        if (handlers.resetGame) handlers.resetGame();
    });
    bindTap(document.getElementById('btn-restart-win'), () => {
        if (handlers.resetGame) handlers.resetGame();
    });
    bindTap(document.getElementById('btn-resume'), resumeGame);

    applyTranslations();
    refreshSettingsUI();
    setHudVisible(false);

    // Esc в меню: закрывает настройки/правила, а в паузе возвращает в игру.
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        const visible = id => {
            const el = document.getElementById(id);
            return el && el.style.display !== 'none';
        };
        if (visible('settings-screen')) {
            goBackFromSettings();
        } else if (visible('rules-screen')) {
            onRulesContinue();
        } else if (visible('pause-screen')) {
            resumeGame();
        }
    });
}

function goBackFromSettings() {
    if (settingsReturnTo === 'pause-screen') {
        document.getElementById('settings-screen').style.display = 'none';
        document.getElementById('pause-screen').style.display = 'flex';
    } else {
        showScreen('start-screen');
    }
}

function openRulesBeforePlay() {
    rulesMode = 'pre-game';
    showScreen('rules-screen');
    simulateControlAssetsLoading();
}

function onRulesContinue() {
    if (rulesMode === 'pre-game') {
        if (handlers.startGame) handlers.startGame();
    } else {
        showScreen('start-screen');
    }
}

export function showScreen(id) {
    ['start-screen', 'rules-screen', 'settings-screen'].forEach(sid => {
        const el = document.getElementById(sid);
        if (el) el.style.display = (sid === id) ? 'flex' : 'none';
    });
}

/** Единая привязка на клик/тап без двойного срабатывания */
export function bindTap(el, handler) {
    let lastTouchTime = 0;
    el.addEventListener('touchend', (e) => {
        e.preventDefault();
        lastTouchTime = Date.now();
        handler(e);
    }, { passive: false });
    el.addEventListener('click', (e) => {
        if (Date.now() - lastTouchTime < 800) return;
        handler(e);
    });
}

function simulateControlAssetsLoading() {
    const spinner = document.getElementById('rules-loading-spinner');
    if (!spinner) return;
    spinner.classList.remove('done');
    setTimeout(() => { spinner.classList.add('done'); }, 500 + Math.random() * 300);
}

export function refreshSettingsUI() {
    document.querySelectorAll('#quality-control button').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.value === gameSettings.quality);
    });
    document.getElementById('toggle-shaders').checked = gameSettings.shaders;
    document.getElementById('toggle-vfx').checked = gameSettings.vfx;
    document.getElementById('toggle-quickplay').checked = gameSettings.quickPlay;
    document.getElementById('slider-master').value = Math.round(gameSettings.masterVolume * 100);
    document.getElementById('slider-scare').value = Math.round(gameSettings.scareVolume * 100);
    document.getElementById('slider-ambient').value = Math.round(gameSettings.ambientVolume * 100);
    document.querySelectorAll('#language-control button').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.value === getLang());
    });
}

export function requestFullscreen() {
    const el = document.documentElement;
    const request = el.requestFullscreen || el.webkitRequestFullscreen ||
        el.mozRequestFullScreen || el.msRequestFullscreen;
    if (request) {
        request.call(el).catch(() => {});
    }
    if (screen.orientation && screen.orientation.lock) {
        screen.orientation.lock('landscape').catch(() => {});
    }
}

/** Обновить подписи, зависящие от языка (например, после смены RU/EN) */
export function refreshLanguage() {
    applyTranslations();
    void t;
}

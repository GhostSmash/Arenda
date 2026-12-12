/** HUD: С‡Р°СЃС‹, РїРѕРґСЃРєР°Р·РєРё СЃРѕР±С‹С‚РёР№ Рё С†РёС„СЂРѕРІРѕР№ РѕС‚СЃС‡С‘С‚ РЅР°Рґ РґРІРµСЂСЊСЋ РІРѕ РІСЂРµРјСЏ VISIT. */
import * as THREE from 'three';
import { S } from './state.js';
import { t } from './i18n.js';

let countdownEl = null;
let eventHintEl = null;
let hudTimeEl = null;
let lastTimeStr = '';
// Чуть выше верхней перекладины двери: при взгляде на дверь цифры остаются в кадре,
// а при сильном отклонении камеры прижимаются к краю экрана.
const doorAnchor = new THREE.Vector3(9.65, 7.15, 3);

export function initHUD() {
    hudTimeEl = document.getElementById('hud-time');
    eventHintEl = document.getElementById('event-hint');

    countdownEl = document.getElementById('visit-countdown');
    if (!countdownEl) {
        countdownEl = document.createElement('div');
        countdownEl.id = 'visit-countdown';
        document.body.appendChild(countdownEl);
    }
    countdownEl.style.opacity = '0';
}

export function updateHUD(timeStr) {
    if (timeStr !== lastTimeStr && hudTimeEl) {
        hudTimeEl.textContent = timeStr;
        lastTimeStr = timeStr;
    }
}

export function setEventHint(text) {
    if (!eventHintEl) return;
    eventHintEl.textContent = text || '';
    eventHintEl.style.display = text ? 'block' : 'none';
}

export function showDoorCountdown(n) {
    if (!countdownEl) return;
    if (n <= 0) {
        countdownEl.style.opacity = '0';
        countdownEl.classList.remove('pulse');
        return;
    }
    countdownEl.textContent = String(n);
    countdownEl.style.opacity = '1';
    countdownEl.classList.remove('pulse');
    void countdownEl.offsetWidth;
    countdownEl.classList.add('pulse');
}

/** РџСЂРѕРµС†РёСЂСѓРµС‚ РјРёСЂРѕРІСѓСЋ С‚РѕС‡РєСѓ РЅР°Рґ РґРІРµСЂСЊСЋ РІ СЌРєСЂР°РЅРЅС‹Рµ РєРѕРѕСЂРґРёРЅР°С‚С‹ РєР°Р¶РґС‹Р№ РєР°РґСЂ. */
export function updateDoorCountdownPosition() {
    if (!countdownEl || !S.camera) return;
    if (countdownEl.style.opacity === '0') return;
    const v = doorAnchor.clone().project(S.camera);
    // Позади камеры или дверь ушла далеко вбок — таймер не показываем.
    const visible = v.z < 1 && Math.abs(v.x) < 1.35 && Math.abs(v.y) < 1.65;
    if (!visible) {
        countdownEl.style.opacity = '0';
        return;
    }
    const w = window.innerWidth, h = window.innerHeight;
    // Даже если якорь чуть выше кадра, цифры остаются видимыми у верхней кромки.
    const x = Math.max(44, Math.min(w - 44, (v.x * 0.5 + 0.5) * w));
    const y = Math.max(54, Math.min(h - 54, (-v.y * 0.5 + 0.5) * h));
    countdownEl.style.left = x + 'px';
    countdownEl.style.top = y + 'px';
    countdownEl.style.opacity = '1';
}

export function setHudVisible(visible) {
    const hud = document.getElementById('game-hud');
    if (hud) hud.style.display = visible ? 'flex' : 'none';
}

export function localizeHUD() {
    if (eventHintEl && eventHintEl.style.display === 'block') {
        // РўРµРєСЃС‚ РІС‹СЃС‚Р°РІР»СЏРµС‚СЃСЏ Р·Р°РЅРѕРІРѕ РІС‹Р·С‹РІР°СЋС‰РµР№ СЃС‚РѕСЂРѕРЅРѕР№; Р·РґРµСЃСЊ РїСЂРѕСЃС‚Рѕ Р·Р°РіР»СѓС€РєР° РЅР° СЃРјРµРЅСѓ СЏР·С‹РєР°
    }
    void t;
}


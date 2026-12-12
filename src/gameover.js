/** Поражение и победа: экраны, звук, скример. */
import { S } from './state.js';
import { ROOM_LIGHTING } from './config.js';
import { playTVNoise, playJumpscare, playWinSound } from './audio.js';
import { playScareCanvas, stopScareCanvas } from './jumpscare.js';
import { showDoorCountdown, setEventHint } from './hud.js';

let endTimers = [];

function later(fn, ms) {
    endTimers.push(setTimeout(fn, ms));
}

export function clearEndTimers() {
    endTimers.forEach(clearTimeout);
    endTimers = [];
}

export function triggerGameOver() {
    if (!S.gameActive) return;
    S.gameActive = false;
    S.isPaused = false;
    if (document.pointerLockElement) document.exitPointerLock();
    playTVNoise(false);
    playJumpscare(S.currentEvent);
    showDoorCountdown(0);
    setEventHint('');
    if (S.doorGlowLight) S.doorGlowLight.intensity = 0;

    const goScreen = document.getElementById('game-over-screen');
    goScreen.style.display = 'flex';
    goScreen.style.opacity = '1';
    goScreen.classList.remove('show-text');
    goScreen.classList.remove('flash');

    playScareCanvas(S.currentEvent);

    later(() => { goScreen.classList.add('flash'); }, 900);
    later(() => { goScreen.classList.add('show-text'); }, 1300);
}

export function triggerWin() {
    if (!S.gameActive) return;
    S.gameActive = false;
    S.isPaused = false;
    if (document.pointerLockElement) document.exitPointerLock();
    playTVNoise(false);
    if (S.ambientOsc) { try { S.ambientOsc.stop(); } catch (e) {} S.ambientOsc = null; }

    if (S.mainLight) {
        S.mainLight.color.setHex(0xffaa55);
        S.mainLight.intensity = ROOM_LIGHTING.main * 1.45;
    }
    if (S.ambientLight) {
        S.ambientLight.color.setHex(0xffaa55);
        S.ambientLight.intensity = ROOM_LIGHTING.ambient * 1.8;
    }
    if (S.scene) S.scene.fog.color.setHex(0x332211);

    playWinSound();

    const winScreen = document.getElementById('win-screen');
    winScreen.style.display = 'flex';
    later(() => { winScreen.style.opacity = '1'; }, 50);
}

export function resetEndScreens() {
    clearEndTimers();
    stopScareCanvas();
    const goScreen = document.getElementById('game-over-screen');
    if (goScreen) {
        goScreen.style.display = 'none';
        goScreen.style.opacity = '0';
        goScreen.classList.remove('flash');
        goScreen.classList.remove('show-text');
    }
    const winScreen = document.getElementById('win-screen');
    if (winScreen) {
        winScreen.style.display = 'none';
        winScreen.style.opacity = '0';
    }
}

/** ==========================================
 * АУДИО ДВИЖОК (Web Audio API, полностью процедурный)
 * ========================================== */
import { S } from './state.js';
import { gameSettings } from './settings.js';
import { EVENTS } from './config.js';

export function ensureAudioContext() {
    if (S.audioCtx) return;
    S.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    S.masterGain = S.audioCtx.createGain();
    S.masterGain.connect(S.audioCtx.destination);
    S.masterGain.gain.value = gameSettings.masterVolume;
}

export function initAudio() {
    ensureAudioContext();
    if (S.audioCtx.state === 'suspended') S.audioCtx.resume();

    if (S.ambientOsc) return; // уже запущен

    // Эмбиент (низкий гул давления)
    S.ambientOsc = S.audioCtx.createOscillator();
    S.ambientOsc.type = 'sine';
    S.ambientOsc.frequency.value = 55;
    S.ambientGainNode = S.audioCtx.createGain();
    S.ambientGainNode.gain.value = 0.15 * gameSettings.ambientVolume;
    S.ambientOsc.connect(S.ambientGainNode);
    S.ambientGainNode.connect(S.masterGain);
    S.ambientOsc.start();

    startRoomMusic();
}

/** Тихая атмосферная подложка — медленный дрон с «дыханием» громкости */
export function startRoomMusic() {
    stopRoomMusic();
    if (!S.audioCtx) return;
    const ambientVol = gameSettings.ambientVolume;
    if (ambientVol <= 0) return;

    const musicGain = S.audioCtx.createGain();
    musicGain.gain.value = 0.06 * ambientVol;
    musicGain.connect(S.masterGain);

    const freqs = [110, 164.81]; // A2 и E3
    freqs.forEach((freq, i) => {
        const osc = S.audioCtx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;

        const lfo = S.audioCtx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 0.05 + i * 0.02;
        const lfoGain = S.audioCtx.createGain();
        lfoGain.gain.value = 0.4;
        const noteGain = S.audioCtx.createGain();
        noteGain.gain.value = 0.6;

        lfo.connect(lfoGain);
        lfoGain.connect(noteGain.gain);
        osc.connect(noteGain);
        noteGain.connect(musicGain);

        osc.start();
        lfo.start();
        S.roomMusicNodes.push(osc, lfo, musicGain);
    });
}

export function stopRoomMusic() {
    S.roomMusicNodes.forEach(node => { try { node.stop && node.stop(); } catch (e) {} });
    S.roomMusicNodes = [];
}

export function playTVNoise(play) {
    if (!S.audioCtx) return;
    if (play) {
        if (S.tvNoiseNode) return;
        const bufferSize = S.audioCtx.sampleRate * 2;
        const buffer = S.audioCtx.createBuffer(1, bufferSize, S.audioCtx.sampleRate);
        const output = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;
        S.tvNoiseNode = S.audioCtx.createBufferSource();
        S.tvNoiseNode.buffer = buffer;
        S.tvNoiseNode.loop = true;

        const filter = S.audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1000;

        const gain = S.audioCtx.createGain();
        gain.gain.value = 0.3;

        S.tvNoiseNode.connect(filter);
        filter.connect(gain);
        gain.connect(S.masterGain);
        S.tvNoiseNode.start();
    } else if (S.tvNoiseNode) {
        try { S.tvNoiseNode.stop(); S.tvNoiseNode.disconnect(); } catch (e) {}
        S.tvNoiseNode = null;
    }
}

export function playKnock() {
    if (!S.audioCtx) return;
    const startTime = S.audioCtx.currentTime;
    for (let i = 0; i < 3; i++) {
        const osc = S.audioCtx.createOscillator();
        const gain = S.audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(80, startTime + i * 0.3);
        osc.frequency.exponentialRampToValueAtTime(40, startTime + i * 0.3 + 0.1);

        gain.gain.setValueAtTime(0.8, startTime + i * 0.3);
        gain.gain.exponentialRampToValueAtTime(0.01, startTime + i * 0.3 + 0.1);

        osc.connect(gain);
        gain.connect(S.masterGain);
        osc.start(startTime + i * 0.3);
        osc.stop(startTime + i * 0.3 + 0.1);
    }
}

export function playJumpscare(eventType) {
    if (!S.audioCtx) return;
    const duration = 1.8;
    const now = S.audioCtx.currentTime;

    const scareVol = gameSettings.scareVolume;
    const scareGain = S.audioCtx.createGain();
    scareGain.gain.value = scareVol;
    scareGain.connect(S.masterGain);

    let shriekBase = 1800, shriekPeak = 2600, impactStart = 180;
    if (eventType === EVENTS.WINDOW) { shriekBase = 2400; shriekPeak = 3400; impactStart = 150; }
    else if (eventType === EVENTS.FUSE || eventType === EVENTS.VISIT) { shriekBase = 1200; shriekPeak = 1800; impactStart = 220; }

    const osc1 = S.audioCtx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(100, now);
    osc1.frequency.exponentialRampToValueAtTime(600, now + 0.5);

    const osc2 = S.audioCtx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(50, now);

    const bufferSize = S.audioCtx.sampleRate * duration;
    const buffer = S.audioCtx.createBuffer(1, bufferSize, S.audioCtx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;
    const noise = S.audioCtx.createBufferSource();
    noise.buffer = buffer;

    const gain = S.audioCtx.createGain();
    gain.gain.setValueAtTime(1.5, now);
    gain.gain.linearRampToValueAtTime(0.01, now + duration);

    const distortion = S.audioCtx.createWaveShaper();
    function makeDistortionCurve(amount) {
        const k = typeof amount === 'number' ? amount : 50;
        const nSamples = 44100;
        const curve = new Float32Array(nSamples);
        const deg = Math.PI / 180;
        for (let i = 0; i < nSamples; ++i) {
            const x = i * 2 / nSamples - 1;
            curve[i] = (3 + k) * x * 20 * deg / (Math.PI + k * Math.abs(x));
        }
        return curve;
    }
    distortion.curve = makeDistortionCurve(400);

    osc1.connect(distortion);
    osc2.connect(distortion);
    noise.connect(distortion);
    distortion.connect(gain);
    gain.connect(scareGain);

    osc1.start(now); osc2.start(now); noise.start(now);
    osc1.stop(now + duration);
    osc2.stop(now + duration);

    // Резкий низкочастотный удар
    const impactOsc = S.audioCtx.createOscillator();
    impactOsc.type = 'sine';
    impactOsc.frequency.setValueAtTime(impactStart, now);
    impactOsc.frequency.exponentialRampToValueAtTime(30, now + 0.35);

    const impactGain = S.audioCtx.createGain();
    impactGain.gain.setValueAtTime(2.2, now);
    impactGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    impactOsc.connect(impactGain);
    impactGain.connect(scareGain);
    impactOsc.start(now);
    impactOsc.stop(now + 0.45);

    // Пронзительный визг
    const shriek = S.audioCtx.createOscillator();
    shriek.type = 'sawtooth';
    shriek.frequency.setValueAtTime(shriekBase, now);
    shriek.frequency.exponentialRampToValueAtTime(shriekPeak, now + 0.15);
    shriek.frequency.exponentialRampToValueAtTime(shriekBase * 0.5, now + 0.5);

    const shriekFilter = S.audioCtx.createBiquadFilter();
    shriekFilter.type = 'bandpass';
    shriekFilter.frequency.value = shriekBase * 1.1;
    shriekFilter.Q.value = 4;

    const shriekGain = S.audioCtx.createGain();
    shriekGain.gain.setValueAtTime(0.9, now);
    shriekGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    shriek.connect(shriekFilter);
    shriekFilter.connect(shriekGain);
    shriekGain.connect(scareGain);
    shriek.start(now);
    shriek.stop(now + 0.65);
}

export function playWinSound() {
    if (!S.audioCtx) return;
    const now = S.audioCtx.currentTime;
    const osc = S.audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(554.37, now + 0.5);
    osc.frequency.setValueAtTime(659.25, now + 1.0);

    const gain = S.audioCtx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.4, now + 1);
    gain.gain.linearRampToValueAtTime(0, now + 4);

    osc.connect(gain);
    gain.connect(S.masterGain);
    osc.start();
    osc.stop(now + 4);
}

export function playSwitchSound() {
    if (!S.audioCtx || S.audioCtx.state === 'suspended') return;
    const t = S.audioCtx.currentTime;

    const osc1 = S.audioCtx.createOscillator();
    const gain1 = S.audioCtx.createGain();
    osc1.type = 'square';
    osc1.frequency.setValueAtTime(800, t);
    osc1.frequency.exponentialRampToValueAtTime(100, t + 0.03);
    gain1.gain.setValueAtTime(0.15, t);
    gain1.gain.exponentialRampToValueAtTime(0.01, t + 0.03);
    osc1.connect(gain1); gain1.connect(S.masterGain);
    osc1.start(t); osc1.stop(t + 0.03);

    const osc2 = S.audioCtx.createOscillator();
    const gain2 = S.audioCtx.createGain();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(600, t + 0.04);
    osc2.frequency.exponentialRampToValueAtTime(100, t + 0.07);
    gain2.gain.setValueAtTime(0.15, t + 0.04);
    gain2.gain.exponentialRampToValueAtTime(0.01, t + 0.07);
    osc2.connect(gain2); gain2.connect(S.masterGain);
    osc2.start(t + 0.04); osc2.stop(t + 0.07);
}

export function playDoorSound() {
    if (!S.audioCtx || S.audioCtx.state === 'suspended') return;
    const t = S.audioCtx.currentTime;

    const bufferSize = S.audioCtx.sampleRate * 0.9;
    const buffer = S.audioCtx.createBuffer(1, bufferSize, S.audioCtx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;
    const noise = S.audioCtx.createBufferSource();
    noise.buffer = buffer;

    const creakFilter = S.audioCtx.createBiquadFilter();
    creakFilter.type = 'bandpass';
    creakFilter.Q.value = 12;
    creakFilter.frequency.setValueAtTime(300, t);
    creakFilter.frequency.linearRampToValueAtTime(900, t + 0.5);
    creakFilter.frequency.linearRampToValueAtTime(500, t + 0.9);

    const creakGain = S.audioCtx.createGain();
    creakGain.gain.setValueAtTime(0.001, t);
    creakGain.gain.linearRampToValueAtTime(0.5, t + 0.15);
    creakGain.gain.linearRampToValueAtTime(0.3, t + 0.7);
    creakGain.gain.linearRampToValueAtTime(0.001, t + 0.9);

    noise.connect(creakFilter);
    creakFilter.connect(creakGain);
    creakGain.connect(S.masterGain);
    noise.start(t);
    noise.stop(t + 0.9);

    const thud = S.audioCtx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(90, t + 0.85);
    thud.frequency.exponentialRampToValueAtTime(40, t + 1.05);
    const thudGain = S.audioCtx.createGain();
    thudGain.gain.setValueAtTime(0.5, t + 0.85);
    thudGain.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
    thud.connect(thudGain);
    thudGain.connect(S.masterGain);
    thud.start(t + 0.85);
    thud.stop(t + 1.1);
}

/** Глухой удар/скрип при закрытии двери */
export function playDoorCloseSound() {
    if (!S.audioCtx || S.audioCtx.state === 'suspended') return;
    const t = S.audioCtx.currentTime;
    const thud = S.audioCtx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(120, t);
    thud.frequency.exponentialRampToValueAtTime(45, t + 0.18);
    const g = S.audioCtx.createGain();
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    thud.connect(g); g.connect(S.masterGain);
    thud.start(t); thud.stop(t + 0.26);
}

/** Далёкий раскат грома для события с окном */
export function playThunder() {
    if (!S.audioCtx || S.audioCtx.state === 'suspended') return;
    const t = S.audioCtx.currentTime;
    const bufferSize = S.audioCtx.sampleRate * 2.2;
    const buffer = S.audioCtx.createBuffer(1, bufferSize, S.audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.985 + white * 0.015;
        data[i] = last * 3.5;
    }
    const src = S.audioCtx.createBufferSource();
    src.buffer = buffer;
    const filter = S.audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(300, t);
    filter.frequency.exponentialRampToValueAtTime(90, t + 2);
    const g = S.audioCtx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.55, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
    src.connect(filter); filter.connect(g); g.connect(S.masterGain);
    src.start(t); src.stop(t + 2.2);
}

export function suspendAudio() {
    if (S.audioCtx && S.audioCtx.state === 'running') S.audioCtx.suspend();
}

export function resumeAudio() {
    if (S.audioCtx && S.audioCtx.state === 'suspended') S.audioCtx.resume();
}

export function stopAllAudio() {
    playTVNoise(false);
    stopRoomMusic();
    if (S.ambientOsc) { try { S.ambientOsc.stop(); } catch (e) {} S.ambientOsc = null; }
    if (S.ambientGainNode) { try { S.ambientGainNode.disconnect(); } catch (e) {} S.ambientGainNode = null; }
}

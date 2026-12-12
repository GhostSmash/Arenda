/** ==========================================
 * РЎРљР РРњР•Р Р« (Canvas 2D) вЂ” РїСЂРѕС†РµРґСѓСЂРЅС‹Рµ, Р±РµР· Р°СЃСЃРµС‚РѕРІ
 * ========================================== */
import { S } from './state.js';
import { EVENTS } from './config.js';

function drawMonsterSilhouette(ctx, cx, cy, scale, options) {
    const opts = Object.assign({
        fillColor: '#000000',
        eyeColor: '#ffffff',
        eyeGlow: 'rgba(255,255,255,0.9)',
        headTilt: 0,
        headGlitch: 0,
        mouthOpen: 0.6,
        limbs: true,
    }, options || {});

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    const glitchX = opts.headGlitch > 0 ? (Math.random() - 0.5) * 14 * opts.headGlitch : 0;
    const glitchY = opts.headGlitch > 0 ? (Math.random() - 0.5) * 8 * opts.headGlitch : 0;

    ctx.fillStyle = opts.fillColor;

    // РўРѕСЂСЃ
    ctx.beginPath();
    ctx.moveTo(-58, 10);
    ctx.quadraticCurveTo(-62, 90, -38, 170);
    ctx.lineTo(38, 170);
    ctx.quadraticCurveTo(62, 90, 58, 10);
    ctx.quadraticCurveTo(0, -10, -58, 10);
    ctx.closePath();
    ctx.fill();

    if (opts.limbs) {
        ctx.beginPath();
        ctx.moveTo(-38, 165);
        ctx.lineTo(-42, 260);
        ctx.lineTo(-18, 260);
        ctx.lineTo(-14, 168);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(38, 165);
        ctx.lineTo(42, 260);
        ctx.lineTo(18, 260);
        ctx.lineTo(14, 168);
        ctx.closePath();
        ctx.fill();

        ctx.lineWidth = 18;
        ctx.strokeStyle = opts.fillColor;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-50, 30);
        ctx.quadraticCurveTo(-105, 90, -90, 195);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(50, 30);
        ctx.quadraticCurveTo(105, 90, 90, 195);
        ctx.stroke();
    }

    // Р“РѕР»РѕРІР°
    ctx.save();
    ctx.translate(glitchX, glitchY);
    ctx.rotate(opts.headTilt * 0.08);
    ctx.fillStyle = opts.fillColor;
    ctx.beginPath();
    ctx.ellipse(0, -60, 46, 60, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, -30, 15 * opts.mouthOpen, 20 * opts.mouthOpen, 0, 0, Math.PI * 2);
    ctx.fill();

    const eyeY = -68, eyeDX = 19;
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
    ctx.restore();
}

function easeOutBack(x) {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}
function easeInQuad(x) { return x * x; }

function runScareTV(canvas, ctx, duration, onDone) {
    const start = performance.now();
    function frame(now) {
        const t = Math.min((now - start) / duration, 1);
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(5,5,5,0.6)';
        ctx.fillRect(0, 0, w, h);

        const popT = Math.min(t / 0.35, 1);
        const scale = (0.2 + easeOutBack(popT) * 1.3) * (h / 700);
        const jitterX = t > 0.35 ? (Math.random() - 0.5) * 14 : 0;
        const jitterY = t > 0.35 ? (Math.random() - 0.5) * 14 : 0;

        drawMonsterSilhouette(ctx, w / 2 + jitterX, h / 2 + jitterY, scale, {
            fillColor: '#f2f2f2',
            eyeColor: '#ffffff',
            eyeGlow: 'rgba(255,255,255,1)',
            mouthOpen: 0.8 + Math.sin(t * 40) * 0.15,
            headTilt: Math.sin(t * 30) * 0.3,
            headGlitch: 0.6,
        });

        if (t < 0.12) {
            ctx.fillStyle = `rgba(255,255,255,${(1 - t / 0.12) * 0.7})`;
            ctx.fillRect(0, 0, w, h);
        }

        if (t < 1) S.jumpscareRAF = requestAnimationFrame(frame);
        else if (onDone) onDone();
    }
    S.jumpscareRAF = requestAnimationFrame(frame);
}

function runScareWindow(canvas, ctx, duration, onDone) {
    const start = performance.now();
    const fromLeft = Math.random() < 0.5;
    function frame(now) {
        const t = Math.min((now - start) / duration, 1);
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(8,4,10,0.55)';
        ctx.fillRect(0, 0, w, h);
        // Холодное свечение, чтобы тёмный силуэт читался на фоне ночной комнаты
        const bg = ctx.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.max(w, h) * 0.6);
        bg.addColorStop(0, 'rgba(82, 96, 150, 0.5)');
        bg.addColorStop(0.55, 'rgba(24, 18, 48, 0.35)');
        bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const runT = Math.min(t / 0.55, 1);
        const eased = easeInQuad(runT);
        const startX = fromLeft ? -w * 0.25 : w * 1.25;
        const endX = w / 2;
        const cx = startX + (endX - startX) * eased;
        const bob = Math.sin(t * 26) * 18 * (1 - runT * 0.3);
        const cy = h / 2 + bob;
        const scale = (0.5 + eased * 1.1) * (h / 700);

        drawMonsterSilhouette(ctx, cx, cy, scale, {
            fillColor: '#0a0a0a',
            eyeColor: '#dabaff',
            eyeGlow: 'rgba(170,100,255,0.9)',
            mouthOpen: 0.5,
            headTilt: Math.sin(t * 22) * 0.4,
            headGlitch: 0.3,
            limbs: true,
        });

        if (t < 1) S.jumpscareRAF = requestAnimationFrame(frame);
        else if (onDone) onDone();
    }
    S.jumpscareRAF = requestAnimationFrame(frame);
}

function runScareFuse(canvas, ctx, duration, onDone) {
    const start = performance.now();
    function frame(now) {
        const t = Math.min((now - start) / duration, 1);
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        // Тёмно-красная «подсветка» позади силуэта: иначе чёрный монстр
        // полностью сливается с чёрным фоном и видны только глаза.
        const flicker = 0.75 + Math.random() * 0.25;
        const bg = ctx.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, Math.max(w, h) * 0.62);
        bg.addColorStop(0, `rgba(${Math.round(120 * flicker)}, 16, 6, 1)`);
        bg.addColorStop(0.45, 'rgba(52, 6, 2, 1)');
        bg.addColorStop(1, '#030000');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        const growT = Math.min(t / 0.6, 1);
        const scale = (0.15 + easeInQuad(growT) * 1.8) * (h / 700);
        const jitterX = (Math.random() - 0.5) * 10;
        const jitterY = (Math.random() - 0.5) * 10;

        drawMonsterSilhouette(ctx, w / 2 + jitterX, h / 2 + jitterY, scale, {
            fillColor: '#1b0704',
            eyeColor: '#ffcc55',
            eyeGlow: 'rgba(255,200,80,0.95)',
            mouthOpen: 0.7,
            headTilt: Math.sin(t * 18) * 0.2,
            headGlitch: 0.4,
            limbs: true,
        });

        if (t < 1) S.jumpscareRAF = requestAnimationFrame(frame);
        else if (onDone) onDone();
    }
    S.jumpscareRAF = requestAnimationFrame(frame);
}

/** Р РёСЃСѓРµС‚ СЃРєСЂРёРјРµСЂ РЅР° #jumpscare-canvas РІ Р·Р°РІРёСЃРёРјРѕСЃС‚Рё РѕС‚ С‚РёРїР° СЃРѕР±С‹С‚РёСЏ. */
export function playScareCanvas(eventType) {
    const canvas = document.getElementById('jumpscare-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = window.innerWidth, cssH = window.innerHeight;
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);

    if (S.jumpscareRAF) cancelAnimationFrame(S.jumpscareRAF);
    canvas.classList.remove('play');
    void canvas.offsetWidth;
    canvas.classList.add('play');

    const logicalCanvas = { width: cssW, height: cssH };
    let drawFn = runScareTV;
    if (eventType === EVENTS.WINDOW) drawFn = runScareWindow;
    else if (eventType === EVENTS.FUSE || eventType === EVENTS.VISIT) drawFn = runScareFuse;
    drawFn(logicalCanvas, ctx, 900, () => {});
}

export function stopScareCanvas() {
    if (S.jumpscareRAF) {
        cancelAnimationFrame(S.jumpscareRAF);
        S.jumpscareRAF = null;
    }
    const canvas = document.getElementById('jumpscare-canvas');
    if (canvas) {
        canvas.classList.remove('play');
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}


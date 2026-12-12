/** Процедурные Canvas-текстуры — без внешних ассетов и интернета.
 *  Все текстуры генерируются один раз при старте и переиспользуются. */
import * as THREE from 'three';

function canvas(size = 512, h = size) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = h;
    return c;
}

function rnd(seed) {
    // Детерминированный ГПСЧ, чтобы текстуры не «мигали» между перезапусками
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
}

function grain(ctx, w, h, amount, alpha, rand) {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
        const n = (rand() - 0.5) * amount;
        d[i] = Math.max(0, Math.min(255, d[i] + n));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
        if (alpha) d[i + 3] = d[i + 3];
    }
    ctx.putImageData(img, 0, 0);
}

function texture(ctx, repeatX = 1, repeatY = 1) {
    const tex = new THREE.CanvasTexture(ctx.canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    return tex;
}

function drawCracks(ctx, w, h, rand, count, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < count; i++) {
        let x = rand() * w;
        let y = rand() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        const steps = 3 + Math.floor(rand() * 5);
        for (let j = 0; j < steps; j++) {
            x += (rand() - 0.5) * 40;
            y += rand() * 26;
            ctx.lineTo(x, y);
        }
        ctx.stroke();
    }
}

/** Старая штукатурка: пятна, потёки, трещины */
export function makeWallTexture(seed = 7, base = '#4a3f32') {
    const c = canvas(512);
    const ctx = c.getContext('2d');
    const rand = rnd(seed);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 60; i++) {
        const x = rand() * 512, y = rand() * 512, r = 20 + rand() * 90;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const dark = rand() < 0.6;
        g.addColorStop(0, dark ? 'rgba(20,15,10,0.10)' : 'rgba(180,165,140,0.05)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    }

    // Потёки сверху
    for (let i = 0; i < 18; i++) {
        const x = rand() * 512;
        const len = 40 + rand() * 180;
        const g = ctx.createLinearGradient(x, 0, x, len);
        g.addColorStop(0, 'rgba(15,12,8,0.20)');
        g.addColorStop(1, 'rgba(15,12,8,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 2 + rand() * 6, len);
    }

    drawCracks(ctx, 512, 512, rand, 14, 'rgba(20,16,12,0.35)');
    grain(ctx, 512, 512, 18, true, rand);
    return texture(ctx, 2, 1);
}

/** Дерево: доски с прожилками */
export function makeWoodTexture(seed = 11, base = '#3a2415', plankW = 64, vertical = true) {
    const c = canvas(512);
    const ctx = c.getContext('2d');
    const rand = rnd(seed);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);

    // Прожилки
    for (let i = 0; i < 180; i++) {
        ctx.strokeStyle = `rgba(${10 + rand() * 30},${5 + rand() * 18},${2 + rand() * 10},${0.05 + rand() * 0.12})`;
        ctx.lineWidth = 0.5 + rand() * 1.6;
        const x = rand() * 512;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        for (let y = 0; y <= 512; y += 32) {
            ctx.lineTo(x + Math.sin(y * 0.02 + i) * 4 + (rand() - 0.5) * 3, y);
        }
        ctx.stroke();
    }

    // Швы между досками
    ctx.strokeStyle = 'rgba(8,5,3,0.55)';
    ctx.lineWidth = 2;
    if (vertical) {
        for (let x = 0; x <= 512; x += plankW) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
            ctx.strokeStyle = 'rgba(120,90,60,0.08)';
            ctx.beginPath(); ctx.moveTo(x + 2, 0); ctx.lineTo(x + 2, 512); ctx.stroke();
            ctx.strokeStyle = 'rgba(8,5,3,0.55)';
        }
    } else {
        for (let y = 0; y <= 512; y += plankW) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
            ctx.strokeStyle = 'rgba(120,90,60,0.08)';
            ctx.beginPath(); ctx.moveTo(0, y + 2); ctx.lineTo(512, y + 2); ctx.stroke();
            ctx.strokeStyle = 'rgba(8,5,3,0.55)';
        }
    }

    // Случайные тёмные сучки
    for (let i = 0; i < 8; i++) {
        const x = rand() * 512, y = rand() * 512;
        ctx.fillStyle = 'rgba(10,6,3,0.5)';
        ctx.beginPath();
        ctx.ellipse(x, y, 3 + rand() * 5, 6 + rand() * 8, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
    }

    grain(ctx, 512, 512, 14, true, rand);
    return texture(ctx, 1, 1);
}

/** Пол — старый паркет, доски вдоль Z */
export function makeFloorTexture(seed = 23) {
    const tex = makeWoodTexture(seed, '#241a12', 42, false);
    tex.repeat.set(4, 4);
    return tex;
}

/** Потолок — грязная побелка */
export function makeCeilingTexture(seed = 31) {
    const c = canvas(512);
    const ctx = c.getContext('2d');
    const rand = rnd(seed);
    ctx.fillStyle = '#3a352e';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 70; i++) {
        const x = rand() * 512, y = rand() * 512, r = 10 + rand() * 80;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rand() < 0.7 ? 'rgba(20,16,12,0.14)' : 'rgba(200,190,170,0.05)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    drawCracks(ctx, 512, 512, rand, 10, 'rgba(15,12,8,0.3)');
    grain(ctx, 512, 512, 16, true, rand);
    return texture(ctx, 2, 2);
}

/** Ткань матраса / одеяла */
export function makeFabricTexture(seed = 41, base = '#5a4a3a') {
    const c = canvas(256);
    const ctx = c.getContext('2d');
    const rand = rnd(seed);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 256; i += 3) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    }
    for (let i = 0; i < 20; i++) {
        const x = rand() * 256, y = rand() * 256, r = 8 + rand() * 40;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(20,12,8,0.15)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    grain(ctx, 256, 256, 16, true, rand);
    return texture(ctx, 2, 2);
}

/** Бумага записки с кровавыми каракулями */
export function makeNoteTexture(lines, seed = 53) {
    const c = canvas(256, 320);
    const ctx = c.getContext('2d');
    const rand = rnd(seed);
    ctx.fillStyle = '#d8cfae';
    ctx.fillRect(0, 0, 256, 320);
    // Пятна
    for (let i = 0; i < 16; i++) {
        const x = rand() * 256, y = rand() * 320, r = 5 + rand() * 30;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(120,90,50,0.15)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    // Кровавый текст
    ctx.fillStyle = '#4a0505';
    ctx.shadowColor = 'rgba(120,0,0,0.5)';
    ctx.shadowBlur = 2;
    ctx.textAlign = 'center';
    lines.forEach((line, i) => {
        ctx.save();
        ctx.translate(128, 60 + i * 55);
        ctx.rotate((rand() - 0.5) * 0.12);
        ctx.font = `bold ${i === 0 ? 30 : 24}px 'Courier New', monospace`;
        ctx.fillText(line, 0, 0);
        ctx.restore();
    });
    // Потёк крови
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(100,0,0,0.55)';
    ctx.beginPath();
    ctx.moveTo(150, 30);
    ctx.bezierCurveTo(160, 90, 140, 140, 152, 210);
    ctx.lineTo(158, 210);
    ctx.bezierCurveTo(148, 140, 168, 90, 158, 30);
    ctx.fill();
    grain(ctx, 256, 320, 22, true, rand);
    return texture(ctx, 1, 1);
}

/** Тусклый бетон для коридора */
export function makeConcreteTexture(seed = 67) {
    const c = canvas(512);
    const ctx = c.getContext('2d');
    const rand = rnd(seed);
    ctx.fillStyle = '#2a2620';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 90; i++) {
        const x = rand() * 512, y = rand() * 512, r = 8 + rand() * 70;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rand() < 0.5 ? 'rgba(10,8,6,0.2)' : 'rgba(90,80,65,0.06)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    drawCracks(ctx, 512, 512, rand, 20, 'rgba(8,6,4,0.35)');
    grain(ctx, 512, 512, 26, true, rand);
    return texture(ctx, 3, 1);
}

/** Экран выключенного/включённого телевизора */
/** Старый настенный плакат: пожелтевшая бумага с потёртой печатью. */
export function makePosterTexture(seed = 81) {
    const c = canvas(256, 384);
    const ctx = c.getContext('2d');
    const rand = rnd(seed);
    ctx.fillStyle = '#7a6a4e';
    ctx.fillRect(0, 0, 256, 384);
    for (let i = 0; i < 40; i++) {
        ctx.fillStyle = `rgba(${30 + rand() * 40},${22 + rand() * 30},${12 + rand() * 20},${0.05 + rand() * 0.12})`;
        ctx.beginPath();
        ctx.arc(rand() * 256, rand() * 384, 4 + rand() * 40, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.fillStyle = 'rgba(110, 22, 14, 0.85)';
    ctx.fillRect(18, 24, 220, 64);
    ctx.fillStyle = 'rgba(235, 220, 190, 0.9)';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('АРЕНДА', 128, 70);
    ctx.fillStyle = 'rgba(32, 24, 16, 0.75)';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('КВАРТИРА №13', 128, 126);
    ctx.font = '15px sans-serif';
    for (let i = 0; i < 5; i++) {
        const w = 140 + rand() * 70;
        ctx.fillRect(128 - w / 2, 156 + i * 26, w, 6);
    }
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = 'rgba(120, 20, 12, 0.8)';
    ctx.fillText('НЕ ШУМЕТЬ', 128, 330);
    ctx.fillStyle = 'rgba(15, 12, 8, 0.55)';
    for (let i = 0; i < 22; i++) {
        const side = rand() < 0.5;
        const y = rand() * 384;
        ctx.fillRect(side ? 0 : 246, y, 10, 4 + rand() * 16);
    }
    return texture(ctx, 1, 1);
}

export function makeTVTexture() {
    const c = canvas(256, 192);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 256, 192);
    return texture(ctx, 1, 1);
}

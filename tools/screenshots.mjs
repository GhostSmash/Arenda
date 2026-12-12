/* Автоматические скриншоты игры для визуальной проверки.
 * Запуск: node tools/screenshots.mjs (dev-сервер должен работать на 127.0.0.1:5173)
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://127.0.0.1:5173/';
const DIR = 'screenshots';
fs.mkdirSync(DIR, { recursive: true });

const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: [
        '--disable-background-timer-throttling',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
        '--disable-features=CalculateNativeWinOcclusion',
        '--mute-audio',
        '--hide-scrollbars',
    ],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const problems = [];
page.on('pageerror', err => problems.push('PAGE: ' + err.message));
page.on('console', msg => {
    if (msg.type() === 'error' && !msg.text().includes('favicon')) problems.push('CONSOLE: ' + msg.text());
});

async function frames(n = 3) {
    await page.evaluate(async count => {
        for (let i = 0; i < count; i++) await new Promise(r => requestAnimationFrame(r));
    }, n);
}

async function shot(name) {
    await frames(2);
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(DIR, name + '.png') });
    console.log('  shot', name);
}

async function evalGame(fn, arg) {
    return page.evaluate(fn, arg);
}

/** Возвращает игру в комнату, сбрасывает события и ставит игрока в точку. */
async function roomView(x, z, lx, ly, lz, opts = {}) {
    await evalGame(({ x, z, lx, ly, lz, opts }) => {
        const A = window.__ARENDA__;
        const S = A.state;
        if (!S.gameActive) throw new Error('roomView: game is not active (game over?)');
        S.isPaused = false;
        if (S.isHidingUnderBed || S.isHidingInWardrobe) A.unhide();
        if (S.currentEvent !== 0) A.endEvent();
        S.doorAnim = null;
        S.monster.visible = false;
        S.monsterState = 'idle';
        S.nextEventTriggerTime = 99999;
        A.setDoorAngle(0);
        A.setDoorGlow(0);
        A.setCorridorFactor(opts.corridor === undefined ? 0.04 : opts.corridor);
        A.teleport(x, z);
        A.lookAt(lx, ly, lz);
        if (opts.time !== undefined) A.setTime(opts.time);
        document.getElementById('note-ui').style.display = 'none';
        document.getElementById('hide-view-bed').style.display = 'none';
        document.getElementById('hide-view-wardrobe').style.display = 'none';
    }, { x, z, lx, ly, lz, opts });
    await frames(3);
}

try {
    await page.goto(URL, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__ARENDA__);
    await page.waitForTimeout(600);

    // ---------- UI ----------
    await shot('00-menu');
    await page.click('#btn-open-settings');
    await page.waitForTimeout(200);
    await shot('01-settings');
    await page.click('#btn-settings-back');
    await page.waitForTimeout(150);
    await page.click('#btn-open-rules');
    await page.waitForTimeout(200);
    await shot('02-rules');
    await page.click('#btn-rules-continue');
    await page.waitForTimeout(150);
    await page.click('#btn-play');
    await page.waitForTimeout(200);
    await shot('03-rules-before-game');
    await page.click('#btn-rules-continue');
    await page.waitForTimeout(1800);
    await shot('04-corridor-start');

    // ---------- Коридор и дверь ----------
    await evalGame(() => {
        const A = window.__ARENDA__;
        A.teleport(17, 3);
        A.lookAt(10, 4, 3);
    });
    await frames(3);
    await shot('05-corridor-door');

    // Свет коридора для осмотра двери (после пролога он погашен)
    await evalGame(() => {
        const A = window.__ARENDA__;
        A.setCorridorFactor(0.55);
        A.teleport(19, 3);
        A.lookAt(10, 4, 3);
    });
    await frames(3);
    await shot('06-corridor-door-lit');

    // ---------- Комната ----------
    await evalGame(() => {
        const A = window.__ARENDA__;
        A.state.introActive = false;
    });
    await roomView(5, 6, -4, 3.5, 1);
    await shot('07-room-overview');

    await roomView(-2.5, 6, -8, 2.2, 7);
    await shot('08-room-bed');

    await roomView(1, -3, 8, 4, -8);
    await shot('09-room-wardrobe');

    await roomView(0, 5, 0, 2.6, -9);
    await shot('10-room-tv');

    await roomView(1, 3, -10, 5, 0);
    await shot('11-room-window');

    await roomView(0, 6, 0, 5, 9.8);
    await shot('12-room-fusebox');

    await roomView(0, 3, 10, 4, 3);
    await shot('13-door-room-closed');

    // Открытая дверь + монстр в проёме
    await roomView(4.2, 3, 10, 4, 3, { corridor: 0.6 });
    await evalGame(() => {
        const A = window.__ARENDA__;
        A.setDoorAngle(Math.PI * 0.62);
    });
    await frames(3);
    await shot('14-door-room-open');

    await evalGame(() => {
        const A = window.__ARENDA__;
        const S = A.state;
        S.monster.visible = true;
        S.monster.position.set(11.4, 0, 3);
        S.monster.userData.groundY = 0;
        S.monster.rotation.y = -Math.PI / 2;
        S.monsterState = 'staring';
        A.lookAt(10.4, 3.4, 3);
    });
    await frames(4);
    await shot('15-monster-doorway');

    await evalGame(() => {
        const A = window.__ARENDA__;
        A.setCorridorFactor(1.0);
        A.teleport(16, 3);
        A.lookAt(10, 4, 3);
    });
    await frames(3);
    await shot('16-door-corridor-open');

    // Монстр крупным планом в комнате
    await roomView(4.2, 5, 0, 3, 0);
    await evalGame(() => {
        const A = window.__ARENDA__;
        const S = A.state;
        S.monster.visible = true;
        S.monster.position.set(0.5, 0, 0.5);
        S.monster.userData.groundY = 0;
        S.monster.rotation.y = Math.atan2(4.2 - 0.5, 5 - 0.5);
        S.monsterState = 'staring';
        A.lookAt(0.5, 3.2, 0.5);
    });
    await frames(4);
    await shot('17-monster-close');

    // ---------- Укрытия ----------
    await roomView(-4, 7, -8, 1.5, 7);
    await evalGame(() => window.__ARENDA__.interact('bed'));
    await frames(3);
    await shot('18-hide-bed');
    await evalGame(() => window.__ARENDA__.unhide());

    await roomView(3, -4, 8, 4, -8);
    await evalGame(() => window.__ARENDA__.interact('wardrobe'));
    await frames(3);
    await shot('19-hide-wardrobe');

    // Небольшое смещение внутри шкафа
    await evalGame(() => { window.__ARENDA__.state.moveState.a = true; });
    await page.waitForTimeout(450);
    await evalGame(() => {
        const S = window.__ARENDA__.state;
        S.moveState.a = false;
        S.wardrobeOffset.x = 0.4;
        S.wardrobeOffset.z = -0.35;
    });
    await frames(3);
    await shot('20-hide-wardrobe-shift');
    await evalGame(() => window.__ARENDA__.unhide());

    // ---------- События ----------
    await roomView(0, 5, 0, 2.6, -9);
    await evalGame(() => window.__ARENDA__.forceEvent(1));
    await page.waitForTimeout(550);
    await shot('21-event-tv');
    await evalGame(() => window.__ARENDA__.endEvent());

    // Окно: запускаем событие, стоя спиной, затем быстро смотрим и сразу замираем,
    // чтобы не умереть от таймера «не смотри на окно» во время скриншота.
    await roomView(0, 4, 0, 4, -9);
    await evalGame(() => window.__ARENDA__.forceEvent(2));
    await page.waitForTimeout(350);
    await evalGame(() => {
        const A = window.__ARENDA__;
        A.teleport(0, 4);
        A.lookAt(-10, 5, 0);
    });
    await frames(1);
    await evalGame(() => { window.__ARENDA__.state.isPaused = true; });
    await shot('22-event-window');
    await evalGame(() => {
        const A = window.__ARENDA__;
        A.state.isPaused = false;
        A.endEvent();
    });

    await roomView(0, 5, 0, 5, 9.8);
    await evalGame(() => window.__ARENDA__.forceEvent(3));
    await page.waitForTimeout(600);
    await shot('23-event-fuse-dark');
    await evalGame(() => window.__ARENDA__.endEvent());

    // ---------- VISIT ----------
    await roomView(4, 3, 10, 4, 3);
    await evalGame(() => window.__ARENDA__.forceEvent(4));
    await page.waitForTimeout(350);
    await shot('24-visit-approach');

    await page.waitForFunction(() => {
        const S = window.__ARENDA__.state;
        return S.currentEvent === 4 && S.monsterState === 'knocking' && S.eventSubTimer <= 1.35;
    }, { timeout: 15000 });
    await evalGame(() => { window.__ARENDA__.state.isPaused = true; });
    await shot('25-visit-glow-countdown');
    await evalGame(() => { window.__ARENDA__.state.isPaused = false; });

    await page.waitForFunction(() => {
        const S = window.__ARENDA__.state;
        return S.monsterState === 'door_opening' || S.monsterState === 'entering';
    }, { timeout: 15000 });
    await evalGame(() => {
        const A = window.__ARENDA__;
        A.state.isPaused = true;
        A.lookAt(10.5, 3.5, 3);
    });
    await shot('26-visit-door-open');
    await evalGame(() => { window.__ARENDA__.state.isPaused = false; });

    await page.waitForFunction(() => {
        const S = window.__ARENDA__.state;
        return S.monsterState === 'staring';
    }, { timeout: 20000 });
    await evalGame(() => {
        const A = window.__ARENDA__;
        const S = A.state;
        S.isPaused = true;
        const m = S.monster;
        A.teleport(5.5, 5);
        A.lookAt(m.position.x, 3.4, m.position.z);
    });
    await shot('27-visit-staring');
    await evalGame(() => { window.__ARENDA__.state.isPaused = false; });

    await page.waitForFunction(() => {
        return window.__ARENDA__.state.monsterState === 'hunting';
    }, { timeout: 8000 });
    await evalGame(() => {
        const A = window.__ARENDA__;
        const S = A.state;
        S.isPaused = true;
        A.teleport(8.5, 8.5);
        A.lookAt(S.monster.position.x, 3.2, S.monster.position.z);
    });
    await shot('28-visit-hunting');
    await evalGame(() => { window.__ARENDA__.state.isPaused = false; });

    // ---------- Скример / поражение ----------
    await page.waitForTimeout(100);
    await evalGame(() => window.__ARENDA__.gameOver());
    await page.waitForTimeout(300);
    await shot('29-jumpscare');
    await page.waitForTimeout(1900);
    await shot('30-gameover');

    // ---------- Перезапуск, победа, пауза, записка ----------
    await page.click('#btn-restart');
    await page.waitForTimeout(1800);
    await shot('31-restart-corridor');

    await evalGame(() => {
        const A = window.__ARENDA__;
        A.state.introActive = false;
        A.teleport(0, 5);
        A.lookAt(0, 2.6, -9);
        A.setTime(360);
        A.win();
    });
    await page.waitForTimeout(3400);
    await shot('32-win');

    await page.click('#btn-restart-win');
    await page.waitForTimeout(1800);
    await evalGame(() => {
        const A = window.__ARENDA__;
        A.state.introActive = false;
        A.teleport(3, 3);
        A.lookAt(0, 3, 0);
        A.pause(true);
    });
    await page.waitForTimeout(200);
    await shot('33-pause');
    await page.click('#btn-pause-settings');
    await page.waitForTimeout(200);
    await shot('34-pause-settings');
    await page.click('#btn-settings-back');
    await page.waitForTimeout(200);
    await page.click('#btn-resume');
    await page.waitForTimeout(700);
    await evalGame(() => {
        const A = window.__ARENDA__;
        const S = A.state;
        S.isPaused = false;
        A.teleport(-5.5, -6.5);
        A.lookAt(-8, 2.6, -8);
        A.interact('note');
    });
    await page.waitForTimeout(250);
    await shot('35-note');

    console.log('\nDone. Problems:', problems.length ? '\n' + problems.join('\n') : 'none');
} catch (err) {
    console.error('SCREENSHOT FAILURE:', err);
    await page.screenshot({ path: path.join(DIR, '99-failure.png') }).catch(() => {});
    console.log('Problems:', problems.length ? '\n' + problems.join('\n') : 'none');
    process.exitCode = 1;
} finally {
    await browser.close();
}

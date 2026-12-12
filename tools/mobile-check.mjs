/* Быстрая проверка мобильной версии (touch, горизонтальный экран). */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const DIR = 'screenshots';
fs.mkdirSync(DIR, { recursive: true });

const browser = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: ['--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding', '--mute-audio', '--hide-scrollbars'],
});
const ctx = await browser.newContext({
    viewport: { width: 844, height: 390 }, deviceScaleFactor: 1,
    hasTouch: true, isMobile: true,
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

const shot = async name => {
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${DIR}/${name}.png` });
    console.log('shot', name);
};

try {
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__ARENDA__);
    await page.waitForTimeout(500);
    const touch = await page.evaluate(() => ({
        isTouch: window.__ARENDA__.state.isTouchDevice,
        bodyClass: document.body.className,
        controls: getComputedStyle(document.getElementById('touch-controls')).display,
    }));
    console.log('touch:', JSON.stringify(touch));
    await shot('mobile-00-menu');

    await page.tap('#btn-play');
    await page.waitForTimeout(300);
    await shot('mobile-01-rules');
    await page.tap('#btn-rules-continue');
    await page.waitForTimeout(2200);
    const s1 = await page.evaluate(() => window.__ARENDA__.state.gameActive);
    console.log('gameActive:', s1);
    const touchAfter = await page.evaluate(() => ({
        controls: getComputedStyle(document.getElementById('touch-controls')).display,
        action: getComputedStyle(document.getElementById('btn-touch-action')).display,
        pauseBtn: getComputedStyle(document.getElementById('btn-touch-pause')).display,
    }));
    console.log('touch after start:', JSON.stringify(touchAfter));
    await page.evaluate(() => {
        const A = window.__ARENDA__;
        A.enterRoom();
        A.teleport(4, 3);
        A.lookAt(10, 4, 3);
        A.state.nextEventTriggerTime = 99999;
    });
    await shot('mobile-02-room');

    await page.evaluate(() => window.__ARENDA__.forceEvent(4));
    await page.waitForTimeout(600);
    await shot('mobile-03-visit');

    await page.tap('#btn-touch-pause');
    await page.waitForTimeout(300);
    const pause = await page.evaluate(() => getComputedStyle(document.getElementById('pause-screen')).display);
    console.log('pause display:', pause);
    await shot('mobile-04-pause');

    console.log('errors:', errors.length ? '\n' + errors.join('\n') : 'none');
    if (!s1 || touchAfter.controls === 'none' || touchAfter.action === 'none' ||
        pause === 'none' || errors.length) process.exitCode = 1;
} catch (e) {
    console.error('MOBILE FAILURE:', e);
    await page.screenshot({ path: `${DIR}/99-mobile-failure.png` }).catch(() => {});
    process.exitCode = 1;
} finally {
    await browser.close();
}

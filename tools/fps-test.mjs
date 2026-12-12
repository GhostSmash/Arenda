import { chromium } from 'playwright-core';

async function test(name, args) {
    const browser = await chromium.launch({
        executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        headless: true,
        args,
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto('http://127.0.0.1:5173/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__ARENDA__);
    await page.click('#btn-play');
    await page.waitForTimeout(200);
    await page.click('#btn-rules-continue');
    await page.waitForTimeout(1500);
    await page.bringToFront();
    const info = await page.evaluate(() => {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl');
        const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'no ext';
    });
    const fps = await page.evaluate(async () => {
        let n = 0;
        const t0 = performance.now();
        await new Promise(resolve => {
            function tick() {
                n++;
                if (performance.now() - t0 > 1000) resolve();
                else requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
        });
        return n;
    });
    console.log(name, '| renderer:', info, '| fps:', fps);
    await browser.close();
}

const flags = [
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-features=CalculateNativeWinOcclusion',
    '--mute-audio',
];

await test('hardware+flags', flags);
await test('swiftshader+flags', [...flags, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox']);

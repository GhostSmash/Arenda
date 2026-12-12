/* Логические проверки игры через window.__ARENDA__.
 * Запуск: node tools/logic-test.mjs (нужен dev-сервер на 127.0.0.1:5173)
 */
import { chromium } from 'playwright-core';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://127.0.0.1:5173/';
const results = [];
const pageErrors = [];

const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding', '--mute-audio', '--hide-scrollbars'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', err => pageErrors.push(err.message));
page.on('console', msg => {
    if (msg.type() === 'error') pageErrors.push('console: ' + msg.text());
});

const sleep = ms => page.waitForTimeout(ms);
const ev = fn => page.evaluate(fn);
const st = () => page.evaluate(() => {
    const S = window.__ARENDA__.state;
    return {
        gameActive: S.gameActive, paused: S.isPaused, event: S.currentEvent,
        monsterState: S.monsterState, hidden: S.isHidden,
        eventTimer: S.eventTimer, eventSubTimer: S.eventSubTimer,
        main: S.mainLight ? S.mainLight.intensity : null,
        quick: S.quickPlayMode,
        goDisplay: getComputedStyle(document.getElementById('game-over-screen')).display,
        winDisplay: getComputedStyle(document.getElementById('win-screen')).display,
        pauseDisplay: getComputedStyle(document.getElementById('pause-screen')).display,
        settingsDisplay: getComputedStyle(document.getElementById('settings-screen')).display,
        startDisplay: getComputedStyle(document.getElementById('start-screen')).display,
        rulesDisplay: getComputedStyle(document.getElementById('rules-screen')).display,
    };
});

async function waitFor(fn, timeout = 6000) {
    await page.waitForFunction(fn, undefined, { timeout });
}

async function check(name, fn) {
    try {
        await fn();
        results.push(['PASS', name]);
        console.log('  PASS', name);
    } catch (err) {
        results.push(['FAIL', name, err.message]);
        console.log('  FAIL', name, '-', err.message);
    }
    // между тестами гасим случайные события
    await ev(() => { window.__ARENDA__.state.nextEventTriggerTime = 99999; }).catch(() => {});
}

function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'assertion failed');
}

async function resetToRoom() {
    await ev(() => {
        const A = window.__ARENDA__;
        A.resetGame();
    });
    await sleep(500);
    await ev(() => {
        const A = window.__ARENDA__, S = A.state;
        S.introActive = false;
        A.enterRoom();
        A.pause(false);
        A.teleport(0, 4);
        A.lookAt(0, 4, -9);
        S.nextEventTriggerTime = 99999;
    });
    await sleep(250);
}

try {
    await page.goto(URL, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__ARENDA__);
    await sleep(400);
    await page.click('#btn-play');
    await page.waitForTimeout(250);
    await page.click('#btn-rules-continue');
    await waitFor(() => window.__ARENDA__.state.gameActive);
    await sleep(1500);
    await resetToRoom();

    // 1. Щиток: успеть выключить во время fuse_walking
    await check('FUSE: рубильник завершает событие и возвращает свет', async () => {
        await ev(() => window.__ARENDA__.forceEvent(3));
        await waitFor(() => window.__ARENDA__.state.monsterState === 'fuse_walking');
        await ev(() => window.__ARENDA__.interact('fusebox'));
        await waitFor(() => window.__ARENDA__.state.currentEvent === 0);
        const s = await st();
        assert(s.main > 0.5, 'свет не вернулся, main=' + s.main);
    });

    // 2. ТВ + укрытие: безопасно
    await check('TV: в укрытии событие заканчивается без поражения', async () => {
        await ev(() => {
            const A = window.__ARENDA__;
            A.forceEvent(1);
            A.hide('bed');
            A.state.eventTimer = 0.05;
        });
        await waitFor(() => window.__ARENDA__.state.currentEvent === 0);
        let s = await st();
        assert(s.gameActive, 'игрок умер в укрытии');
        await ev(() => window.__ARENDA__.unhide());
        s = await st();
        assert(s.gameActive, 'после безопасного события игра должна продолжаться');
    });

    // 3. ТВ без укрытия: поражение
    await check('TV: без укрытия наступает поражение', async () => {
        await ev(() => {
            const A = window.__ARENDA__;
            A.forceEvent(1);
            A.state.eventTimer = 0.05;
        });
        await waitFor(() => !window.__ARENDA__.state.gameActive);
        const s = await st();
        assert(s.goDisplay === 'flex', 'экран поражения не показан');
    });

    await resetToRoom();

    // 4. Окно: смотреть в сторону — безопасно
    await check('WINDOW: если не смотреть в окно — событие проходит', async () => {
        await ev(() => {
            const A = window.__ARENDA__;
            A.forceEvent(2);
            A.teleport(0, 4);
            A.lookAt(0, 5, -9);
            A.state.eventTimer = 0.05;
        });
        await waitFor(() => window.__ARENDA__.state.currentEvent === 0);
        const s = await st();
        assert(s.gameActive, 'игрок умер, хотя не смотрел в окно');
    });

    // 5. Окно: при долгом взгляде — поражение
    await check('WINDOW: долгий взгляд в окно убивает', async () => {
        await ev(() => {
            const A = window.__ARENDA__;
            A.forceEvent(2);
            A.teleport(0, 4);
            A.lookAt(-10, 5, 0);
        });
        await waitFor(() => !window.__ARENDA__.state.gameActive);
    });

    await resetToRoom();

    // 6. VISIT + укрытие до входа: монстр уходит
    await check('VISIT: укрытие до входа — монстр уходит', async () => {
        await ev(() => {
            const A = window.__ARENDA__;
            A.forceEvent(4);
            A.hide('wardrobe');
            A.state.eventSubTimer = 0.02;
        });
        await waitFor(() => ['door_opening', 'entering'].includes(window.__ARENDA__.state.monsterState));
        await ev(() => {
            const S = window.__ARENDA__.state;
            S.monsterState = 'staring';
            S.eventSubTimer = 1.1;
        });
        await waitFor(() => window.__ARENDA__.state.monsterState === 'leaving');
        await waitFor(() => window.__ARENDA__.state.currentEvent === 0, 8000);
        const s = await st();
        assert(s.gameActive, 'игрок умер, хотя спрятался до входа');
        await ev(() => window.__ARENDA__.unhide());
    });

    // 7. VISIT: укрытие во время охоты не спасает
    await check('VISIT: охота убивает даже спрятавшегося', async () => {
        await ev(() => {
            const A = window.__ARENDA__;
            A.forceEvent(4);
            A.state.eventSubTimer = 0.02;
        });
        await waitFor(() => window.__ARENDA__.state.monsterState === 'door_opening');
        await waitFor(() => window.__ARENDA__.state.monsterState === 'entering');
        await ev(() => {
            const A = window.__ARENDA__;
            A.hide('wardrobe');
            A.state.monsterState = 'hunting';
        });
        await waitFor(() => !window.__ARENDA__.state.gameActive, 8000);
        const s = await st();
        assert(s.hidden, 'тест должен был закончиться в укрытии');
        assert(s.goDisplay === 'flex', 'нет экрана поражения');
    });

    await resetToRoom();

    // 8. Пауза -> настройки -> назад -> продолжить
    await check('PAUSE: настройки и возврат работают', async () => {
        await ev(() => window.__ARENDA__.pause(true));
        await sleep(150);
        let s = await st();
        assert(s.paused && s.pauseDisplay === 'flex', 'пауза не открылась');
        await page.click('#btn-pause-settings');
        await sleep(150);
        s = await st();
        assert(s.settingsDisplay === 'flex' && s.pauseDisplay === 'none', 'настройки из паузы не открылись');
        await page.click('#btn-settings-back');
        await sleep(150);
        s = await st();
        assert(s.pauseDisplay === 'flex' && s.settingsDisplay === 'none', 'возврат к паузе не сработал');
        await page.click('#btn-resume');
        await sleep(800);
        s = await st();
        assert(!s.paused, 'игра не продолжилась после кнопки «Продолжить»');
    });

    // 9. Esc в настройках из паузы
    await check('PAUSE: Esc закрывает настройки', async () => {
        await ev(() => window.__ARENDA__.pause(true));
        await sleep(120);
        await page.click('#btn-pause-settings');
        await sleep(120);
        await page.keyboard.press('Escape');
        await sleep(150);
        const s = await st();
        assert(s.pauseDisplay === 'flex' && s.settingsDisplay === 'none', 'Esc не вернул к паузе');
        await ev(() => { window.__ARENDA__.state.isPaused = false; document.getElementById('pause-screen').style.display = 'none'; });
    });

    // 10. Выход в меню -> игра
    await check('MENU: выход в меню и повторный запуск', async () => {
        await ev(() => window.__ARENDA__.pause(true));
        await sleep(120);
        await page.click('#btn-pause-exit');
        await sleep(250);
        let s = await st();
        assert(s.startDisplay === 'flex' && !s.gameActive, 'выход в меню не сработал');
        await page.click('#btn-open-settings');
        await sleep(150);
        await page.keyboard.press('Escape');
        await sleep(150);
        s = await st();
        assert(s.startDisplay === 'flex' && s.settingsDisplay === 'none', 'Esc не закрыл настройки меню');
        await page.click('#btn-play');
        await sleep(150);
        await page.click('#btn-rules-continue');
        await waitFor(() => window.__ARENDA__.state.gameActive);
        s = await st();
        assert(s.gameActive, 'игра не запустилась повторно');
    });

    // 11. Быстрый режим
    await check('QUICK: быстрый режим применяется', async () => {
        await ev(() => {
            const A = window.__ARENDA__;
            A.exitToMenu();
            document.getElementById('toggle-quickplay').checked = true;
            document.getElementById('toggle-quickplay').dispatchEvent(new Event('change'));
        });
        await sleep(150);
        await page.click('#btn-play');
        await sleep(150);
        await page.click('#btn-rules-continue');
        await waitFor(() => window.__ARENDA__.state.gameActive);
        const s = await st();
        assert(s.quick === true, 'quickPlayMode не включился');
        // вернуть настройку обратно
        await ev(() => {
            document.getElementById('toggle-quickplay').checked = false;
            document.getElementById('toggle-quickplay').dispatchEvent(new Event('change'));
        });
    });

    // 12. Победа
    await check('WIN: экран победы и рестарт', async () => {
        await ev(() => {
            const A = window.__ARENDA__;
            A.state.introActive = false;
            A.win();
        });
        await sleep(500);
        let s = await st();
        assert(s.winDisplay === 'flex', 'экран победы не показан');
        await page.click('#btn-restart-win');
        await sleep(700);
        s = await st();
        assert(s.gameActive && s.winDisplay === 'none', 'рестарт после победы не сработал');
    });
} finally {
    const failed = results.filter(r => r[0] === 'FAIL');
    console.log('\n========== ЛОГИКА: ' + (results.length - failed.length) + '/' + results.length + ' ==========');
    if (failed.length) failed.forEach(r => console.log('FAIL:', r[1], '->', r[2]));
    console.log('Ошибки страницы:', pageErrors.length ? '\n' + pageErrors.join('\n') : 'нет');
    await browser.close();
    if (failed.length || pageErrors.length) process.exitCode = 1;
}

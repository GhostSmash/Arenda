/** ==========================================
 * ЛОКАЛИЗАЦИЯ (RU / EN)
 * ========================================== */
const I18N = {
    ru: {
        title: 'АРЕНДА',
        subtitle: 'КВАРТИРА №13',
        menu_play: 'Играть',
        menu_settings: 'Настройки',
        menu_rules: 'Правила',
        rules_title: 'ПРАВИЛА ИГРЫ',
        rules_line1: 'Он везде.',
        rules_line2: 'Он рядом.',
        rules_line3: 'Берегись его.',
        rules_tv: 'Если телевизор включился сам — немедленно спрячьтесь под кроватью или в шкафу.',
        rules_window: 'Если стучат в окно — не смотрите туда. Отвернитесь и ждите, пока оно не уйдёт.',
        rules_fuse: 'Если выбило пробки — найдите щиток на стене и включите свет. У вас 8 секунд, иначе он вас найдёт.',
        rules_visit: 'Если он заходит в комнату — спрячьтесь под кроватью, пока он не уйдёт.',
        rules_goal: 'Доживите до 06:00.',
        rules_continue: 'Продолжить',
        rules_control_move: 'Движение',
        rules_control_action: 'Действие',
        settings_title: 'НАСТРОЙКИ',
        settings_display: 'Экран',
        settings_sound: 'Звук',
        settings_language: 'Язык',
        settings_quality: 'Качество графики',
        settings_quality_low: 'Низкое',
        settings_quality_medium: 'Среднее',
        settings_quality_high: 'Высокое',
        settings_shaders: 'Пост-обработка (шейдеры)',
        settings_vfx: 'VHS/глитч-эффекты',
        settings_quickplay: 'Быстрая игра (тест)',
        settings_master_volume: 'Общая громкость',
        settings_scare_volume: 'Громкость скримеров',
        settings_ambient_volume: 'Фоновая музыка',
        settings_back: 'Назад',
        pause_title: 'ПАУЗА',
        pause_resume: 'Продолжить',
        pause_settings: 'Настройки',
        pause_exit: 'Выйти в меню',
        note_close_hint: '(нажмите, чтобы закрыть)',
        blackout_wardrobe: 'Вы прячетесь в шкафу...',
        interaction_door: 'Открыть дверь',
        interaction_note: 'Читать записку',
        interaction_wardrobe: 'Спрятаться',
        interaction_fusebox: 'Включить щиток',
        interaction_bed: 'Спрятаться под кроватью',
        lmb_prefix: 'ЛКМ — ',
        gameover_title: 'ВАС НАШЛИ',
        gameover_restart: 'Попробовать снова',
        win_title: 'ВЫ ДОЖИЛИ ДО УТРА',
        win_subtitle: 'Смена окончена.',
        win_restart: 'Играть заново',
        rotate_title: 'ПОВЕРНИТЕ ТЕЛЕФОН',
        rotate_text: 'Игра доступна только в горизонтальной ориентации экрана',
        loading_text: 'ЗАГРУЗКА...',
        survive_text: 'ПРОЖИВИТЕ ДО 06:00',
        hud_objective: 'Дожить до 06:00',
        event_fuse_hint: 'ВКЛЮЧИТЕ ЩИТОК',
        event_visit_hint: 'СПРЯЧЬТЕСЬ',
    },
    en: {
        title: 'THE LEASE',
        subtitle: 'APARTMENT №13',
        menu_play: 'Play',
        menu_settings: 'Settings',
        menu_rules: 'Rules',
        rules_title: 'RULES OF THE GAME',
        rules_line1: 'It is everywhere.',
        rules_line2: 'It is near.',
        rules_line3: 'Beware of it.',
        rules_tv: 'If the TV turns on by itself — immediately hide under the bed or in the wardrobe.',
        rules_window: 'If something knocks on the window — do not look. Turn away and wait until it leaves.',
        rules_fuse: 'If the power goes out — find the fuse box on the wall and turn the light back on. You have 8 seconds, or it will find you.',
        rules_visit: 'If it enters the room — hide under the bed until it leaves.',
        rules_goal: 'Survive until 06:00.',
        rules_continue: 'Continue',
        rules_control_move: 'Move',
        rules_control_action: 'Action',
        settings_title: 'SETTINGS',
        settings_display: 'Display',
        settings_sound: 'Sound',
        settings_language: 'Language',
        settings_quality: 'Graphics quality',
        settings_quality_low: 'Low',
        settings_quality_medium: 'Medium',
        settings_quality_high: 'High',
        settings_shaders: 'Post-processing (shaders)',
        settings_vfx: 'VHS/glitch effects',
        settings_quickplay: 'Quick play (test mode)',
        settings_master_volume: 'Master volume',
        settings_scare_volume: 'Jumpscare volume',
        settings_ambient_volume: 'Background music',
        settings_back: 'Back',
        pause_title: 'PAUSED',
        pause_resume: 'Resume',
        pause_settings: 'Settings',
        pause_exit: 'Exit to menu',
        note_close_hint: '(tap to close)',
        blackout_wardrobe: 'You are hiding in the wardrobe...',
        interaction_door: 'Open door',
        interaction_note: 'Read note',
        interaction_wardrobe: 'Hide',
        interaction_fusebox: 'Turn on power',
        interaction_bed: 'Hide under the bed',
        lmb_prefix: 'LMB — ',
        gameover_title: 'YOU WERE FOUND',
        gameover_restart: 'Try again',
        win_title: 'YOU SURVIVED THE NIGHT',
        win_subtitle: 'Shift complete.',
        win_restart: 'Play again',
        rotate_title: 'ROTATE YOUR PHONE',
        rotate_text: 'The game is only available in landscape orientation',
        loading_text: 'LOADING...',
        survive_text: 'SURVIVE UNTIL 06:00',
        hud_objective: 'Survive until 06:00',
        event_fuse_hint: 'TURN ON THE POWER',
        event_visit_hint: 'HIDE',
    }
};

let currentLang = localStorage.getItem('arenda_lang') ||
    (navigator.language && navigator.language.startsWith('en') ? 'en' : 'ru');

export function getLang() { return currentLang; }

export function t(key) {
    return (I18N[currentLang] && I18N[currentLang][key]) || I18N.ru[key] || key;
}

/** Применяет перевод ко всем элементам с data-i18n атрибутом */
export function applyTranslations() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        el.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        el.setAttribute('placeholder', t(key));
    });
    document.documentElement.lang = currentLang;
}

export function setLanguage(lang) {
    if (!I18N[lang]) return;
    currentLang = lang;
    localStorage.setItem('arenda_lang', lang);
    applyTranslations();
}

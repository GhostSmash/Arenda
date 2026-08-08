========================================================
 АРЕНДА — 3D ХОРРОР. КАРТА КОДА
========================================================

Структура проекта:
  index.html   — только DOM-структура (экраны, UI-оверлеи, мобильные элементы)
  style.css    — все стили интерфейса, джойстик/кнопки, экран поворота, дизайн меню
  main.js      — вся игровая логика: Web Audio API, Three.js, ПК- и тач-управление
  README.txt   — этот файл

Все номера строк ниже указаны для файла main.js.


--------------------------------------------------------
1. СВЕТ, ФОГ И ГРАФИЧЕСКИЕ НАСТРОЙКИ
--------------------------------------------------------

Общая инициализация сцены/камеры/рендерера, фог и пост-обработка:
  function init3D()                         строка 255
    - scene.background / scene.fog          сразу внутри init3D()
    - renderer.shadowMap (мягкие тени)      внутри init3D()
    - Кастомный постпроцессинг-шейдер (хроматическая аберрация,
      зерно/шум, виньетка, цветовой оттенок) задан прямо внутри
      init3D() в виде строк GLSL (postShaders.vertex / .fragment)

Построение комнаты, источники света, объекты сцены:
  function buildRoom()                      строка 334
    - ambientLight, mainLight, tvLight      внутри buildRoom()
    - Небо, луна, звёзды за окном

Обновление текстуры настенных часов (Canvas-текстура):
  function updateClockTexture(timeStr)      строка 582

Изменения освещения и фога по ходу игры:
  startEventTV()       строка 909
  startEventWindow()    строка 917
  startEventFuse()       строка 925
  endEvent()               строка 938
  triggerWin()               строка 977  — тёплый "рассветный" свет
  resetGame()                   строка 1167 — полный сброс значений света/фога

Рендер-цикл (применение пост-шейдера каждый кадр):
  function animate()                        строка 1051


--------------------------------------------------------
2. ТРИГГЕРЫ СОБЫТИЙ (ТВ, ОКНО, ЩИТОК)
--------------------------------------------------------

  const EVENTS = { NONE, TV, WINDOW, FUSE }     ~строка 245
  function triggerRandomEvent()                  строка 888
  function startEventTV()                          строка 909
  function startEventWindow()                        строка 917
  function startEventFuse()                             строка 925
  function updateEvents(delta)                             строка 995
  function endEvent()                                          строка 938
  function handleInteraction(obj)                                строка 854
      - 'note'     -> показать текст записки (#note-ui)
      - 'wardrobe' -> спрятаться (только если currentEvent === TV)
      - 'fusebox'  -> поднять рубильник и завершить событие FUSE

Определение объекта под прицелом (raycaster) — внутри animate(),
рядом с блоком движения игрока; там же обновляется текст подсказки
#interaction-hint (единый код для мыши и тач — прицел всегда в центре
экрана, поэтому наводка работает одинаково на ПК и мобилке).


--------------------------------------------------------
3. ПАРАМЕТРЫ ИГРОКА, СКОРОСТЬ И УПРАВЛЕНИЕ
--------------------------------------------------------

  let pitch = 0, yaw = 0;                   ~строка 226   — углы обзора камеры
  const moveState = {w,a,s,d}               ~строка 227   — состояние клавиш (ПК)
  const playerSpeed = 8.0;                  ~строка 228   — скорость перемещения

  const isTouchDevice = ...                 строка 235   — определение тач-устройства
  let joystickVec = { x, y }                ~строка 236   — вектор ввода с джойстика

Управление на ПК (мышь + клавиатура + пауза через pointerlock):
  function setupControls()                  строка 603
      - mousemove   -> pitch/yaw
      - keydown/keyup -> moveState (WASD + ЙЦУКЕН)
      - mousedown   -> взаимодействие / закрытие записки / pointer lock
      - pointerlockchange -> пауза при выходе (Esc)
      - в конце вызывает setupTouchControls(), если isTouchDevice === true

Управление на мобильных (джойстик + свайп-взгляд + кнопки):
  function setupTouchControls()             строка 674
      - joystick-zone (touchstart/move/end) -> джойстик слева,
        пишет нормализованный вектор в joystickVec (x,y от -1 до 1)
      - touchstart/touchmove по правой половине экрана -> свайп
        вращает камеру (замена движения мыши), сенсивность
        touchLookSensitivity ~строка 240
      - btn-touch-action (замена ЛКМ) -> handleInteraction() /
        закрытие записки
      - btn-touch-pause -> ручная пауза (т.к. на мобилках нет ESC)

Безопасный запрос Pointer Lock (пропускается на тач-устройствах,
т.к. там не нужен/не поддерживается):
  function safeRequestPointerLock()         строка 1145

Проверка и требование горизонтальной ориентации экрана:
  function checkOrientation()               строка 812
      - слушает 'resize' и 'orientationchange'
      - на портретной ориентации показывает #rotate-screen и ставит
        игру на паузу (isPaused = true)
      - вызывается при старте игры (startGame) и при resetGame()

Коллизии игрока со стенами и мебелью (радиус игрока pr = 0.8):
  function checkCollision(pos)              строка 836

Само движение — единый блок для WASD и джойстика:
  function animate()                        строка 1051, блок
      "if (!isHidden) { ... }"
      - сначала считается moveVec от клавиш (WASD)
      - затем прибавляется вклад от joystickVec (мобильный джойстик)
      - результат нормализуется и умножается на playerSpeed * delta

Начальная позиция камеры/игрока задаётся в init3D() (camera.position)
и заново в resetGame() при перезапуске игры.


--------------------------------------------------------
4. СМЕНА ВРЕМЕНИ И ПОБЕДА/ПОРАЖЕНИЕ
--------------------------------------------------------

  let gameTimeSeconds = 0;                  ~строка 218   — 0 = 00:00
  const MAX_TIME = 360;                     ~строка 219   — 360 сек = 06:00

  function formatTime(seconds)              строка 881

Обновление времени и проверка условия победы — каждый кадр в animate():
  function animate()                        строка 1051
      gameTimeSeconds += delta;
      if (gameTimeSeconds >= MAX_TIME) triggerWin();
      if (... nextEventTriggerTime ...) triggerRandomEvent();

Поражение (игрока поймали) + СТРАШНЫЙ ДЖАМПСКЕЙР:
  function triggerGameOver()                строка 956
      - playJumpscare() — звук: дисторшн-аккорд + резкий низкочастотный
        "удар" + пронзительный "визг" (все три наложены друг на друга)
      - визуально: слой #jumpscare-layer с CSS-"лицом" (светящиеся
        глаза + чёрный рот) — резко масштабируется и трясётся
        (jumpscare-pop / jumpscare-shake в style.css), плюс
        бело-красная вспышка фона (jumpscare-flash-bg)
      - через 600мс включается класс .flash на #game-over-screen
        (красный радиальный фон, как было изначально)

Звук джампскейра целиком:
  function playJumpscare()                  строка 77   (в аудио-блоке)

Победа (дожил до 06:00):
  function triggerWin()                     строка 977

Перезапуск игры (полный сброс времени, событий, игрока, света, UI
и классов джампскейра):
  function resetGame()                      строка 1167

Старт игры (первый запуск из стартового экрана, работает и по клику,
и по тапу):
  function startGame()                      строка 1150
  document.getElementById('btn-start')...   ниже startGame()
      - слушает и 'click', и 'touchend'


--------------------------------------------------------
5. МОБИЛЬНАЯ ВЕРСИЯ — ЧТО ДОБАВЛЕНО
--------------------------------------------------------

index.html:
  #rotate-screen       — экран-заглушка "поверните телефон"
  #touch-controls      — контейнер сенсорного UI (скрыт по умолчанию,
                          показывается через класс body.touch-device)
  #joystick-zone / #joystick-base / #joystick-stick — джойстик
  #btn-touch-action     — круглая кнопка справа снизу, замена ЛКМ
  #btn-touch-pause      — кнопка паузы справа сверху
  #jumpscare-layer / #jumpscare-face / .scare-eye — слои джампскейра
  .title-letter x6      — буквы заголовка "АРЕНДА" с покаскадной
                          анимацией появления и глитч-эффектом

style.css:
  #rotate-screen + @media (max-aspect-ratio / max-width+portrait)
                          — показ экрана поворота только в портретной
                            ориентации на маленьких экранах
  .touch-btn / .touch-btn-action / .touch-btn-pause — стили кнопок
  #joystick-base / #joystick-stick — стили джойстика
  #start-bg-fog, keyframes fog-drift — анимированный туман в меню
  .title-letter, keyframes letter-drop — эффект появления букв
  #jumpscare-layer.play, keyframes jumpscare-pop/shake/flash-bg —
                          анимация страшного скримера
  @media (max-height: 500px) — адаптация UI под низкий альбомный
                                экран телефона

main.js:
  isTouchDevice           — определяется один раз при загрузке
  setupTouchControls()    — вся логика джойстика/свайпа/кнопок
  checkOrientation()      — слежение за ориентацией экрана
  safeRequestPointerLock() — обёртка, отключающая pointer lock на тач
  playJumpscare()          — усиленный, более страшный звук поражения
  triggerGameOver()          — синхронизация звука с визуальным скримером

/* Поведение внутри Telegram: тема, системная «Назад», вибрация, защита от случайного закрытия.
   Вне Telegram все функции безопасно ничего не делают. */
let app = null;
let closingGuard = false;
const root = document.documentElement;
const can = version => Boolean(app?.isVersionAtLeast(version));

if (/Android/i.test(navigator.userAgent)) root.dataset.platform = 'android';

export function connectTelegram(webApp, onBack, onTheme) {
  app = webApp;
  root.dataset.tg = '';
  if (app.platform.startsWith('android')) root.dataset.platform = 'android';
  // Telegram для Android сообщает класс устройства в конце User-Agent: LOW, AVERAGE или HIGH.
  if (/Telegram-Android\/[^)]*;\s*LOW\)/.test(navigator.userAgent)) root.dataset.lite = '';

  const applyTheme = () => {
    root.dataset.theme = app.colorScheme === 'dark' ? 'dark' : 'light';
  };
  applyTheme();
  app.onEvent('themeChanged', () => { applyTheme(); onTheme(app.colorScheme === 'dark'); });
  if (can('6.1')) {
    root.dataset.tgBack = '';
    app.BackButton.onClick(onBack);
  }
  // Списки листаются вверх и вниз, поэтому свайп не должен сворачивать приложение.
  if (can('7.7')) app.disableVerticalSwipes();
  showScreen(false);
  app.ready();
  app.expand();
}

/* nested: поверх страницы открыт итог, у него другой фон. back: есть куда вернуться */
export function showScreen(nested, back = nested) {
  if (!can('6.1')) return;
  const color = nested ? 'secondary_bg_color' : 'bg_color';
  app.BackButton[back ? 'show' : 'hide']();
  app.setHeaderColor(color);
  app.setBackgroundColor(color);
  if (can('7.10')) app.setBottomBarColor(color);
}

export function guardClosing(on) {
  if (!can('6.2') || on === closingGuard) return;
  closingGuard = on;
  if (on) app.enableClosingConfirmation();
  else app.disableClosingConfirmation();
}

export function haptic(kind) {
  if (!can('6.1')) return;
  if (kind === 'select') app.HapticFeedback.selectionChanged();
  else if (kind === 'tap') app.HapticFeedback.impactOccurred('light');
  else if (kind === 'push') app.HapticFeedback.impactOccurred('medium');
  else app.HapticFeedback.notificationOccurred(kind);
}

export function ask(question) {
  if (!can('6.2')) return Promise.resolve(confirm(question));
  return new Promise(resolve => app.showConfirm(question, resolve));
}

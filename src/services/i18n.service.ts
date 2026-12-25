import { computed, effect, Injectable, signal } from '@angular/core';

import { formatDate, parseDate, priceAgeDays } from '../shared/station-utils.ts';
import { LPGStation } from '../types.ts';

export type Lang = 'he' | 'ru' | 'en';
const STORAGE_KEY = 'lpg.lang';

/** Each phrase: Hebrew, Russian, English. */
const PHRASES = {
  title: ['תחנות גפ״מ', 'Газовые заправки', 'LPG stations'],
  language: ['שפה', 'Язык', 'Language'],
  search: ['עיר, תחנה או רשת', 'Город, станция или сеть', 'City, station or brand'],
  clearSearch: ['ניקוי החיפוש', 'Очистить поиск', 'Clear search'],
  sort: ['מיון', 'Сортировка', 'Sort by'],
  near: ['הקרובות', 'Ближайшие', 'Nearest'],
  price: ['הזולות', 'Дешёвые', 'Cheapest'],
  city: ['לפי עיר', 'По городу', 'By city'],
  brand: ['רשת', 'Сеть', 'Brand'],
  allBrands: ['כל הרשתות', 'Все сети', 'All brands'],
  Private: ['עצמאית', 'Частная', 'Independent'],
  shown: ['תחנות', 'Станций', 'Stations'],
  list: ['רשימה', 'Список', 'List'],
  map: ['מפה', 'Карта', 'Map'],
  add: ['הוספת תחנה', 'Добавить станцию', 'Add a station'],
  data: ['נתונים ועדכון', 'Данные и обновление', 'Data and updates'],
  loading: ['טוען תחנות…', 'Загружаю станции…', 'Loading stations…'],
  loadFailed: ['לא הצלחנו לטעון את התחנות.', 'Не удалось загрузить станции.', 'Stations could not be loaded.'],
  retry: ['ניסיון נוסף', 'Повторить', 'Try again'],
  noStations: ['עדיין אין תחנות', 'Станций пока нет', 'No stations yet'],
  noStationsHint: [
    'אפשר לטעון את הרשימה שמצורפת לאפליקציה.',
    'Загрузите список, который идёт вместе с приложением.',
    'Load the list that comes with the app.',
  ],
  loadList: ['טעינת הרשימה', 'Загрузить список', 'Load the list'],
  nothingFound: ['לא נמצאו תחנות', 'Ничего не найдено', 'Nothing found'],
  resetFilters: ['איפוס הסינון', 'Сбросить фильтры', 'Reset filters'],
  locate: ['המיקום שלי', 'Где я', 'My location'],
  locateFailed: [
    'המיקום לא זמין. יש לאשר גישה למיקום בהגדרות הדפדפן.',
    'Местоположение недоступно. Разрешите доступ к нему в настройках браузера.',
    'Location is unavailable. Allow access to it in the browser settings.',
  ],
  km: ['ק״מ', 'км', 'km'],
  perLitre: ['לליטר', 'за литр', 'per litre'],
  noPrice: ['אין מחיר', 'Цены нет', 'No price'],
  chainList: ['מחירון הרשת', 'Прайс сети', 'Chain price list'],
  chainMax: ['מחיר מרבי מומלץ של הרשת', 'Рекомендованный максимум сети', 'Recommended maximum of the chain'],
  chainHint: [
    'המחיר בתחנה עשוי להיות שונה.',
    'На самой станции цена может отличаться.',
    'The price at the pump may differ.',
  ],
  lastSeen: ['המחיר האחרון שנראה בתחנה', 'Последняя известная цена на станции', 'Last price seen at the pump'],
  oldPrice: ['מחיר ישן', 'Старая цена', 'Old price'],
  priceDate: ['המחיר מתאריך', 'Цена на', 'Price as of'],
  navigate: ['ניווט', 'Маршрут', 'Navigate'],
  details: ['פרטים', 'Подробнее', 'Details'],
  close: ['סגירה', 'Закрыть', 'Close'],
  back: ['חזרה', 'Назад', 'Back'],
  edit: ['עריכה', 'Изменить', 'Edit'],
  address: ['כתובת', 'Адрес', 'Address'],
  phone: ['טלפון', 'Телефон', 'Phone'],
  approximate: ['מיקום משוער', 'Место приблизительное', 'Approximate location'],
  approximateHint: [
    'הנקודה במפה עלולה לסטות בכמה קילומטרים. כדאי לבדוק לפני הנסיעה.',
    'Точка на карте может отличаться на несколько километров. Проверьте перед поездкой.',
    'The point may be a few kilometres off. Check before you drive.',
  ],
  callFirst: [
    'כדאי להתקשר לפני נסיעה ארוכה: משאבת הגז אינה פועלת תמיד.',
    'Перед дальней поездкой лучше позвонить: газовая колонка работает не всегда.',
    'Call before a long drive: the LPG pump is not always working.',
  ],
  outOfOrder: ['לא פועלת זמנית', 'Временно не работает', 'Temporarily out of order'],
  note: ['הערה', 'Заметка', 'Note'],
  noteHint: ['לדוגמה: פתוח עד 22:00', 'Например: работает до 22:00', 'For example: open until 22:00'],
  save: ['שמירה', 'Сохранить', 'Save'],
  saving: ['שומר…', 'Сохраняю…', 'Saving…'],
  saved: ['נשמר', 'Сохранено', 'Saved'],
  saveFailed: ['השמירה נכשלה. נסו שוב.', 'Не удалось сохранить. Попробуйте ещё раз.', 'Could not save. Try again.'],
  nameTaken: ['כבר קיימת תחנה בשם הזה.', 'Станция с таким названием уже есть.', 'A station with this name already exists.'],
  notFound: ['התחנה לא נמצאה', 'Станция не найдена', 'Station not found'],
  editTitle: ['עריכת תחנה', 'Изменить станцию', 'Edit station'],
  name: ['שם התחנה', 'Название', 'Station name'],
  nameHe: ['שם בעברית', 'Название на иврите', 'Name in Hebrew'],
  cityHe: ['עיר בעברית', 'Город на иврите', 'City in Hebrew'],
  cityEn: ['עיר באנגלית', 'Город на английском', 'City in English'],
  priceField: ['מחיר לליטר, ₪', 'Цена за литр, ₪', 'Price per litre, ₪'],
  works: ['התחנה פועלת', 'Станция работает', 'The station is working'],
  place: ['מיקום', 'Место', 'Location'],
  placeHint: ['לחצו על המפה או גררו את הסימון.', 'Нажмите на карту или перетащите метку.', 'Tap the map or drag the pin.'],
  fillRequired: ['יש למלא שם, רשת ומיקום.', 'Заполните название, сеть и место на карте.', 'Fill in the name, brand and location.'],
  remove: ['מחיקת התחנה', 'Удалить станцию', 'Delete station'],
  removeAsk: ['למחוק את התחנה לצמיתות?', 'Удалить станцию навсегда?', 'Delete this station for good?'],
  removeYes: ['כן, למחוק', 'Да, удалить', 'Yes, delete'],
  cancel: ['ביטול', 'Отмена', 'Cancel'],
  savedCopy: ['אין קשר לשרת. רשימה שמורה מ־', 'Нет связи с сервером. Сохранённый список от', 'No connection to the server. Saved list from'],
  updateReady: ['גרסה חדשה מוכנה', 'Готова новая версия', 'A new version is ready'],
  updateNow: ['עדכון', 'Обновить', 'Update'],
  install: ['התקנת האפליקציה', 'Установить приложение', 'Install the app'],
  installHint: [
    'אייקון במסך הבית, והרשימה נפתחת גם בלי חיבור לאינטרנט.',
    'Иконка на главном экране, а список открывается и без интернета.',
    'An icon on the home screen, and the list opens without internet.',
  ],
  installManual: [
    'אם אין כפתור: ב־Safari בחרו ״שיתוף״ ← ״הוספה למסך הבית״, ובדפדפן אחר ״התקנה״ בתפריט.',
    'Если кнопки нет: в Safari нажмите «Поделиться» → «На экран „Домой“», в другом браузере найдите «Установить» в меню.',
    'No button? In Safari choose Share → Add to Home Screen; in another browser look for Install in the menu.',
  ],
  importTitle: ['עדכון מקובץ', 'Обновить из файла', 'Update from a file'],
  importHint: [
    'אפשר לטעון GPX, KML, CSV, JSON או ZIP. תחנות קיימות יתעדכנו, חדשות יתווספו, ושום דבר לא יימחק.',
    'Подойдёт GPX, KML, CSV, JSON или ZIP. Известные станции обновятся, новые добавятся, ничего не удалится.',
    'GPX, KML, CSV, JSON or ZIP. Known stations are updated, new ones are added, nothing is deleted.',
  ],
  mylpgHint: [
    'רשימה עם מחירים אפשר להוריד לשימוש אישי מאתר myLPG.eu: בחרו GPX ואז בחרו כאן את הקובץ.',
    'Список с ценами можно скачать для себя на сайте myLPG.eu: выберите GPX, затем укажите файл здесь.',
    'You can download a list with prices for personal use from myLPG.eu: choose GPX, then pick the file here.',
  ],
  openMylpg: ['פתיחת myLPG.eu', 'Открыть myLPG.eu', 'Open myLPG.eu'],
  chooseFile: ['בחירת קובץ', 'Выбрать файл', 'Choose a file'],
  checking: ['בודק את הקובץ…', 'Проверяю файл…', 'Checking the file…'],
  willAdd: ['חדשות', 'Новых', 'New'],
  willUpdate: ['יתעדכנו', 'Обновятся', 'To update'],
  unchanged: ['ללא שינוי', 'Без изменений', 'Unchanged'],
  withPrice: ['עם מחיר', 'С ценой', 'With a price'],
  fileNoPrices: ['אין בקובץ מחירים, רק תחנות.', 'В файле нет цен, только станции.', 'The file has stations but no prices.'],
  skipped: ['שורות שדולגו', 'Пропущено строк', 'Skipped rows'],
  apply: ['עדכון הרשימה', 'Обновить список', 'Update the list'],
  applied: ['הרשימה עודכנה', 'Список обновлён', 'The list is updated'],
  nothingNew: ['אין בקובץ חדש.', 'В файле нет ничего нового.', 'There is nothing new in the file.'],
  importFailed: ['העדכון נכשל. נסו שוב.', 'Обновить не удалось. Попробуйте ещё раз.', 'The update failed. Try again.'],
  unsupported_file: ['סוג הקובץ אינו נתמך.', 'Такой файл не подходит.', 'This file type is not supported.'],
  broken_file: ['הקובץ פגום.', 'Файл повреждён.', 'The file is damaged.'],
  no_stations: ['לא נמצאו בקובץ תחנות בישראל.', 'В файле нет станций в Израиле.', 'The file has no stations in Israel.'],
  file_too_large: ['הקובץ גדול מדי.', 'Файл слишком большой.', 'The file is too large.'],
  bundledTitle: ['הרשימה המצורפת', 'Встроенный список', 'Built-in list'],
  bundledHint: [
    'תחנות ידועות עם מיקום ממרשם משרד האנרגיה. מחירים חדשים יותר והערות יישמרו.',
    'Известные станции с координатами из реестра Минэнерго. Более новые цены и заметки сохранятся.',
    'Known stations with locations from the Ministry of Energy register. Newer prices and notes are kept.',
  ],
  sources: ['מקורות', 'Источники', 'Sources'],
  sourcesText: [
    'מיקומים, כתובות וטלפונים: משרד האנרגיה, data.gov.il. חלק מהתחנות: © תורמי OpenStreetMap, רישיון ODbL.',
    'Координаты, адреса и телефоны: Минэнерго Израиля, data.gov.il. Часть станций: © участники OpenStreetMap, лицензия ODbL.',
    'Locations, addresses and phones: Israel Ministry of Energy, data.gov.il. Some stations: © OpenStreetMap contributors, ODbL.',
  ],
} as const;

export type Phrase = keyof typeof PHRASES;
const ORDER: Lang[] = ['he', 'ru', 'en'];

const BRANDS_HE: Record<string, string> = {
  'Dor Alon': 'דור אלון', Paz: 'פז', Delek: 'דלק', Sonol: 'סונול', Ten: 'טן', Mika: 'מיקה', Tapuz: 'תפוז',
  Yaad: 'יעד', Bel: 'בל', Pai: 'פאי', 'Gaz Yagal': 'גז יגל', 'Merkaz HaGaz': 'מרכז הגז', 'Simple Energy': 'סימפל אנרג׳י',
};

function initialLang(): Lang {
  const saved = localStorage.getItem(STORAGE_KEY) as Lang | null;
  if (saved && ORDER.includes(saved)) return saved;
  const system = navigator.language.slice(0, 2);
  return system === 'ru' || system === 'en' ? system : 'he';
}

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly lang = signal<Lang>(initialLang());
  private readonly index = computed(() => ORDER.indexOf(this.lang()));

  constructor() {
    effect(() => {
      const lang = this.lang();
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
      document.title = this.t('title');
      localStorage.setItem(STORAGE_KEY, lang);
    });
  }

  t(key: Phrase): string {
    return PHRASES[key][this.index()];
  }

  /** Error codes come from the server; an unknown one gets the general text. */
  error(code: unknown, fallback: Phrase): string {
    return this.t(typeof code === 'string' && code in PHRASES ? (code as Phrase) : fallback);
  }

  stationName(station: LPGStation): string {
    return (this.lang() === 'he' && station.name_he) || station.name;
  }

  cityName(station: LPGStation): string {
    const [first, second] =
      this.lang() === 'he' ? [station.city_he, station.city_en] : [station.city_en, station.city_he];
    return first || second || '';
  }

  brandName(brand: string): string {
    if (brand === 'Private') return this.t('Private');
    return (this.lang() === 'he' && BRANDS_HE[brand]) || brand;
  }

  statusText(status: string): string {
    return /out of order/i.test(status) ? this.t('outOfOrder') : status;
  }

  distance(km: number): string {
    return `${km < 10 ? km.toFixed(1) : Math.round(km)} ${this.t('km')}`;
  }

  dateTime(date: Date): string {
    return new Intl.DateTimeFormat(this.lang(), { dateStyle: 'short', timeStyle: 'short' }).format(date);
  }

  priceAge(station: LPGStation): string {
    const days = priceAgeDays(station, new Date());
    if (days === null) return '';
    const format = new Intl.RelativeTimeFormat(this.lang(), { numeric: 'auto' });
    if (days < 31) return format.format(-days, 'day');
    if (days < 365) return format.format(-Math.round(days / 30.4), 'month');
    const date = parseDate(station.last_updated);
    return date ? formatDate(date) : '';
  }
}

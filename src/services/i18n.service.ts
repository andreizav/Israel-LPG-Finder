import { computed, effect, Injectable, signal } from '@angular/core';

import { platform } from '../platform/platform';
import { ageDays } from '../shared/station-utils.ts';
import { LPGStation, PriceKind } from '../types.ts';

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
  pricesTitle: ['מחירים לפי מקור', 'Цены из разных источников', 'Prices by source'],
  kindPump: ['דווח בתחנה', 'На станции', 'At the pump'],
  kindList: ['מחירון הרשת', 'Прайс сети', 'Chain price list'],
  kindMax: ['מחיר מרבי של הרשת', 'Максимум сети', 'Chain maximum'],
  kindEstimate: ['הערכה', 'Оценка', 'Estimate'],
  source_station: ['משתמשי האפליקציה', 'Введено в приложении', 'Entered in this app'],
  source_community: ['קהילת נהגי הגפ״מ', 'Сообщество водителей', 'Drivers’ community'],
  source_paz: ['אתר פז', 'Сайт Paz', 'Paz website'],
  source_delek: ['אתר דלק', 'Сайт Delek', 'Delek website'],
  'source_dor-alon': ['אתר דור אלון', 'Сайт Dor Alon', 'Dor Alon website'],
  agree: ['מקור נוסף מאשר', 'Подтверждает другой источник', 'Confirmed by another source'],
  differ: ['המקורות חלוקים, כדאי לבדוק', 'Источники расходятся, лучше уточнить', 'Sources disagree, better check'],
  refresh: ['עדכון מחירים', 'Обновить цены', 'Update prices'],
  refreshing: ['בודק מקורות…', 'Проверяю источники…', 'Checking sources…'],
  refreshHint: [
    'בודק את טבלת קהילת הנהגים ואת אתר דלק. נמשך כמה שניות.',
    'Проверяет таблицу сообщества водителей и сайт Delek. Это несколько секунд.',
    'Checks the drivers’ community table and the Delek website. Takes a few seconds.',
  ],
  chainTitle: ['מחיר רשת: פז ודור אלון', 'Цена сети: Paz и Dor Alon', 'Chain price: Paz and Dor Alon'],
  chainHint: [
    'האתרים האלה חוסמים בדיקה אוטומטית. פתחו את העמוד, העתיקו את מחיר הגפ״מ, והוא יעודכן בכל תחנות הרשת. מספיק פעם בחודש.',
    'Эти сайты не пускают автоматическую проверку. Открой страницу, перепиши цену газа, и она появится у всех станций сети. Достаточно раза в месяц.',
    'These sites block automatic checks. Open the page, copy the LPG price, and every station of the chain gets it. Once a month is enough.',
  ],
  openPage: ['פתיחת המחירון', 'Открыть прайс', 'Open the price list'],
  eilatPrice: ['באילת, אם מופיע', 'В Эйлате, если указана', 'In Eilat, if given'],
  validFrom: ['בתוקף מ־', 'Действует с', 'Valid from'],
  updatedStations: ['תחנות עודכנו', 'Обновлено станций', 'Stations updated'],
  checked: ['נבדק', 'Проверено', 'Checked'],
  neverChecked: ['המחירים עוד לא נבדקו.', 'Цены ещё не проверялись.', 'Prices have not been checked yet.'],
  refreshFailed: ['העדכון נכשל. נסו שוב.', 'Обновить цены не удалось. Попробуйте ещё раз.', 'Prices could not be updated. Try again.'],
  someFailed: ['חלק מהמקורות לא ענו', 'Ответили не все источники', 'Some sources did not answer'],
  unreachable: ['לא זמין', 'не отвечает', 'not available'],
  changed: ['האתר השתנה', 'сайт изменился', 'the website has changed'],
  newStations: ['תחנות חדשות', 'новых станций', 'new stations'],
  report: ['עדכון המחיר שלך', 'Сообщить цену', 'Report the price'],
  reportHint: ['המחיר שראית עכשיו בתחנה, ₪ לליטר', 'Цена, которую видишь сейчас на станции, ₪ за литр', 'The price you see at the station now, ₪ per litre'],
  hours: ['שעות פעילות', 'Часы работы', 'Opening hours'],
  weekdays: ['א׳–ה׳', 'Вс–Чт', 'Sun–Thu'],
  friday: ['שישי', 'Пятница', 'Friday'],
  saturday: ['שבת', 'Суббота', 'Saturday'],
  gasYes: ['יש גז לפי דיווח מ־', 'Газ был', 'Gas was available on'],
  gasNo: ['אין גז לפי דיווח מ־', 'Газа не было', 'No gas on'],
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
    'רשימת תחנות אפשר להוריד לשימוש אישי מאתר myLPG.eu (GPX). אין בקובץ מחירים.',
    'Список станций можно скачать для себя на myLPG.eu (GPX). Цен в этом файле нет.',
    'A station list for personal use can be downloaded from myLPG.eu (GPX). It has no prices.',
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
    'מיקומים, כתובות וטלפונים: משרד האנרגיה, data.gov.il. חלק מהתחנות: © תורמי OpenStreetMap, רישיון ODbL. מחירים, שעות ומצב הגז: אתרי הרשתות וקהילת',
    'Координаты, адреса и телефоны: Минэнерго Израиля, data.gov.il. Часть станций: © участники OpenStreetMap, лицензия ODbL. Цены, часы и наличие газа: сайты сетей и сообщество',
    'Locations, addresses and phones: Israel Ministry of Energy, data.gov.il. Some stations: © OpenStreetMap contributors, ODbL. Prices, hours and gas status: chain websites and the community',
  ],
  privacy: ['מדיניות פרטיות', 'Политика конфиденциальности', 'Privacy policy'],
  disclaimer: [
    'האפליקציה אינה קשורה לממשלה או לרשתות התחנות. המידע ניתן כמות שהוא, כדאי לבדוק בתחנה.',
    'Приложение не связано с государством и сетями заправок. Данные могут быть неточными, проверяйте на станции.',
    'This app is not affiliated with the government or the station chains. Data may be wrong, check at the station.',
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
    return (platform.phrases[key] ?? PHRASES[key])[this.index()];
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

  age(value: string): string {
    const days = ageDays(value, new Date());
    if (days === null) return '';
    const format = new Intl.RelativeTimeFormat(this.lang(), { numeric: 'auto' });
    if (days < 31) return format.format(-days, 'day');
    return days < 365 ? format.format(-Math.round(days / 30.4), 'month') : value;
  }

  priceKind(kind: PriceKind): string {
    return this.t(({ pump: 'kindPump', list: 'kindList', max: 'kindMax', estimate: 'kindEstimate' } as const)[kind]);
  }

  sourceName(source: string): string {
    const key = `source_${source}`;
    return key in PHRASES ? this.t(key as Phrase) : source;
  }
}

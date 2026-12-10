// Bilingual (RU + EN) pluralization, numeric, and date formatters for «Скилл-Гриль» (Skill Grill).
// Pure ES module, zero DOM dependencies — works identically in browser and Node.

import { DEFAULT_LOCALE } from './index.js';

export const NBSP = '\u00A0';
export const MINUS = '\u2212';

const UNIT_FORMS = {
  hour: { ru: ['час', 'часа', 'часов'], en: ['hour', 'hours'] },
  ticket: { ru: ['тикет', 'тикета', 'тикетов'], en: ['ticket', 'tickets'] },
  mistake: { ru: ['ошибка', 'ошибки', 'ошибок'], en: ['mistake', 'mistakes'] },
  block: { ru: ['блок', 'блока', 'блоков'], en: ['block', 'blocks'] },
  chip: { ru: ['защита', 'защиты', 'защит'], en: ['guardrail', 'guardrails'] },
  stage: { ru: ['этап', 'этапа', 'этапов'], en: ['stage', 'stages'] },
  branch: { ru: ['развилка', 'развилки', 'развилок'], en: ['branch', 'branches'] },
  day: { ru: ['день', 'дня', 'дней'], en: ['day', 'days'] },
  move: { ru: ['ход', 'хода', 'ходов'], en: ['move', 'moves'] },
  session: { ru: ['сессия', 'сессии', 'сессий'], en: ['session', 'sessions'] },
  win: { ru: ['победа', 'победы', 'побед'], en: ['win', 'wins'] },
};

function isRuLocale(locale) {
  return typeof locale === 'string' && locale.toLowerCase().startsWith('ru');
}

/**
 * Standard Russian plural selector (one / few / many).
 * Examples:
 *   pluralRu(1, 'час', 'часа', 'часов') -> 'час'
 *   pluralRu(2, 'час', 'часа', 'часов') -> 'часа'
 *   pluralRu(5, 'час', 'часа', 'часов') -> 'часов'
 *   pluralRu(11, 'час', 'часа', 'часов') -> 'часов'
 *   pluralRu(21, 'час', 'часа', 'часов') -> 'час'
 */
export function pluralRu(n, one, few, many) {
  const num = Number(n);
  if (!Number.isFinite(num)) return many;
  const abs = Math.abs(num);
  if (!Number.isInteger(abs)) return few;
  const mod100 = abs % 100;
  const mod10 = abs % 10;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/**
 * Standard English plural selector (one / many).
 * Examples:
 *   pluralEn(1, 'hour', 'hours') -> 'hour'
 *   pluralEn(0, 'hour', 'hours') -> 'hours'
 *   pluralEn(2, 'hour', 'hours') -> 'hours'
 */
export function pluralEn(n, one, many) {
  const num = Number(n);
  if (!Number.isFinite(num)) return many;
  return Math.abs(num) === 1 ? one : many;
}

/**
 * Format signed integer with typographic minus (−) when negative.
 */
export function formatSigned(n, { showPlus = true, unit = '' } = {}) {
  const num = Number(n) || 0;
  if (num < 0) return `${MINUS}${Math.abs(num)}${unit}`;
  if (num > 0 && showPlus) return `+${num}${unit}`;
  return `${num}${unit}`;
}

/**
 * Format a number with its Russian pluralized noun separated by a non-breaking space.
 */
export function formatCount(n, one, few, many, { nbsp = true } = {}) {
  const num = Number(n) || 0;
  const sep = nbsp ? NBSP : ' ';
  const str = num < 0 ? `${MINUS}${Math.abs(num)}` : String(num);
  return `${str}${sep}${pluralRu(num, one, few, many)}`;
}

/**
 * Format a number with its English pluralized noun separated by a non-breaking space.
 */
export function formatCountEn(n, one, many, { nbsp = true } = {}) {
  const num = Number(n) || 0;
  const sep = nbsp ? NBSP : ' ';
  const str = num < 0 ? `${MINUS}${Math.abs(num)}` : String(num);
  return `${str}${sep}${pluralEn(num, one, many)}`;
}

/**
 * Format a canonical game unit in the requested locale ('ru' | 'en').
 */
export function formatUnit(locale, unit, n, opts = {}) {
  const entry = UNIT_FORMS[unit];
  if (!entry) {
    const num = Number(n) || 0;
    const sep = opts.nbsp === false ? ' ' : NBSP;
    const str = num < 0 ? `${MINUS}${Math.abs(num)}` : String(num);
    return `${str}${sep}${unit}`;
  }
  if (isRuLocale(locale)) {
    return formatCount(n, entry.ru[0], entry.ru[1], entry.ru[2], opts);
  }
  return formatCountEn(n, entry.en[0], entry.en[1], opts);
}

/**
 * Format a number for the target locale with typographic minus (−) on negatives.
 */
export function formatNumber(locale, n, options = {}) {
  const num = Number(n);
  if (!Number.isFinite(num)) return String(n ?? '');
  const tag = isRuLocale(locale) ? 'ru-RU' : 'en-US';
  const formatted = new Intl.NumberFormat(tag, options).format(Math.abs(num));
  return num < 0 ? `${MINUS}${formatted}` : formatted;
}

/**
 * Format a Date or YYYY-MM-DD ISO date string for the target locale.
 */
export function formatDate(locale, value, options) {
  let date;
  let useUtc = false;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    const [y, m, d] = value.trim().split('-').map(Number);
    date = new Date(Date.UTC(y, m - 1, d));
    useUtc = true;
  } else {
    date = new Date(value);
  }
  if (Number.isNaN(date.getTime())) return String(value ?? '');
  const tag = isRuLocale(locale) ? 'ru-RU' : 'en-US';
  const fmtOpts = {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(useUtc ? { timeZone: 'UTC' } : {}),
    ...(options || {}),
  };
  return new Intl.DateTimeFormat(tag, fmtOpts).format(date);
}

export const formatHours = (n, opts = {}) => formatUnit(opts.locale || DEFAULT_LOCALE, 'hour', n, opts);
export const formatTickets = (n, opts = {}) => formatUnit(opts.locale || DEFAULT_LOCALE, 'ticket', n, opts);
export const formatMistakes = (n, opts = {}) => formatUnit(opts.locale || DEFAULT_LOCALE, 'mistake', n, opts);
export const formatBlocks = (n, opts = {}) => formatUnit(opts.locale || DEFAULT_LOCALE, 'block', n, opts);
export const formatChips = (n, opts = {}) => formatUnit(opts.locale || DEFAULT_LOCALE, 'chip', n, opts);
export const formatStages = (n, opts = {}) => formatUnit(opts.locale || DEFAULT_LOCALE, 'stage', n, opts);
export const formatBranches = (n, opts = {}) => formatUnit(opts.locale || DEFAULT_LOCALE, 'branch', n, opts);
export const formatDays = (n, opts = {}) => formatUnit(opts.locale || DEFAULT_LOCALE, 'day', n, opts);
export const formatMoves = (n, opts = {}) => formatUnit(opts.locale || DEFAULT_LOCALE, 'move', n, opts);
export const formatSessions = (n, opts = {}) => formatUnit(opts.locale || DEFAULT_LOCALE, 'session', n, opts);

export function formatTokens(k, { signed = false } = {}) {
  const num = Math.round(Number(k) || 0);
  if (signed) return formatSigned(num, { showPlus: true, unit: 'k' });
  return num < 0 ? `${MINUS}${Math.abs(num)}k` : `${num}k`;
}

export default {
  NBSP,
  MINUS,
  pluralRu,
  pluralEn,
  formatSigned,
  formatCount,
  formatCountEn,
  formatUnit,
  formatNumber,
  formatDate,
  formatHours,
  formatTickets,
  formatMistakes,
  formatBlocks,
  formatChips,
  formatStages,
  formatBranches,
  formatDays,
  formatMoves,
  formatSessions,
  formatTokens,
};

// Russian pluralization and numeric formatters for «Скилл-Гриль» (Skill Grill).
// Pure ES module, zero DOM dependencies — works identically in browser and Node.

export const NBSP = '\u00A0';
export const MINUS = '\u2212';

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

export const formatHours = (n, opts) => formatCount(n, 'час', 'часа', 'часов', opts);
export const formatTickets = (n, opts) => formatCount(n, 'тикет', 'тикета', 'тикетов', opts);
export const formatMistakes = (n, opts) => formatCount(n, 'ошибка', 'ошибки', 'ошибок', opts);
export const formatBlocks = (n, opts) => formatCount(n, 'блок', 'блока', 'блоков', opts);
export const formatChips = (n, opts) => formatCount(n, 'чип', 'чипа', 'чипов', opts);
export const formatStages = (n, opts) => formatCount(n, 'этап', 'этапа', 'этапов', opts);
export const formatBranches = (n, opts) => formatCount(n, 'развилка', 'развилки', 'развилок', opts);
export const formatDays = (n, opts) => formatCount(n, 'день', 'дня', 'дней', opts);
export const formatMoves = (n, opts) => formatCount(n, 'ход', 'хода', 'ходов', opts);
export const formatSessions = (n, opts) => formatCount(n, 'сессия', 'сессии', 'сессий', opts);

export function formatTokens(k, { signed = false } = {}) {
  const num = Math.round(Number(k) || 0);
  if (signed) return formatSigned(num, { showPlus: true, unit: 'k' });
  return num < 0 ? `${MINUS}${Math.abs(num)}k` : `${num}k`;
}

export default {
  NBSP,
  MINUS,
  pluralRu,
  formatSigned,
  formatCount,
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

// Turns rows into CSV text that Excel and Google Sheets open correctly.
import { SHOP_UTC_OFFSET_HOURS } from '../dashboard/dashboard.constant.js';

// A spreadsheet RUNS a cell that starts with one of these as a formula. Customers choose their own names and
// addresses, so such a cell could be an attack on whoever opens the file. A leading ' makes it plain text.
const STARTS_FORMULA = /^[=+\-@\t\r]/;
// Digits a spreadsheet would damage: it drops the 0 of "01712345678" and shows long tracking numbers
// as 1.2E+14. ="..." keeps them as text.
const KEEP_AS_TEXT = /^(0\d+|\d{12,})$/;

const cell = (value) => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value); // stays a number, so it can be added up
  let text = String(value);
  if (KEEP_AS_TEXT.test(text)) text = `="${text}"`;
  else if (STARTS_FORMULA.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

// columns: [['Heading', (row) => value], ...]
export const toCsv = (columns, rows) => {
  const lines = [columns.map(([title]) => title), ...rows.map((row) => columns.map(([, value]) => value(row)))];
  // The invisible first character (BOM) tells Excel the file is UTF-8, so Bangla text survives.
  return `﻿${lines.map((line) => line.map(cell).join(',')).join('\r\n')}\r\n`;
};

// "2026-11-30 15:05" in Dhaka time. Spreadsheets understand and sort this form.
export const shopDateTime = (date) =>
  new Date(date.getTime() + SHOP_UTC_OFFSET_HOURS * 60 * 60 * 1000).toISOString().slice(0, 16).replace('T', ' ');

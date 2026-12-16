// Turns a confirmed draft into a plain-text report. Field names follow published campus
// lost-item forms (item, description, where last seen, when). No contact or ID fields on purpose.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');

export function formatPreparedAt(date) {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatReport(draft, { preparedAt }) {
  const rows = [
    ['Item', draft.item],
    ['Identifying detail', draft.detail],
    ['Last seen', draft.location],
    ['Approximate time', draft.time],
  ];
  const width = Math.max(...rows.map(([label]) => label.length)) + 2;
  return [
    'LOST ITEM REPORT',
    `Prepared by the student on ${formatPreparedAt(preparedAt)} (device time)`,
    '',
    ...rows.map(([label, value]) => `${`${label}:`.padEnd(width)}${value}`),
    '',
    'Notes',
    "- Written from the student's own words. Places and times may be approximate.",
    '- Relative times such as "yesterday" are relative to the date above.',
    '- This report has not been sent to anyone. Add contact details only in your',
    "  campus's official lost-and-found channel.",
    '',
  ].join('\n');
}

export function reportFilename(preparedAt) {
  const d = preparedAt;
  return `lost-item-report-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.txt`;
}

// Sample OMIE "marginalpdbc" files, and a fake `fetch` serving them.

const pad = (n) => String(n).padStart(2, '0');

/** A file of `count` periods of a day: PT price = 100 + n, ES = 50 + n. */
export function marginalFile(date, count = 24) {
  const [y, m, d] = date.split('-');
  const lines = ['MARGINALPDBC;'];
  for (let n = 1; n <= count; n += 1) {
    lines.push(`${y};${m};${d};${n};${(100 + n).toFixed(2)};${(50 + n).toFixed(2)};`);
  }
  lines.push('*');
  return lines.join('\r\n');
}

/** A fetch answering the given files by date, 404 for the others. */
export function fakeFetch(files) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    const date = /marginalpdbc_(\d{4})(\d{2})(\d{2})\.1/.exec(url).slice(1).join('-');
    if (!(date in files)) return { ok: false, status: 404, text: async () => '' };
    return { ok: true, status: 200, text: async () => files[date] };
  };
  fetchImpl.calls = calls;
  return fetchImpl;
}

export { pad };

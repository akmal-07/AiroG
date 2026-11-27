export function sanitizeCityQuery(input: string, maxLength = 60): string {
  const city = input.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ,.'-]/gu, '').trim()
    .slice(0, maxLength).trim().replace(/[\uD800-\uDBFF]$/, '');
  return /[\p{L}\p{N}]/u.test(city) ? city : '';
}

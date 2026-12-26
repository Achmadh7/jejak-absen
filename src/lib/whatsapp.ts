/**
 * Normalizes Indonesian phone numbers to international MSISDN without '+':
 * e.g. "0812-3456-7890" -> "6281234567890", "+62 812 345" -> "62812345".
 * Returns empty string if clearly invalid.
 */
export function normalizeIndonesianPhone(rawPhone: string | null | undefined): string {
  if (!rawPhone) return "";
  let digits = rawPhone.replace(/[^\d]/g, "");
  if (!digits) return "";

  if (digits.startsWith("0")) {
    digits = "62" + digits.slice(1);
  } else if (digits.startsWith("8")) {
    digits = "62" + digits;
  }

  if (digits.length < 10 || digits.length > 15) {
    return "";
  }
  return digits;
}

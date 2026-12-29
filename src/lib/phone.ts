export const UGANDA_PHONE_HINT =
  "Enter a Ugandan phone number like 0700 123 456 or +256 700 123 456.";

/**
 * Accepts Ugandan mobile numbers written as 07XXXXXXXX or +2567XXXXXXXX
 * (spaces, hyphens and brackets are ignored) and returns a canonical
 * +2567XXXXXXXX value. Returns null when the input is not a valid format.
 */
export function normalizeUgandaPhone(input: string): string | null {
  const cleaned = input.trim().replace(/[\s\-()]/g, "");
  if (/^07\d{8}$/.test(cleaned)) {
    return `+256${cleaned.slice(1)}`;
  }
  if (/^\+2567\d{8}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

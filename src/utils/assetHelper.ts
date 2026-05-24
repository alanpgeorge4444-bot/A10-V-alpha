/**
 * Normalizes a character name into a safe, filesystem-friendly slug.
 * Example: "Aadu thoma" -> "aadu_thoma"
 */
export const normalizeAssetName = (name: string): string => {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '_') // Replace spaces with underscores
    .replace(/[^a-z0-9_]/g, ''); // Strip non-alphanumeric except underscores
};

// Slug helpers. Slugs are stable, unique and URL friendly.
export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export async function createUniqueSlug(Model, source, excludeId = null) {
  const base = slugify(source) || `item-${Date.now()}`;
  let candidate = base;
  let counter = 2;

  // The loop is bounded so a broken database cannot hang a request forever.
  for (let attempts = 0; attempts < 100; attempts += 1) {
    const query = { slug: candidate };
    if (excludeId) query._id = { $ne: excludeId };
    const exists = await Model.exists(query);
    if (!exists) return candidate;
    candidate = `${base}-${counter}`;
    counter += 1;
  }

  return `${base}-${Date.now()}`;
}

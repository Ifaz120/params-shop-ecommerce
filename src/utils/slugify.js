// "Men's Running Shoes" -> "mens-running-shoes" (used for product & category URLs)
const slugify = (text) =>
  text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export default slugify;

// Escapes regex special characters so user input like "c++ (book)" can be used
// safely inside a MongoDB $regex without breaking the query.
const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default escapeRegex;

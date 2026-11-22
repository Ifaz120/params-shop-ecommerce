// Turns a nested object into MongoDB "dot paths", for partial updates of nested fields.
//   { shipping: { insideDhakaFee: 80 } }  ->  { 'shipping.insideDhakaFee': 80 }
// Why: `$set: { shipping: { insideDhakaFee: 80 } }` would REPLACE the whole shipping object
// and wipe outsideDhakaFee. With dot paths, only the fields that were sent change.
// Arrays, null and Dates are treated as plain values (set as a whole).
const isPlainObject = (value) => value !== null && typeof value === 'object' && value.constructor === Object;

const toDotPaths = (object, prefix = '') =>
  Object.entries(object).reduce((paths, [key, value]) => {
    if (value === undefined) return paths; // field not sent -> leave it alone
    const path = prefix ? `${prefix}.${key}` : key;
    if (isPlainObject(value)) return { ...paths, ...toDotPaths(value, path) };
    return { ...paths, [path]: value };
  }, {});

export default toDotPaths;

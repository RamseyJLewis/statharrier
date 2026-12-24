// Made-up experiments for people trying the tool for the first time.
export const EXAMPLES = [
  { id: 'clear', label: 'A clear difference', name: 'Example: checkout button', aSize: 5000, aOrders: 500, bSize: 5000, bOrders: 600 },
  { id: 'inconclusive', label: 'Not enough evidence', name: 'Example: shipping banner', aSize: 2000, aOrders: 200, bSize: 2000, bOrders: 215 },
  { id: 'uneven', label: 'Uneven assignment', name: 'Example: search layout', aSize: 5000, aOrders: 500, bSize: 4400, bOrders: 530 },
  { id: 'sparse', label: 'Too few conversions', name: 'Example: enterprise demo form', aSize: 400, aOrders: 2, bSize: 400, bOrders: 9 },
];
export const EXAMPLE_SETTINGS = { alpha: .05, alternative: 'two-sided', variantShare: .5 };

// Made-up rows never share an export with real ones. An export of examples alone is allowed, and is labelled.
export function exportRows(results) {
  const real = results.filter(r => r.source !== 'example');
  return real.length ? { rows: real, leftOut: results.length - real.length } : { rows: results, leftOut: 0 };
}

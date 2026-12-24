export const firstNameOf = (name = '') =>
  name.replace(/^Dr\.?\s*/i, '').trim().split(/\s+/)[0] || 'there'

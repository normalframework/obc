/**
 * MultiOr block that outputs true if any element in the input vector u is true (false when nin = 0).
 *
 * @param {Object} params - The parameters object.
 * @param {number} params.nin - Number of input connections.
 *
 * @returns {Function} ({ u }) => { y }
 */

function multiOr({ nin = 0 } = {}) {
  return ({ u = [] } = {}) => {
    u = u ?? [];
    const n = nin || u.length;
    let y = false;
    for (let i = 0; i < n; i++) y = y || !!u[i];
    return { y };
  };
}

module.exports = multiOr;
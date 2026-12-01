/**
 * MultiAnd block that outputs true if all input signals are true (false when nin = 0).
 *
 * @param {Object} params - The parameters object.
 * @param {number} params.nin - Number of input connections.
 *
 * @returns {Function} ({ u }) => { y }
 */

function multiAnd({ nin = 0 } = {}) {
  return ({ u = [] } = {}) => {
    u = u ?? [];
    const n = nin || u.length;
    if (n === 0) return { y: false };
    let y = true;
    for (let i = 0; i < n; i++) y = y && !!u[i];
    return { y };
  };
}

module.exports = multiAnd;
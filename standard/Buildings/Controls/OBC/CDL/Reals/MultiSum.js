
/**
 * MultiSum block that computes the sum of the inputs: y = k[1]*u[1] + k[2]*u[2] + ... + k[n]*u[n]
 *
 * @param {Object} params - The parameters object.
 * @param {number} params.nin - Number of input connections.
 * @param {number[]|number} params.k - Input gains; CDL default fill(1, nin). A scalar applies to every input.
 *
 * @returns {Function} ({ u }) => { y }
 */

function multiSum({ nin = 0, k } = {}) {
  return ({ u = [] } = {}) => {
    u = u ?? [];
    const n = nin || u.length;
    let y = 0;
    for (let i = 0; i < n; i++) {
      const gain = Array.isArray(k) ? (k[i] ?? 1) : (k ?? 1);
      y += gain * (u[i] ?? 0);
    }
    return { y };
  };
}

module.exports = multiSum;
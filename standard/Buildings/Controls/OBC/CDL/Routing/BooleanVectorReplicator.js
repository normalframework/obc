/**
 * Replicate a boolean input vector into a 2D output matrix with `nout` identical rows.
 */
function booleanVectorReplicator({ nin = 1, nout = 1 } = {}) {
  return ({ u = Array(nin).fill(false) } = {}) => {
    if (!Array.isArray(u) || u.length !== nin) {
      throw new Error(`BooleanVectorReplicator: input 'u' must be an array of length ${nin}.`);
    }
    const y = Array.from({ length: nout }, () => u.map(Boolean));
    return { y };
  };
}

module.exports = booleanVectorReplicator;
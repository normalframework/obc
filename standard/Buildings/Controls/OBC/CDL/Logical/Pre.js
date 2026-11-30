/**
 * Pre block that breaks algebraic loops by an infinitesimal small time delay.
 * It returns the value of the input signal from the last event iteration 
 * and stops iteration once both values are identical.
 * 
 * @param {Object} params - The parameters object.
 * @param {boolean} params.pre_u_start - Start value of pre(u) at initial time.
 * 
 * @returns {Object} - The output object.
 * @returns {boolean} output.y - Connector of Boolean output signal.
 *
 * `peek()` returns the output of the coming call without changing state. The translator uses it to close feedback
 * loops through this block.
 */

function pre({ pre_u_start = false } = {}) {
  let prev_u = pre_u_start;

  const fn = ({ u = false } = {}) => {
    const y = prev_u;
    prev_u = u;
    return { y };
  };
  fn.peek = () => ({ y: prev_u });
  return fn;
}

module.exports = pre;

/** Saturation pressure (Pa) for moist air, simplified liquid branch (273+ K). */
function saturationPressure(TSat) {
  const TC = TSat - 273.16;
  if (TC >= 0) {
    return 611.657 * Math.exp(17.2799 - 4102.99 / (TSat - 35.719));
  }
  const pi = Math.PI;
  const pSat = -5674.5359 + TC * (6394.6665 + TC * (-3337.46045967 + TC * (247.4965224 + TC * (0.02588405 + TC / 1.61116815e-5))));
  return Math.exp(pSat);
}

module.exports = saturationPressure;
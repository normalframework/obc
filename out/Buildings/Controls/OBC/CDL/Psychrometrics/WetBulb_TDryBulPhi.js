function wetBulb_TDryBulPhi({ uniCon = 1 } = {}) {
  return ({ phi = 0, TDryBul = 273.15 } = {}) => {
    const TDryBul_degC = TDryBul - 273.15;
    const rh_per = 100 * phi;
    const TWetBul =
      273.15 +
      TDryBul_degC * uniCon * Math.atan(0.151977 * Math.sqrt(rh_per + 8.313659)) +
      uniCon *
        (Math.atan(TDryBul_degC + rh_per) -
          Math.atan(rh_per - 1.676331) +
          0.00391838 * rh_per ** 1.5 * Math.atan(0.023101 * rh_per)) -
      4.686035;
    return { TWetBul };
  };
}

module.exports = wetBulb_TDryBulPhi;
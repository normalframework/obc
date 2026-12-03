const And = require("./And");
const Or = require("./Or");
const Not = require("./Not");
const Switch = require("./Switch");
const TrueDelay = require("./TrueDelay");
const Timer = require("./Timer");
const Edge = require("./Edge");
const Latch = require("./Latch");
const constant = require("./Sources/Constant");
const booleanToInteger = require("../Conversions/BooleanToInteger");
const Equal = require("../Integers/Equal");

function proof({ debounce = 0, feedbackDelay = 0 } = {}) {
  const conTru = constant({ k: true });
  const conFal = constant({ k: false });

  const valTru = TrueDelay({ delayTime: debounce });
  const not1 = Not({});
  const truDel1 = TrueDelay({ delayTime: debounce });
  const valInp = Or({});
  const valFal = Switch({});
  const not3 = Not({});
  const pasDeb = Timer({ t: feedbackDelay + debounce });
  const invInp = And({});

  const not2 = Not({});
  const delChe1 = TrueDelay({ delayTime: feedbackDelay + debounce });
  const delChe2 = TrueDelay({ delayTime: feedbackDelay + debounce });
  const pasDel = Or({});

  const cheDif = Or({});
  const botTru = And({});
  const notBotTru = Not({});
  const truFal = And({});
  const botFal = And({});
  const notBotFal = Not({});
  const falTru = And({});

  const booToInt = booleanToInteger({});
  const booToInt1 = booleanToInteger({});
  const equSta = Equal({});
  const equInp = Or({});

  const cheDif1 = Switch({});
  const cheDif2 = Switch({});
  const cheStaMea = Switch({});
  const cheStaMea1 = Switch({});
  const holTru = Latch({});
  const holTru1 = Latch({});

  const valEqu = And({});
  const samInpEdg = Edge({});

  return ({ u_s = false, u_m = false } = {}) => {
    u_s = !!u_s;
    u_m = !!u_m;

    const cTru = conTru({});
    const cFal = conFal({});

    const vTru = valTru({ u: u_m });
    const n1 = not1({ u: u_m });
    const td1 = truDel1({ u: n1.y });
    const vInp = valInp({ u1: vTru.y, u2: td1.y });
    const vFal = valFal({ u1: u_m, u2: td1.y, u3: cTru.y });
    const n3 = not3({ u: vInp.y });
    const pDeb = pasDeb({ u: n3.y });

    const n2 = not2({ u: u_s });
    const dc1 = delChe1({ u: n2.y });
    const dc2 = delChe2({ u: u_s });
    const pDel = pasDel({ u1: dc2.y, u2: dc1.y });
    const cDif = cheDif({ u1: pDel.y, u2: vInp.y });

    const bTru = botTru({ u1: vTru.y, u2: u_s });
    const nBT = notBotTru({ u: bTru.y });
    const tFal = truFal({ u1: nBT.y, u2: u_s });

    const bInt = booToInt({ u: vFal.y });
    const bInt1 = booleanToInteger({})({ u: u_s });
    const eSta = equSta({ u1: bInt.y, u2: bInt1.y });
    const bFal = botFal({ u1: n2.y, u2: eSta.y });
    const nBF = notBotFal({ u: bFal.y });
    const fTru = falTru({ u1: nBF.y, u2: n2.y });

    const eInp = equInp({ u1: bTru.y, u2: bFal.y });
    const vEqu = valEqu({ u1: eInp.y, u2: vInp.y });
    const sEdge = samInpEdg({ u: vEqu.y });

    const iInp = invInp({ u1: n3.y, u2: pDeb.passed });

    const cd1 = cheDif1({ u1: tFal.y, u2: cDif.y, u3: cFal.y });
    const cd2 = cheDif2({ u1: fTru.y, u2: cDif.y, u3: cFal.y });
    const csm = cheStaMea({ u1: cTru.y, u2: iInp.y, u3: cd1.y });
    const csm1 = cheStaMea1({ u1: cTru.y, u2: iInp.y, u3: cd2.y });

    const hTru = holTru({ u: csm.y, clr: sEdge.y });
    const hTru1 = holTru1({ u: csm1.y, clr: sEdge.y });

    return { yLocFal: hTru.y, yLocTru: hTru1.y };
  };
}

module.exports = proof;
const TimeManager = require("../../../../../../TimeManager");

const FIRST_YEAR = 2010;
const TIME_STAMPS_NEW_YEAR = [
  1262304000, 1293840000, 1325376000, 1356998400, 1388534400, 1420070400, 1451606400,
  1483228800, 1514764800, 1546300800, 1577836800, 1609459200, 1640995200, 1672531200,
  1704067200, 1735689600, 1767225600, 1798761600, 1830297600, 1861920000, 1893456000,
  1924992000, 1956528000, 1988150400, 2019686400, 2051222400, 2082758400, 2114380800,
  2145916800, 2177452800, 2208988800, 2240611200, 2272147200, 2303683200, 2335219200,
  2366841600, 2398377600, 2429913600, 2461449600, 2493072000, 2524608000, 2556144000,
];
const IS_LEAP_YEAR = [
  false, false, true, false, false, false, true, false, false, false, true, false,
  false, false, true, false, false, false, true, false, false, false, true, false,
  false, false, true, false, false, false, true, false, false, false, true, false,
  false, false, true, false, false,
];
const DAY_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** CDL.Types.ZeroTime uses CDL enum ordinals (Custom=2, NY2010=3, …). */
const NY_ENUM_BASE = 3;

function timOffFor(zerTim, yearRef) {
  if (zerTim === 0 || zerTim === 1) return 0;
  if (zerTim === 2) {
    const idx = yearRef - FIRST_YEAR + 1;
    let off = TIME_STAMPS_NEW_YEAR[idx - 1] ?? 0;
    off += (1 - 1 + DAY_IN_MONTH.slice(0, 0).reduce((a, b) => a + b, 0)) * 86400;
    return off;
  }
  const idx = zerTim - NY_ENUM_BASE;
  if (idx >= 0 && idx < TIME_STAMPS_NEW_YEAR.length) {
    return TIME_STAMPS_NEW_YEAR[idx];
  }
  return 0;
}

function calendarTime({ zerTim = 0, yearRef = 2016, offset = 0 } = {}) {
  const timOff = timOffFor(zerTim, yearRef);
  const eps = 1;

  let hourSampleStart = Math.floor(TimeManager.time / 3600) * 3600 - offset;
  let daySampleStart = Math.floor(TimeManager.time / 86400) * 86400 - offset;
  let firstHourSampling = true;
  let firstDaySampling = true;

  let unixLocal;
  let hour;
  let day;
  let month = 1;
  let year = FIRST_YEAR;
  let weekDay = 1;
  let yearIndex = 0;
  let epochLastMonth;
  let daysSinceEpoch;

  function initFromTime(tUnix) {
    unixLocal = tUnix;
    hour = Math.floor((tUnix % 86400) / 3600);
    daysSinceEpoch = Math.floor(tUnix / 86400);
    weekDay = ((4 + daysSinceEpoch - 1) % 7) + 1;

    yearIndex = 0;
    year = FIRST_YEAR;
    for (let i = 1; i < TIME_STAMPS_NEW_YEAR.length; i++) {
      if (tUnix < TIME_STAMPS_NEW_YEAR[i] && tUnix >= TIME_STAMPS_NEW_YEAR[i - 1]) {
        yearIndex = i - 1;
        year = FIRST_YEAR + i - 2;
        break;
      }
    }

    epochLastMonth = TIME_STAMPS_NEW_YEAR[yearIndex];
    month = 13;
    for (let i = 1; i <= 12; i++) {
      const dim =
        i === 2 && IS_LEAP_YEAR[yearIndex]
          ? 1 + DAY_IN_MONTH[i - 1]
          : DAY_IN_MONTH[i - 1];
      if ((tUnix - epochLastMonth) / 86400 < dim) {
        month = Math.min(i, month);
      } else {
        epochLastMonth += dim * 86400;
      }
    }
    if (month === 13) month = 12;
    day = 1 + Math.floor((tUnix - epochLastMonth) / 86400);
  }

  initFromTime(TimeManager.time + offset + timOff);

  return ({ time = TimeManager.time } = {}) => {
    unixLocal = time + offset + timOff;
    const minute = ((unixLocal % 3600) / 60);

    if (time >= hourSampleStart + 3600 - 1e-9) {
      while (time >= hourSampleStart + 3600 - 1e-9) {
        hourSampleStart += 3600;
        if (firstHourSampling) {
          hour = Math.floor((unixLocal % 86400) / 3600);
          firstHourSampling = false;
        } else {
          hour = hour === 23 ? 0 : hour + 1;
        }
      }
    }

    if (time >= daySampleStart + 86400 - 1e-9) {
      while (time >= daySampleStart + 86400 - 1e-9) {
        daySampleStart += 86400;
        if (firstDaySampling) {
          daysSinceEpoch = Math.floor(unixLocal / 86400);
          weekDay = ((4 + daysSinceEpoch - 1) % 7) + 1;
          firstDaySampling = false;
        } else {
          daysSinceEpoch += 1;
          weekDay = weekDay === 7 ? 1 : weekDay + 1;
        }

        if (unixLocal - TIME_STAMPS_NEW_YEAR[yearIndex + 1] > -eps) {
          yearIndex += 1;
          year += 1;
          epochLastMonth = TIME_STAMPS_NEW_YEAR[yearIndex];
          month = 1;
        } else if (month < 12) {
          const dim =
            month === 2 && IS_LEAP_YEAR[yearIndex]
              ? 1 + DAY_IN_MONTH[month - 1]
              : DAY_IN_MONTH[month - 1];
          if (unixLocal - epochLastMonth >= dim * 86400 - eps) {
            epochLastMonth += dim * 86400;
            month += 1;
          }
        }

        day = 1 + Math.floor((unixLocal - epochLastMonth) / 86400);
      }
    } else if (firstDaySampling) {
      day = 1 + Math.floor((unixLocal - epochLastMonth) / 86400);
    }

    return { year, month, day, hour, minute, weekDay };
  };
}

module.exports = calendarTime;
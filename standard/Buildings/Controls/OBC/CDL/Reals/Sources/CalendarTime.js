const TimeManager = require("../../../../../../TimeManager");

const FIRST_YEAR = 2010;
const LAST_YEAR = 2031;
const UNIX_TIME_STAMP = 0;
const UNIX_TIME_STAMP_GMT = 1;
const CUSTOM = 2;
const NY2010 = 3;

/**
 * Return the Unix timestamp that Modelica Buildings uses for time = 0.
 * The CDL ZeroTime enumeration is ordinal: UnixTimeStamp, UnixTimeStampGMT,
 * Custom, NY2010, ..., NY2050. CalendarTime has no timZon parameter, so the
 * GMT choice has the same zero offset here; callers can use `offset` to shift.
 */
function referenceTimestamp(zerTim, yearRef) {
  if (zerTim === UNIX_TIME_STAMP || zerTim === UNIX_TIME_STAMP_GMT) return 0;

  let year;
  if (zerTim === CUSTOM) {
    if (!Number.isInteger(yearRef) || yearRef < FIRST_YEAR || yearRef > LAST_YEAR) {
      throw new RangeError(`yearRef must be an integer from ${FIRST_YEAR} through ${LAST_YEAR}`);
    }
    year = yearRef;
  } else if (Number.isInteger(zerTim) && zerTim >= NY2010 && zerTim <= NY2010 + 40) {
    year = FIRST_YEAR + zerTim - NY2010;
  } else {
    throw new RangeError(`Unsupported ZeroTime enum ordinal: ${zerTim}`);
  }

  return Date.UTC(year, 0, 1) / 1000;
}

function calendarTime({ zerTim = UNIX_TIME_STAMP, yearRef = 2016, offset = 0 } = {}) {
  const timOff = referenceTimestamp(zerTim, yearRef);

  return ({ time = TimeManager.time } = {}) => {
    if (!Number.isFinite(time) || !Number.isFinite(offset)) {
      throw new TypeError("CalendarTime time and offset must be finite numbers");
    }

    const date = new Date((time + offset + timOff) * 1000);
    if (!Number.isFinite(date.getTime())) throw new RangeError("CalendarTime timestamp is out of range");

    const dayOfWeek = date.getUTCDay();
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: date.getUTCHours(),
      minute: date.getUTCMinutes() + date.getUTCSeconds() / 60 + date.getUTCMilliseconds() / 60000,
      weekDay: dayOfWeek === 0 ? 7 : dayOfWeek,
    };
  };
}

module.exports = calendarTime;

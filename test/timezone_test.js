suite('timezone', function() {
  let timezone;

  function timezoneTest(tzid, name, testCb) {
    if (typeof(name) === 'function') {
      testCb = name;
      name = 'parse';
    }

    suite(tzid, function() {
      if (tzid == "UTC") {
        setup(function() {
          timezone = ICAL.Timezone.utcTimezone;
        });
      } else if (tzid == "floating") {
        setup(function() {
          timezone = ICAL.Timezone.localTimezone;
        });
      } else {
        setup(async function() {
          let icsData = await testSupport.loadSample('timezones/' + tzid + '.ics');

          let parsed = ICAL.parse(icsData);
          let vcalendar = new ICAL.Component(parsed);
          let comp = vcalendar.getFirstSubcomponent('vtimezone');

          timezone = new ICAL.Timezone(comp);
        });
      }

      test(name, testCb);
    });
  }

  function utcHours(time) {
    let seconds = timezone.utcOffset(
      new ICAL.Time(time)
    );

    // in hours
    return (seconds / 3600);
  }

  function sanityCheckSuite(options) {
    let runner = options.only ? suite.only : suite;
    let title = 'time: ' + JSON.stringify(options.time);

    runner(title, function() {
      for (let tzid in options.offsets) {
        timezoneTest(tzid, tzid + " offset " + options.offsets[tzid], function(testTzid) {
          assert.equal(
            utcHours(options.time),
            options.offsets[testTzid]
          );
        }.bind(this, tzid));
      }
    });
  }
  sanityCheckSuite.only = function(options) {
    options.only = true;
    sanityCheckSuite(options);
  };


  // just before US DST
  sanityCheckSuite({
    time: { year: 2012, month: 3, day: 11, hour: 1, minute: 59 },
    offsets: {
      'America/Los_Angeles': -8,
      'America/New_York': -5,
      'America/Denver': -7,
      'America/Atikokan': -5, // single tz
      'UTC': 0,
      'floating': 0
    }
  });

  // just after US DST
  sanityCheckSuite({
    time: { year: 2012, month: 3, day: 11, hour: 2 },
    offsets: {
      'America/Los_Angeles': -7,
      'America/Denver': -6,
      'America/New_York': -4,
      'America/Atikokan': -5,
      'UTC': 0,
      'floating': 0
    }
  });

  sanityCheckSuite({
    time: { year: 2004, month: 10, day: 31, hour: 0, minute: 59, second: 59 },
    offsets: {
      'America/Denver': -6
    }
  });

  sanityCheckSuite({
    time: { year: 2004, month: 10, day: 31, hour: 1 },
    offsets: {
      'America/Denver': -7
    }
  });


  // Edge case timezone that defines an RDATE with VALUE=DATE
  sanityCheckSuite({
    // just before DST
    time: { year: 1980, month: 1, day: 1, hour: 0, minute: 59 },
    offsets: {
      'Makebelieve/RDATE_test': -4,
      'Makebelieve/RDATE_utc_test': -5
    }
  });

  sanityCheckSuite({
    // just after DST
    time: { year: 1980, month: 1, day: 1, hour: 1 },
    offsets: {
      'Makebelieve/RDATE_test': -5,
      'Makebelieve/RDATE_utc_test': -5
    }
  });

  // Edge case where RDATE is defined in UTC
  sanityCheckSuite({
    // just before DST
    time: { year: 1990, month: 1, day: 1, hour: 0, minute: 59 },
    offsets: {
      'Makebelieve/RDATE_test': -4,
      'Makebelieve/RDATE_utc_test': -4
    }
  });

  sanityCheckSuite({
    // just after DST
    time: { year: 1990, month: 1, day: 1, hour: 2 },
    offsets: {
      'Makebelieve/RDATE_test': -5,
      'Makebelieve/RDATE_utc_test': -5
    }
  });

  // Edge case timezone where an RRULE with UNTIL in UTC is specified
  sanityCheckSuite({
    // Just before DST
    time: { year: 1975, month: 1, day: 1, hour: 1, minute: 0, second: 0 },
    offsets: {
      'Makebelieve/RRULE_UNTIL_test': -5
    }
  });

  sanityCheckSuite({
    // Just after DST
    time: { year: 1975, month: 1, day: 1, hour: 3, minute: 0, second: 0 },
    offsets: {
      'Makebelieve/RRULE_UNTIL_test': -4
    }
  });

  sanityCheckSuite({
    // After the RRULE ends
    time: { year: 1985, month: 1, day: 1, hour: 3, minute: 0, second: 0 },
    offsets: {
      'Makebelieve/RRULE_UNTIL_test': -4
    }
  });

  timezoneTest('America/Los_Angeles', '#expandedUntilYear', function() {

    function calcYear(yr) {
        return Math.max(ICAL.Timezone._minimumExpansionYear, yr) +
               ICAL.Timezone.EXTRA_COVERAGE;
    }

    let time = new ICAL.Time({
      year: 2032,
      zone: timezone
    });
    let expectedCoverage = calcYear(time.year);

    time.utcOffset();
    assert.equal(timezone.expandedUntilYear, expectedCoverage);

    time = new ICAL.Time({
      year: 2034,
      zone: timezone
    });

    time.utcOffset();
    assert.equal(timezone.expandedUntilYear, expectedCoverage);

    time = new ICAL.Time({
      year: 1997,
      zone: timezone
    });
    time.utcOffset();
    assert.equal(timezone.expandedUntilYear, expectedCoverage);

    time = new ICAL.Time({
      year: expectedCoverage + 3,
      zone: timezone
    });
    expectedCoverage = calcYear(time.year);
    time.utcOffset();
    assert.equal(timezone.expandedUntilYear, expectedCoverage);
  });

  suite('#convertTime', function() {
    timezoneTest('America/Los_Angeles', 'convert date-time from utc', function() {
      let subject = ICAL.Time.fromString('2012-03-11T01:59:00Z');
      let subject2 = subject.convertToZone(timezone);
      assert.equal(subject2.zone.tzid, timezone.tzid);
      assert.equal(subject2.toString(), '2012-03-10T17:59:00');
    });

    timezoneTest('America/Los_Angeles', 'convert date from utc', function() {
      let subject = ICAL.Time.fromString('2012-03-11');
      let subject2 = subject.convertToZone(timezone);
      assert.equal(subject2.zone.tzid, timezone.tzid);
      assert.equal(subject2.toString(), '2012-03-11');
    });
    timezoneTest('America/Los_Angeles', 'convert local time to zone', function() {
      let subject = ICAL.Time.fromString('2012-03-11T01:59:00');
      subject.zone = ICAL.Timezone.localTimezone;
      assert.equal(subject.toString(), '2012-03-11T01:59:00');

      let subject2 = subject.convertToZone(timezone);
      assert.equal(subject2.toString(), '2012-03-11T01:59:00');

      let subject3 = subject2.convertToZone(ICAL.Timezone.localTimezone);
      assert.equal(subject3.toString(), '2012-03-11T01:59:00');
    });

    function fromUtc(str) {
      return ICAL.Time.fromString(str).convertToZone(timezone).toString();
    }

    // Converts every hour of the given year from UTC and compares to
    // the offsets expected from the given list of [utc time, new offset] changes.
    function checkYearFromUtc(year, initialOffset, changes) {
      let ms = Date.UTC(year, 0, 1);
      let end = Date.UTC(year + 1, 0, 1);
      let offset = initialOffset;
      let changeIdx = 0;

      function toTime(date) {
        return new ICAL.Time({
          year: date.getUTCFullYear(),
          month: date.getUTCMonth() + 1,
          day: date.getUTCDate(),
          hour: date.getUTCHours(),
          minute: date.getUTCMinutes(),
          second: 0
        }, ICAL.Timezone.utcTimezone);
      }

      for (; ms < end; ms += 3600 * 1000) {
        while (changeIdx < changes.length && ms >= Date.parse(changes[changeIdx][0])) {
          offset = changes[changeIdx][1];
          changeIdx++;
        }

        let utc = toTime(new Date(ms));
        let expected = toTime(new Date(ms + offset * 3600 * 1000));
        assert.equal(
          utc.convertToZone(timezone).toString(),
          expected.toString().replace('Z', ''),
          utc.toString()
        );
      }
    }

    // UTC times within a few hours of a change used to be read as local time
    // when looking up the offset, see #847.
    timezoneTest('Europe/Berlin', 'convert date-time from utc across changes', function() {
      // DST starts at 2026-03-29T01:00:00Z
      assert.equal(fromUtc('2026-03-29T00:59:59Z'), '2026-03-29T01:59:59');
      assert.equal(fromUtc('2026-03-29T01:00:00Z'), '2026-03-29T03:00:00');
      assert.equal(fromUtc('2026-03-29T01:45:00Z'), '2026-03-29T03:45:00');
      assert.equal(fromUtc('2026-03-29T02:00:00Z'), '2026-03-29T04:00:00');

      // DST ends at 2026-10-25T01:00:00Z
      assert.equal(fromUtc('2026-10-25T00:00:00Z'), '2026-10-25T02:00:00');
      assert.equal(fromUtc('2026-10-25T00:59:59Z'), '2026-10-25T02:59:59');
      assert.equal(fromUtc('2026-10-25T01:00:00Z'), '2026-10-25T02:00:00');
      assert.equal(fromUtc('2026-10-25T01:45:00Z'), '2026-10-25T02:45:00');
      assert.equal(fromUtc('2026-10-25T02:00:00Z'), '2026-10-25T03:00:00');
    });

    timezoneTest('America/New_York', 'convert date-time from utc across changes', function() {
      // DST starts at 2026-03-08T07:00:00Z
      assert.equal(fromUtc('2026-03-08T02:00:00Z'), '2026-03-07T21:00:00');
      assert.equal(fromUtc('2026-03-08T06:59:59Z'), '2026-03-08T01:59:59');
      assert.equal(fromUtc('2026-03-08T07:00:00Z'), '2026-03-08T03:00:00');
      assert.equal(fromUtc('2026-03-08T07:15:00Z'), '2026-03-08T03:15:00');

      // DST ends at 2026-11-01T06:00:00Z
      assert.equal(fromUtc('2026-11-01T01:00:00Z'), '2026-10-31T21:00:00');
      assert.equal(fromUtc('2026-11-01T05:00:00Z'), '2026-11-01T01:00:00');
      assert.equal(fromUtc('2026-11-01T05:59:59Z'), '2026-11-01T01:59:59');
      assert.equal(fromUtc('2026-11-01T06:00:00Z'), '2026-11-01T01:00:00');
      assert.equal(fromUtc('2026-11-01T07:00:00Z'), '2026-11-01T02:00:00');
    });

    timezoneTest('Australia/Sydney', 'convert date-time from utc across changes', function() {
      // DST ends at 2026-04-04T16:00:00Z
      assert.equal(fromUtc('2026-04-04T15:59:59Z'), '2026-04-05T02:59:59');
      assert.equal(fromUtc('2026-04-04T16:00:00Z'), '2026-04-05T02:00:00');
      assert.equal(fromUtc('2026-04-04T20:00:00Z'), '2026-04-05T06:00:00');

      // DST starts at 2026-10-03T16:00:00Z
      assert.equal(fromUtc('2026-10-03T15:59:59Z'), '2026-10-04T01:59:59');
      assert.equal(fromUtc('2026-10-03T16:00:00Z'), '2026-10-04T03:00:00');
      assert.equal(fromUtc('2026-10-03T20:00:00Z'), '2026-10-04T07:00:00');
    });

    timezoneTest('Europe/Berlin', 'convert date-time from utc for a whole year', function() {
      checkYearFromUtc(2026, 1, [
        ['2026-03-29T01:00:00Z', 2],
        ['2026-10-25T01:00:00Z', 1]
      ]);
    });

    timezoneTest('America/New_York', 'convert date-time from utc for a whole year', function() {
      checkYearFromUtc(2026, -5, [
        ['2026-03-08T07:00:00Z', -4],
        ['2026-11-01T06:00:00Z', -5]
      ]);
    });

    timezoneTest('Australia/Sydney', 'convert date-time from utc for a whole year', function() {
      checkYearFromUtc(2026, 11, [
        ['2026-04-04T16:00:00Z', 10],
        ['2026-10-03T16:00:00Z', 11]
      ]);
    });

    timezoneTest('Europe/Berlin', 'convert date-time between zones across changes', async function() {
      let icsData = await testSupport.loadSample('timezones/America/New_York.ics');
      let newYork = new ICAL.Timezone(
        new ICAL.Component(ICAL.parse(icsData)).getFirstSubcomponent('vtimezone')
      );

      // 2026-03-29T01:00:00Z, the start of DST in Berlin
      let subject = ICAL.Time.fromString('2026-03-28T21:00:00');
      subject.zone = newYork;
      assert.equal(subject.convertToZone(timezone).toString(), '2026-03-29T03:00:00');

      // 2026-10-25T01:00:00Z, the end of DST in Berlin
      subject = ICAL.Time.fromString('2026-10-24T21:00:00');
      subject.zone = newYork;
      assert.equal(subject.convertToZone(timezone).toString(), '2026-10-25T02:00:00');
    });
  });

  suite('#fromData', function() {
    timezoneTest('America/Los_Angeles', 'string component', function() {
      let subject = new ICAL.Timezone({
        component: timezone.component.toString(),
        tzid: 'Makebelieve/Different'
      });

      assert.equal(subject.expandedUntilYear, 0);
      assert.equal(subject.tzid, 'Makebelieve/Different');
      assert.equal(subject.component.getFirstPropertyValue('tzid'), 'America/Los_Angeles');
    });

    timezoneTest('America/Los_Angeles', 'component in data', function() {
      let subject = new ICAL.Timezone({
        component: timezone.component,
      });

      assert.equal(subject.tzid, 'America/Los_Angeles');
      assert.deepEqual(subject.component, timezone.component);
    });

    timezoneTest('America/Los_Angeles', 'with strange component', function() {
      let subject = new ICAL.Timezone({
        component: 123
      });

      assert.isNull(subject.component);
    });
  });

  suite('#_expandComponent', function() {
    function timezoneWithRdates(daylightRdate, standardRdate) {
      let component = new ICAL.Component(ICAL.parse(`BEGIN:VTIMEZONE
TZID:Makebelieve/MultiRdate
BEGIN:DAYLIGHT
DTSTART:19800406T030000
${daylightRdate}
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
END:DAYLIGHT
BEGIN:STANDARD
DTSTART:19800928T030000
${standardRdate}
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
END:STANDARD
END:VTIMEZONE`));

      return new ICAL.Timezone(component);
    }

    function assertSummerUtcTime(zone) {
      let time = ICAL.Time.fromDateTimeString('2026-07-01T12:00:00');
      time.zone = zone;
      assert.equal(
        time.convertToZone(ICAL.Timezone.utcTimezone).toString(),
        '2026-07-01T10:00:00Z'
      );
    }

    test('uses every value in multi-valued RDATE properties', function() {
      let zone = timezoneWithRdates(
        'RDATE:20250330T030000,20260329T030000,20270328T030000',
        'RDATE:20251026T030000,20261025T030000,20271031T030000'
      );

      assertSummerUtcTime(zone);
    });

    test('uses the start of every PERIOD-valued RDATE', function() {
      let zone = timezoneWithRdates(
        'RDATE;VALUE=PERIOD:20250330T030000/PT1H,20260329T030000/PT1H,20270328T030000/PT1H',
        'RDATE;VALUE=PERIOD:20251026T030000/PT1H,20261025T030000/PT1H,20271031T030000/PT1H'
      );

      assertSummerUtcTime(zone);
    });
  });

  suite('#utcOffset', function() {
    test('empty vtimezone', function() {
      let subject = new ICAL.Timezone({
        component: new ICAL.Component('vtimezone')
      });

      assert.equal(subject.utcOffset(ICAL.Time.fromString('2012-01-01')), 0);
    });

    test('empty STANDARD/DAYLIGHT', function() {
      let subject = new ICAL.Timezone({
        component: new ICAL.Component(['vtimezone', [], [
          ['standard', [], []],
          ['daylight', [], []]
        ]])
      });

      assert.equal(subject.utcOffset(ICAL.Time.fromString('2012-01-01')), 0);
    });
  });

  suite('#toString', function() {
    timezoneTest('America/Los_Angeles', 'toString', function() {
      assert.equal(timezone.toString(), "America/Los_Angeles");
      assert.equal(timezone.tzid, "America/Los_Angeles");
      assert.equal(timezone.tznames, "");

      timezone.tznames = "test";
      assert.equal(timezone.toString(), "test");
      assert.equal(timezone.tzid, "America/Los_Angeles");
      assert.equal(timezone.tznames, "test");
    });
  });

  suite('expanding identical embedded zones', function() {
    function calendar(offset = '+0200') {
      return ICAL.Component.fromString([
        'BEGIN:VCALENDAR',
        'BEGIN:VTIMEZONE',
        'TZID:Test/Shared',
        'BEGIN:STANDARD',
        'DTSTART:20001029T030000',
        'TZOFFSETFROM:' + offset,
        'TZOFFSETTO:+0100',
        'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
        'END:STANDARD',
        'BEGIN:DAYLIGHT',
        'DTSTART:20000326T020000',
        'TZOFFSETFROM:+0100',
        'TZOFFSETTO:' + offset,
        'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
        'END:DAYLIGHT',
        'END:VTIMEZONE',
        'END:VCALENDAR'
      ].join('\r\n'));
    }

    const summer = ICAL.Time.fromDateTimeString('2026-07-01T12:00:00');
    const winter = ICAL.Time.fromDateTimeString('2026-12-01T12:00:00');
    const future = ICAL.Time.fromDateTimeString('2130-07-01T12:00:00');

    test('reuse leaves each calendar and its mutable transitions independent', function() {
      const first = calendar();
      const second = calendar();
      const a = first.getTimeZoneByID('Test/Shared');
      const b = second.getTimeZoneByID('Test/Shared');
      const original = first.toString();
      assert.notStrictEqual(a, b);
      assert.equal(a.utcOffset(summer), 7200);
      assert.equal(b.utcOffset(winter), 3600);
      // A cache hit resolves offsets without hydrating any observances.
      assert.equal(b.component._hydratedComponentCount, 0);
      const table = a.changes;
      table.forEach(change => { change.utcOffset = 0; });
      table.length = 0;
      assert.equal(b.utcOffset(summer), 7200);
      assert.equal(b.utcOffset(future), 7200);
      assert.equal(a.utcOffset(summer), 7200);
      assert.equal(first.toString(), original);
      assert.equal(second.toString(), original);
    });

    test('interleaved definitions and expansion years can each be reused', function() {
      const first = calendar().getTimeZoneByID('Test/Shared');
      const other = calendar('+0300').getTimeZoneByID('Test/Shared');
      assert.equal(first.utcOffset(summer), 7200);
      assert.equal(other.utcOffset(summer), 10800);
      assert.equal(other.utcOffset(future), 10800);
      const again = calendar().getTimeZoneByID('Test/Shared');
      assert.equal(again.utcOffset(summer), 7200);
      assert.equal(again.component._hydratedComponentCount, 0);
    });

    test('wrapped zones preserve enumerable and assignable changes', function() {
      const zone = new Proxy(calendar().getTimeZoneByID('Test/Shared'), {});
      const peer = calendar().getTimeZoneByID('Test/Shared');
      zone.utcOffset(summer);
      peer.utcOffset(summer);
      assert.include(Object.keys(zone), 'changes');
      const replacement = [];
      zone.changes = replacement;
      assert.strictEqual(zone.changes, replacement);
      assert.equal(peer.utcOffset(summer), 7200);
      assert.equal(zone.utcOffset(summer), 7200);
    });

    test('uses the ordinary expansion when weak references are unavailable', function() {
      const weakRef = globalThis.WeakRef;
      try {
        globalThis.WeakRef = undefined;
        const zone = calendar().getTimeZoneByID('Test/Shared');
        assert.equal(zone.utcOffset(summer), 7200);
        assert.isAbove(zone.component._hydratedComponentCount, 0);
      } finally {
        globalThis.WeakRef = weakRef;
      }
    });

    test('expansion preserves UTC UNTIL on both cache hits and misses', function() {
      const data = calendar().toString().replaceAll('FREQ=YEARLY;', 'FREQ=YEARLY;UNTIL=20501231T230000Z;');
      for (let i = 0; i < 2; i++) {
        const zone = ICAL.Component.fromString(data).getTimeZoneByID('Test/Shared');
        assert.equal(zone.utcOffset(summer), 7200);
        const observance = zone.component.getFirstSubcomponent('standard');
        assert.equal(observance.getFirstPropertyValue('rrule').until.toICALString(), '20501231T230000Z');
      }
    });

    test('uses the current expansion limit', function() {
      const limit = ICAL.Timezone.MAX_CHANGES;
      try {
        const full = calendar().getTimeZoneByID('Test/Shared');
        full.utcOffset(summer);
        ICAL.Timezone.MAX_CHANGES = 2;
        const limited = calendar().getTimeZoneByID('Test/Shared');
        limited.utcOffset(summer);
        assert.isBelow(limited.changes.length, full.changes.length);
      } finally {
        ICAL.Timezone.MAX_CHANGES = limit;
      }
    });

    test('same TZID with different rules or edited observances', function() {
      const original = calendar().getTimeZoneByID('Test/Shared');
      assert.equal(original.utcOffset(summer), 7200);
      const other = calendar('+0300').getTimeZoneByID('Test/Shared');
      assert.equal(other.utcOffset(summer), 10800);

      // Editing a hydrated value does not update the raw jCal definition.
      const edited = calendar('+0300').getTimeZoneByID('Test/Shared');
      const dst = edited.component.getFirstSubcomponent('daylight');
      dst.getFirstPropertyValue('tzoffsetto').hours = 4;
      assert.equal(edited.utcOffset(summer), 14400);
      assert.equal(other.utcOffset(summer), 10800);
      assert.equal(original.utcOffset(future), 7200);
    });
  });

  suite('#_expandComponent limits', function() {
    function makeTimezone(rrule) {
      return new ICAL.Timezone(ICAL.Component.fromString([
        'BEGIN:VTIMEZONE',
        'TZID:Test',
        'BEGIN:STANDARD',
        'DTSTART:19700101T000000',
        'TZOFFSETFROM:+0100',
        'TZOFFSETTO:+0200',
        'RRULE:' + rrule,
        'END:STANDARD',
        'END:VTIMEZONE'
      ].join('\r\n')));
    }

    let time = ICAL.Time.fromDateTimeString('2025-06-01T12:00:00');

    [
      'FREQ=SECONDLY',
      'FREQ=MINUTELY',
      'FREQ=HOURLY;BYMINUTE=30',
      'FREQ=SECONDLY;BYMONTH=2;BYMONTHDAY=30'
    ].forEach(function(rrule) {
      test('sub-daily rule ' + rrule, function() {
        let zone = makeTimezone(rrule);
        assert.equal(zone.utcOffset(time), 2 * 3600);
        assert.lengthOf(zone.changes, 1);

        assert.include(zone.changes[0], {
          year: 1969, month: 12, day: 31, hour: 23, minute: 0, second: 0
        });
      });
    });

    test('exploding BY* parts', function() {
      let range = (n) => Array.from({ length: n }, (_, i) => i).join(',');
      let zone = makeTimezone(
        'FREQ=DAILY;BYHOUR=' + range(24) +
        ';BYMINUTE=' + range(60) +
        ';BYSECOND=' + range(60)
      );
      assert.equal(zone.utcOffset(time), 2 * 3600);
      assert.lengthOf(zone.changes, ICAL.Timezone.MAX_CHANGES);
    });

    test('extending coverage does not duplicate changes', function() {
      let rrule = 'FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU';
      let later = ICAL.Time.fromDateTimeString('2100-06-01T12:00:00');

      let zone = makeTimezone(rrule);
      zone.utcOffset(time);
      zone.utcOffset(later);

      let expected = makeTimezone(rrule);
      expected.utcOffset(later);

      assert.equal(zone.changes.length, expected.changes.length);
    });
  });

  test('#_compare_change_fn', function() {
    let subject = ICAL.Timezone._compare_change_fn;

    let a = new ICAL.Time({
      year: 2015,
      month: 6,
      day: 15,
      hour: 12,
      minute: 30,
      second: 30
    });

    function vary(prop) {
      let b = a.clone();
      assert.equal(subject(a, b), 0);
      b[prop] += 1;
      assert.equal(subject(a, b), -1);
      b[prop] -= 2;
      assert.equal(subject(a, b), 1);
    }

    ['year', 'month', 'day', 'hour', 'minute', 'second'].forEach(vary);
  });
});

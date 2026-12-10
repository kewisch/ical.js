suite('recur_iterator', function() {
  suite('#fromData', function() {
    test("required rule", function() {
      assert.throws(function() {
        new ICAL.RecurIterator({}); // eslint-disable-line no-new
      }, /iterator requires a \(ICAL.Recur\) rule/);
    });
    test("required time", function() {
      assert.throws(function() {
        new ICAL.RecurIterator({ // eslint-disable-line no-new
          rule: new ICAL.Recur()
        });
      }, /iterator requires a \(ICAL.Time\) dtstart/);
    });
  });

  suite('#toJSON', function() {
    let recur, iterator;

    setup(function() {
      let start = ICAL.Time.fromString('2012-02-01T09:00:00');
      recur = ICAL.Recur.fromString('FREQ=MONTHLY;COUNT=12;INTERVAL=3');
      iterator = recur.iterator(start);
    });

    test('completed', function() {
      while (iterator.next()) {
        // Continue until completed
      }

      assert.isTrue(iterator.completed, 'is completed');

      let json = iterator.toJSON();
      let newIter = new ICAL.RecurIterator(json);

      assert.equal(newIter.next(), null, 'new iter next');
      assert.isTrue(newIter.completed, true, 'new iter completed');
    });

    test('INTERVAL: mid iteration (two iterations)', function() {
      iterator.next();
      iterator.next();

      let json = iterator.toJSON();
      let newIter = new ICAL.RecurIterator(json);
      let inc = 0;

      while (inc++ < 8) {
        assert.deepEqual(
          iterator.next().toJSDate(),
          newIter.next().toJSDate(),
          'failed #' + inc
        );
      }
    });

    test('from the begining of iteration', function() {
      let expected = {
        rule: iterator.rule.toJSON(),
        dtstart: iterator.dtstart.toJSON(),
        by_data: iterator.by_data,
        days: iterator.days,
        initialized: true,
        last: iterator.last.toJSON(),
        by_indices: iterator.by_indices,
        occurrence_number: iterator.occurrence_number
      };

      let json = iterator.toJSON();
      assert.deepEqual(json, expected);

      let newIter = new ICAL.RecurIterator(json);
      let inc = 0;

      while (inc++ < 10) {
        assert.deepEqual(
          newIter.next().toJSDate(),
          iterator.next().toJSDate(),
          'iterator equality #' + inc
        );
      }
    });

  });

  suite('#normalizeByMonthDayRules', function() {
    let recur, iterator;

    setup(function() {
      let start = ICAL.Time.fromString('2012-02-01T09:00:00');
      recur = ICAL.Recur.fromString('FREQ=MONTHLY;COUNT=2');
      iterator = recur.iterator(start);
    });

    test('positive rules', function() {
      let result = iterator.normalizeByMonthDayRules(
        2012, 2, [21, 15]
      );

      assert.deepEqual(result, [15, 21]);
    });

    test('when given zero', function() {
      let result = iterator.normalizeByMonthDayRules(
        2012, 2, [21, 0]
      );

      assert.deepEqual(result, [21]);
    });

    test('extra days', function() {
      let result = iterator.normalizeByMonthDayRules(
        2012, 2, [1, 31]
      );

      assert.deepEqual(result, [1]);
    });

    test('negative and positive days', function() {
      let result = iterator.normalizeByMonthDayRules(
        2012, 2, [1, -1]
      );

      assert.deepEqual(result, [1, 29]);
    });

    test('duplicates', function() {
      let result = iterator.normalizeByMonthDayRules(
        // -29 === 1st day
        2012, 2, [2, 2, 1, -29]
      );

      assert.deepEqual(result, [1, 2]);
    });
  });

  function testRRULE(ruleString, options) {
    let runner = options.only ? test.only : test;
    runner(ruleString, function() {
      if (!options.dtStart) {
        options.dtStart = options.dates[0];
      }

      let start = ICAL.Time.fromString(options.dtStart);
      let recur = ICAL.Recur.fromString(ruleString);

      let iterator = recur.iterator(start);

      if (options.noInstance) {
        assert.equal(iterator.next(), null);
        assert.ok(iterator.completed);
        return;
      }

      let inc = 0;
      let dates = [];
      let next, max;

      if ('max' in options) {
        max = options.max;
      } else if (recur.isFinite()) {
        max = options.dates.length + 1;
      } else {
        max = options.dates.length;
      }

      assert.equal(recur.isFinite(), options.byCount || options.until || false);
      assert.equal(recur.isByCount(), options.byCount || false);

      while (inc++ < max && (next = iterator.next())) {
        dates.push(next.toString());
      }
      assert.deepEqual(dates, options.dates || []);
    });
  }
  testRRULE.only = function(ruleString, options) {
    options.only = true;
    testRRULE(ruleString, options);
  };

  suite("#recurrence rules", function() {
    suite('SECONDLY/MINUTELY/HOURLY', function() {
      // Simple secondly
      testRRULE('FREQ=SECONDLY;INTERVAL=3;COUNT=3', {
        byCount: true,
        dates: [
          '2015-04-30T08:00:00',
          '2015-04-30T08:00:03',
          '2015-04-30T08:00:06'
        ]
      });

      // Simple minutely
      testRRULE('FREQ=MINUTELY;INTERVAL=3;COUNT=3', {
        byCount: true,
        dates: [
          '2015-04-30T08:00:00',
          '2015-04-30T08:03:00',
          '2015-04-30T08:06:00'
        ]
      });

      //simple hourly
      testRRULE('FREQ=HOURLY;INTERVAL=3;COUNT=3', {
        byCount: true,
        dates: [
          '2015-04-30T08:00:00',
          '2015-04-30T11:00:00',
          '2015-04-30T14:00:00'
        ]
      });

      // Invalid rule. February never has a 30th, so stop rather than looking
      // for one for ever.
      testRRULE('FREQ=HOURLY;BYMONTH=2;BYMONTHDAY=30', {
        dtStart: '2026-01-01T09:00:00',
        max: 5,
        dates: [
          '2026-01-01T09:00:00'
        ]
      });
    });

    suite('DAILY', function() {
      //daily for 10 occurrences'
      testRRULE('FREQ=DAILY;COUNT=10', {
        byCount: true,
        dates: [
          '2012-09-01T09:00:00',
          '2012-09-02T09:00:00',
          '2012-09-03T09:00:00',
          '2012-09-04T09:00:00',
          '2012-09-05T09:00:00',
          '2012-09-06T09:00:00',
          '2012-09-07T09:00:00',
          '2012-09-08T09:00:00',
          '2012-09-09T09:00:00',
          '2012-09-10T09:00:00'
        ]
      });

      //every other day - forever
      testRRULE('FREQ=DAILY;INTERVAL=2', {
        dates: [
          '2012-09-01T09:00:00',
          '2012-09-03T09:00:00',
          '2012-09-05T09:00:00',
          '2012-09-07T09:00:00',
          '2012-09-09T09:00:00',
          '2012-09-11T09:00:00',
          '2012-09-13T09:00:00',
          '2012-09-15T09:00:00',
          '2012-09-17T09:00:00',
          '2012-09-19T09:00:00'
        ]
      });

      // every 10 days, 5 occurrences
      testRRULE('FREQ=DAILY;INTERVAL=10;COUNT=5', {
        byCount: true,
        dates: [
          '2012-09-01T09:00:00',
          '2012-09-11T09:00:00',
          '2012-09-21T09:00:00',
          '2012-10-01T09:00:00',
          '2012-10-11T09:00:00'
        ]
      });

      //daily on weekdays',
      testRRULE('FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR', {
        dates: [
          '2012-01-02T09:00:00',
          '2012-01-03T09:00:00',
          '2012-01-04T09:00:00',
          '2012-01-05T09:00:00',
          '2012-01-06T09:00:00',
          '2012-01-09T09:00:00',
          '2012-01-10T09:00:00',
          '2012-01-11T09:00:00',
          '2012-01-12T09:00:00',
          '2012-01-13T09:00:00'
        ]
      });

      // Only matches every four years, and every 28 years with the BYDAY part.
      testRRULE('FREQ=DAILY;BYMONTH=2;BYMONTHDAY=29', {
        dtStart: '2026-01-01T09:00:00',
        max: 3,
        dates: [
          '2026-01-01T09:00:00',
          '2028-02-29T09:00:00',
          '2032-02-29T09:00:00'
        ]
      });
      testRRULE('FREQ=DAILY;BYMONTH=2;BYMONTHDAY=29;BYDAY=MO', {
        dtStart: '2026-01-01T09:00:00',
        max: 2,
        dates: [
          '2026-01-01T09:00:00',
          '2044-02-29T09:00:00'
        ]
      });

      // Invalid rule. February never has a 30th, so stop rather than looking
      // for one for ever.
      testRRULE('FREQ=DAILY;BYMONTH=2;BYMONTHDAY=30', {
        dtStart: '2026-01-01T09:00:00',
        max: 5,
        dates: [
          '2026-01-01T09:00:00'
        ]
      });
    });

    suite('WEEKLY', function() {
      // weekly until
      testRRULE('FREQ=WEEKLY;UNTIL=20120424T065959Z;BYDAY=TU', {
        until: true,
        dates: [
          '2012-04-10T09:00:00',
          '2012-04-17T09:00:00'
        ]
      });
      //weekly for 10 occurrences
      testRRULE('FREQ=WEEKLY;COUNT=10', {
        byCount: true,
        dates: [
          '2012-01-05T09:00:00',
          '2012-01-12T09:00:00',
          '2012-01-19T09:00:00',
          '2012-01-26T09:00:00',
          '2012-02-02T09:00:00',
          '2012-02-09T09:00:00',
          '2012-02-16T09:00:00',
          '2012-02-23T09:00:00',
          '2012-03-01T09:00:00',
          '2012-03-08T09:00:00'
        ]
      });

      //Weekly until December 24, 2012'
      testRRULE('FREQ=WEEKLY;UNTIL=20121224T000000Z', {
        until: true,
        dates: [
          '2012-11-15T00:00:00',
          '2012-11-22T00:00:00',
          '2012-11-29T00:00:00',
          '2012-12-06T00:00:00',
          '2012-12-13T00:00:00',
          '2012-12-20T00:00:00'
        ]
      });

      //every other week forever'
      testRRULE('FREQ=WEEKLY;INTERVAL=2;WKST=SU', {
        dates: [
          '2012-01-15T09:00:00',
          '2012-01-29T09:00:00',
          '2012-02-12T09:00:00'
        ]
      });

      //weekly on tuesday and thursday for five weeks
      testRRULE('FREQ=WEEKLY;COUNT=4;WKST=SU;BYDAY=TU,TH', {
        dtStart: '2012-01-01T09:00:00',
        byCount: true,
        dates: [
          '2012-01-03T09:00:00',
          '2012-01-05T09:00:00',
          '2012-01-10T09:00:00',
          '2012-01-12T09:00:00'
        ]
      });

      //every other week on mo,we,fi until dec 24th 1997
      testRRULE('FREQ=WEEKLY;INTERVAL=2;UNTIL=19971224T090000Z;WKST=SU;BYDAY=MO,WE,FR', {
        until: true,
        dates: [
          '1997-09-01T09:00:00', '1997-09-03T09:00:00', '1997-09-05T09:00:00',
          '1997-09-15T09:00:00', '1997-09-17T09:00:00', '1997-09-19T09:00:00',
          '1997-09-29T09:00:00', '1997-10-01T09:00:00', '1997-10-03T09:00:00',
          '1997-10-13T09:00:00', '1997-10-15T09:00:00', '1997-10-17T09:00:00',
          '1997-10-27T09:00:00', '1997-10-29T09:00:00', '1997-10-31T09:00:00',
          '1997-11-10T09:00:00', '1997-11-12T09:00:00', '1997-11-14T09:00:00',
          '1997-11-24T09:00:00', '1997-11-26T09:00:00', '1997-11-28T09:00:00',
          '1997-12-08T09:00:00', '1997-12-10T09:00:00', '1997-12-12T09:00:00',
          '1997-12-22T09:00:00', '1997-12-24T09:00:00'
        ]
      });

      /* TODO byweekno is not well supported
      testRRULE('FREQ=WEEKLY;BYWEEKNO=2,4,6', {
        dates: [
          '2015-01-11T08:00:00', // TODO the first occurrence is given twice
          '2015-01-12T08:00:00', '2015-01-26T08:00:00', '2015-02-09T08:00:00',
          '2016-01-11T08:00:00', '2016-01-25T08:00:00', '2016-02-08T08:00:00'
        ]
      });
      */

      //weekly WKST changes output'
      //MO
      testRRULE('FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=MO', {
        byCount: true,
        dates: [
          '1997-08-05T09:00:00',
          '1997-08-10T09:00:00',
          '1997-08-19T09:00:00',
          '1997-08-24T09:00:00'
        ]
      });

      //'weekly WKST changes output'
      //SU
      testRRULE('FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=SU', {
        byCount: true,
        dates: [
          '1997-08-05T09:00:00',
          '1997-08-17T09:00:00',
          '1997-08-19T09:00:00',
          '1997-08-31T09:00:00'
        ]
      });

      // weekly on tuesday
      testRRULE('FREQ=WEEKLY;BYDAY=TU', {
        dates: [
          '2012-09-11T09:00:00',
          '2012-09-18T09:00:00',
          '2012-09-25T09:00:00',
          '2012-10-02T09:00:00',
          '2012-10-09T09:00:00'
        ]
      });

      //buisness days for 31 occurances'
      testRRULE('FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', {
        dates: [
          '2012-01-02T09:00:00', '2012-01-03T09:00:00', '2012-01-04T09:00:00', '2012-01-05T09:00:00', '2012-01-06T09:00:00',
          '2012-01-09T09:00:00', '2012-01-10T09:00:00', '2012-01-11T09:00:00', '2012-01-12T09:00:00', '2012-01-13T09:00:00',
          '2012-01-16T09:00:00', '2012-01-17T09:00:00', '2012-01-18T09:00:00', '2012-01-19T09:00:00', '2012-01-20T09:00:00',
          '2012-01-23T09:00:00', '2012-01-24T09:00:00', '2012-01-25T09:00:00', '2012-01-26T09:00:00', '2012-01-27T09:00:00',
          '2012-01-30T09:00:00', '2012-01-31T09:00:00', '2012-02-01T09:00:00', '2012-02-02T09:00:00', '2012-02-03T09:00:00',
          '2012-02-06T09:00:00', '2012-02-07T09:00:00', '2012-02-08T09:00:00', '2012-02-09T09:00:00', '2012-02-10T09:00:00',
          '2012-02-13T09:00:00'
        ]
      });
    });

    suite('MONTHLY', function() {
      //monthly on first friday for 10 occurrences
      testRRULE('FREQ=MONTHLY;COUNT=10;BYDAY=1FR', {
        dtStart: '2012-01-07T00:00:00',
        byCount: true,
        dates: [
          '2012-02-03T00:00:00',
          '2012-03-02T00:00:00',
          '2012-04-06T00:00:00',
          '2012-05-04T00:00:00',
          '2012-06-01T00:00:00',
          '2012-07-06T00:00:00',
          '2012-08-03T00:00:00',
          '2012-09-07T00:00:00',
          '2012-10-05T00:00:00',
          '2012-11-02T00:00:00'
        ]
      });

      //every thursday 31th forever'
      testRRULE('FREQ=MONTHLY;BYDAY=TH;BYMONTHDAY=31', {
        dtStart: '2012-01-31T09:00:00',
        dates: [
          '2012-05-31T09:00:00',
          '2013-01-31T09:00:00',
          '2013-10-31T09:00:00'
        ]
      });

      // The first day of the month must not be skipped when searching
      // for a date matching both BYMONTHDAY and BYDAY.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=1;BYDAY=WE', {
        dtStart: '2006-10-04T14:15:00',
        dates: [
          '2006-11-01T14:15:00',
          '2007-08-01T14:15:00',
          '2008-10-01T14:15:00',
          '2009-04-01T14:15:00'
        ]
      });

      //every other month; first and last sunday for 4 occurrences
      testRRULE('FREQ=MONTHLY;INTERVAL=2;COUNT=4;BYDAY=1SU,-1SU', {
        dtStart: '2012-11-01T09:00:00',
        byCount: true,
        dates: [
          '2012-11-04T09:00:00',
          '2012-11-25T09:00:00',
          '2013-01-06T09:00:00',
          '2013-01-27T09:00:00'
        ]
      });

      //monthly third to last day of month forever
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=-3', {
        dtStart: '2012-01-01T09:00:00',
        dates: [
          '2012-01-29T09:00:00',
          '2012-02-27T09:00:00',
          '2012-03-29T09:00:00'
        ]
      });


      // monthly, the third instance of tu,we,th
      testRRULE('FREQ=MONTHLY;COUNT=3;BYDAY=TU,WE,TH;BYSETPOS=3', {
        byCount: true,
        dates: [
          '1997-09-04T09:00:00',
          '1997-10-07T09:00:00',
          '1997-11-06T09:00:00'
        ]
      });

      //monthly, each month last day that is monday
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=-1;BYDAY=MO', {
        dtStart: '2012-01-01T09:00:00',
        dates: [
          '2012-04-30T09:00:00',
          '2012-12-31T09:00:00'
        ]
      });

      //every friday 13th forever'
      testRRULE('FREQ=MONTHLY;BYDAY=FR;BYMONTHDAY=13', {
        dtStart: '2012-04-01T09:00:00',
        dates: [
          '2012-04-13T09:00:00',
          '2012-07-13T09:00:00',
          '2013-09-13T09:00:00'
        ]
      });

      //'Every 11th & 31st every month'
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=11,31', {
        dtStart: '2013-04-01T08:00:00',
        dates: [
          '2013-04-11T08:00:00',
          '2013-05-11T08:00:00',
          '2013-05-31T08:00:00',
          '2013-06-11T08:00:00',
          '2013-07-11T08:00:00',
          '2013-07-31T08:00:00'
        ]
      });

      //Every WE & SA the 6th, 20th & 31st every month
      testRRULE('FREQ=MONTHLY;BYDAY=WE,SA;BYMONTHDAY=6,20,31', {
        dtStart: '2013-07-01T08:00:00',
        dates: [
          '2013-07-06T08:00:00',
          '2013-07-20T08:00:00',
          '2013-07-31T08:00:00',
          '2013-08-31T08:00:00',
          '2013-11-06T08:00:00',
          '2013-11-20T08:00:00'
        ]
      });

      //monthly, on the 3rd, BYMONTHDAY not set
      testRRULE('FREQ=MONTHLY', {
        dates: [
          '2013-04-03T08:00:00',
          '2013-05-03T08:00:00',
          '2013-06-03T08:00:00',
          '2013-07-03T08:00:00',
          '2013-08-03T08:00:00',
          '2013-09-03T08:00:00'
        ]
      });

      // monthly, on the 31st, BYMONTHDAY not set
      testRRULE('FREQ=MONTHLY', {
        dates: [
          '2013-01-31T08:00:00',
          '2013-03-31T08:00:00',
          '2013-05-31T08:00:00',
          '2013-07-31T08:00:00',
          '2013-08-31T08:00:00',
          '2013-10-31T08:00:00'
        ]
      });

      //Repeat Monthly every Wednesday, Friday and the third Monday
      testRRULE('FREQ=MONTHLY;BYDAY=3MO,WE,FR', {
        dates: [
          '2015-01-02T08:00:00',
          '2015-01-07T08:00:00',
          '2015-01-09T08:00:00',
          '2015-01-14T08:00:00',
          '2015-01-16T08:00:00',
          '2015-01-19T08:00:00',
          '2015-01-21T08:00:00',
          '2015-01-23T08:00:00'
        ]
      });

      //Repeat Monthly, the fifth Saturday (BYDAY=5SA)
      testRRULE('FREQ=MONTHLY;BYDAY=5SA', {
        dtStart: '2015-02-04T08:00:00',
        dates: [
          '2015-05-30T08:00:00',
          '2015-08-29T08:00:00',
          '2015-10-31T08:00:00',
          '2016-01-30T08:00:00',
          '2016-04-30T08:00:00',
          '2016-07-30T08:00:00'
        ]
      });

      // Repeat Monthly, the fifth Wednesday every two months (BYDAY=5WE)
      testRRULE('FREQ=MONTHLY;INTERVAL=2;BYDAY=5WE', {
        dtStart: '2015-01-01T08:00:00',
        dates: [
          '2015-07-29T08:00:00',
          '2015-09-30T08:00:00',
          '2016-03-30T08:00:00',
          '2016-11-30T08:00:00',
          '2017-03-29T08:00:00',
          '2017-05-31T08:00:00'
        ]
      });

      //Repeat Monthly, the 2nd Monday, 5th Wednesday and the 5th to last Saturday every month
      testRRULE('FREQ=MONTHLY;BYDAY=2MO,-5WE,5SA', {
        dates: [
          '2015-04-01T08:00:00',
          '2015-04-13T08:00:00',
          '2015-05-11T08:00:00',
          '2015-05-30T08:00:00',
          '2015-06-08T08:00:00',
          '2015-07-01T08:00:00',
          '2015-07-13T08:00:00'
        ]
      });

      // from rfc -> the last work day of the month
      testRRULE('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1', {
        dates: [
          '2015-06-30T08:00:00',
          '2015-07-31T08:00:00',
          '2015-08-31T08:00:00',
          '2015-09-30T08:00:00',
          '2015-10-30T08:00:00',
          '2015-11-30T08:00:00'
        ]
      });

      //BYMONTHDAY
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=1', {
        dates: [
          '2015-01-01T08:00:00',
          '2015-02-01T08:00:00',
          '2015-03-01T08:00:00'
        ]
      });

      // Last day and 31st day of the month. The last day could be the 31st,
      // and this shouldn't throw an error.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=-1,31', {
        dtStart: '2022-01-01T08:00:00',
        dates: [
          '2022-01-31T08:00:00',
          '2022-02-28T08:00:00',
          '2022-03-31T08:00:00',
          '2022-04-30T08:00:00',
          '2022-05-31T08:00:00',
          '2022-06-30T08:00:00'
        ]
      });

      // 31st day of the month, specified more than once. The repeated values
      // should be collapsed to one.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=31,31,31,31', {
        dtStart: '2022-01-01T08:00:00',
        dates: [
          '2022-01-31T08:00:00',
          '2022-03-31T08:00:00',
          '2022-05-31T08:00:00',
          '2022-07-31T08:00:00',
          '2022-08-31T08:00:00',
          '2022-10-31T08:00:00',
          '2022-12-31T08:00:00',
        ]
      });

      // Weirdly ordered BYMONTHDAY. Occurrences should be in chronological order.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=28,-4,11', {
        dtStart: '2022-01-01T08:00:00',
        dates: [
          '2022-01-11T08:00:00',
          '2022-01-28T08:00:00',
          '2022-02-11T08:00:00',
          '2022-02-25T08:00:00',
          '2022-02-28T08:00:00',
          '2022-03-11T08:00:00',
          '2022-03-28T08:00:00',
          '2022-04-11T08:00:00',
          '2022-04-27T08:00:00',
          '2022-04-28T08:00:00',
        ]
      });

      testRRULE('FREQ=MONTHLY;BYMONTHDAY=-4,28,11', {
        dtStart: '2022-01-01T08:00:00',
        dates: [
          '2022-01-11T08:00:00',
          '2022-01-28T08:00:00',
          '2022-02-11T08:00:00',
          '2022-02-25T08:00:00',
          '2022-02-28T08:00:00',
          '2022-03-11T08:00:00',
          '2022-03-28T08:00:00',
          '2022-04-11T08:00:00',
          '2022-04-27T08:00:00',
          '2022-04-28T08:00:00',
        ]
      });

      // Multiple BYMONTHDAYs, checks that we start on the right one.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=6,12,18,24', {
        dtStart: '2024-04-03T01:00:00',
        dates: [
          '2024-04-06T01:00:00',
          '2024-04-12T01:00:00',
          '2024-04-18T01:00:00',
          '2024-04-24T01:00:00',
          '2024-05-06T01:00:00',
        ]
      });

      testRRULE('FREQ=MONTHLY;BYMONTHDAY=6,12,18,24', {
        dtStart: '2024-04-09T01:00:00',
        dates: [
          '2024-04-12T01:00:00',
          '2024-04-18T01:00:00',
          '2024-04-24T01:00:00',
          '2024-05-06T01:00:00',
          '2024-05-12T01:00:00',
        ]
      });

      testRRULE('FREQ=MONTHLY;BYMONTHDAY=6,12,18,24', {
        dtStart: '2024-04-15T01:00:00',
        dates: [
          '2024-04-18T01:00:00',
          '2024-04-24T01:00:00',
          '2024-05-06T01:00:00',
          '2024-05-12T01:00:00',
          '2024-05-18T01:00:00',
        ]
      });

      testRRULE('FREQ=MONTHLY;BYMONTHDAY=6,12,18,24', {
        dtStart: '2024-04-21T01:00:00',
        dates: [
          '2024-04-24T01:00:00',
          '2024-05-06T01:00:00',
          '2024-05-12T01:00:00',
          '2024-05-18T01:00:00',
          '2024-05-24T01:00:00',
        ]
      });

      testRRULE('FREQ=MONTHLY;BYMONTHDAY=6,12,18,24', {
        dtStart: '2024-04-27T01:00:00',
        dates: [
          '2024-05-06T01:00:00',
          '2024-05-12T01:00:00',
          '2024-05-18T01:00:00',
          '2024-05-24T01:00:00',
          '2024-06-06T01:00:00',
        ]
      });

      // Last day of the month, monthly.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=-1', {
        dtStart: '2015-01-01T08:00:00',
        dates: [
          '2015-01-31T08:00:00',
          '2015-02-28T08:00:00',
          '2015-03-31T08:00:00'
        ]
      });

      // Last day of the month, every 3 months.
      testRRULE('FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=-1', {
        dtStart: '2022-06-01T08:00:00',
        dates: [
          '2022-06-30T08:00:00',
          '2022-09-30T08:00:00',
          '2022-12-31T08:00:00',
          '2023-03-31T08:00:00',
          '2023-06-30T08:00:00',
          '2023-09-30T08:00:00',
        ]
      });

      // Second-to-last day of the month, every 3 months.
      testRRULE('FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=-2', {
        dtStart: '2022-06-01T08:00:00',
        dates: [
          '2022-06-29T08:00:00',
          '2022-09-29T08:00:00',
          '2022-12-30T08:00:00',
          '2023-03-30T08:00:00',
          '2023-06-29T08:00:00',
          '2023-09-29T08:00:00',
        ]
      });

      // 31st day of the month, every two months. Starting on a month that has 31 days.
      testRRULE('FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=31', {
        dtStart: '2022-07-01T08:00:00',
        dates: [
          '2022-07-31T08:00:00',
          '2023-01-31T08:00:00',
          '2023-03-31T08:00:00',
          '2023-05-31T08:00:00',
          '2023-07-31T08:00:00',
        ]
      });

      // 31st day of the month, every two months. Starting on a month that has 30 days.
      testRRULE('FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=31', {
        dtStart: '2022-06-01T08:00:00',
        dates: [
          '2022-08-31T08:00:00',
          '2022-10-31T08:00:00',
          '2022-12-31T08:00:00',
          '2023-08-31T08:00:00',
          '2023-10-31T08:00:00',
        ]
      });

      // 31st day of the month, every two months. Starting with three invalid months.
      testRRULE('FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=31', {
        dtStart: '2022-02-01T08:00:00',
        dates: [
          '2022-08-31T08:00:00',
          '2022-10-31T08:00:00',
          '2022-12-31T08:00:00',
          '2023-08-31T08:00:00',
          '2023-10-31T08:00:00',
        ]
      });

      // Invalid rule. There's never a 31st of Feburary, check that this fails.
      testRRULE('FREQ=MONTHLY;INTERVAL=12;BYMONTHDAY=31', {
        dtStart: '2022-02-01T08:00:00',
        noInstance: true,
      });

      // Select the last valid candidate at month end across all month lengths.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1', {
        dtStart: '2026-01-01',
        dates: [
          '2026-01-31',
          '2026-02-28',
          '2026-03-31',
          '2026-04-30',
          '2026-05-31',
          '2026-06-30',
          '2026-07-31',
          '2026-08-31',
          '2026-09-30',
          '2026-10-31',
          '2026-11-30',
          '2026-12-31',
        ]
      });

      // Apply multiple positions to the same sorted BYMONTHDAY set.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=1,15;BYSETPOS=1,2;COUNT=4', {
        dtStart: '2016-01-01',
        byCount: true,
        dates: [
          '2016-01-01',
          '2016-01-15',
          '2016-02-01',
          '2016-02-15',
        ]
      });

      // Pick the first occurrence from the same BYMONTHDAY list.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=1,15;BYSETPOS=1;COUNT=3', {
        dtStart: '2016-01-01',
        byCount: true,
        dates: [
          '2016-01-01',
          '2016-02-01',
          '2016-03-01',
        ]
      });

      // Pick the second occurrence from the same BYMONTHDAY list.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=1,15;BYSETPOS=2;COUNT=3', {
        dtStart: '2016-01-01',
        byCount: true,
        dates: [
          '2016-01-15',
          '2016-02-15',
          '2016-03-15',
        ]
      });

      // Pick the last occurrence from the same BYMONTHDAY list.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=1,15;BYSETPOS=-1;COUNT=3', {
        dtStart: '2016-01-01',
        byCount: true,
        dates: [
          '2016-01-15',
          '2016-02-15',
          '2016-03-15',
        ]
      });

      // Negative month days are normalized before applying BYSETPOS.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=-1;BYSETPOS=1;COUNT=3', {
        dtStart: '2016-01-01',
        byCount: true,
        dates: [
          '2016-01-31',
          '2016-02-29',
          '2016-03-31',
        ]
      });

      // Duplicate candidates from positive and negative month days are selected once.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=-1,31;BYSETPOS=-1;COUNT=4', {
        dtStart: '2016-01-01',
        byCount: true,
        dates: [
          '2016-01-31',
          '2016-02-29',
          '2016-03-31',
          '2016-04-30',
        ]
      });

      // BYSETPOS is applied to the full month set, even when the selected date
      // is before DTSTART.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=5,15,25;BYSETPOS=2;COUNT=4', {
        dtStart: '2016-01-16',
        byCount: true,
        dates: [
          '2016-02-15',
          '2016-03-15',
          '2016-04-15',
          '2016-05-15',
        ]
      });

      // Ignore invalid month days before selecting the last candidate.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=31,30;BYSETPOS=-1;COUNT=4', {
        dtStart: '2016-01-01',
        byCount: true,
        dates: [
          '2016-01-31',
          '2016-03-31',
          '2016-04-30',
          '2016-05-31',
        ]
      });

      // Select the 31st when it exists, stopping at UNTIL.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=31;BYSETPOS=1;UNTIL=20161231', {
        dtStart: '2016-01-01',
        until: true,
        dates: [
          '2016-01-31',
          '2016-03-31',
          '2016-05-31',
          '2016-07-31',
          '2016-08-31',
          '2016-10-31',
          '2016-12-31',
        ]
      });

      // A set position larger than the candidate list yields no occurrences.
      testRRULE('FREQ=MONTHLY;BYMONTHDAY=1,15;BYSETPOS=3', {
        dtStart: '2016-01-01',
        noInstance: true
      });

      // monthly + by month
      testRRULE('FREQ=MONTHLY;BYMONTH=1,3,6,9,12', {
        dates: [
          '2015-01-01T08:00:00',
          '2015-03-01T08:00:00',
          '2015-06-01T08:00:00',
          '2015-09-01T08:00:00',
          '2015-12-01T08:00:00'
        ]
      });

      testRRULE('FREQ=MONTHLY;BYDAY=MO,FR;BYMONTHDAY=1,3,5,7,9,11,13,15,17,19,21,23,25,27,29,31;COUNT=4', {
        dtStart: '2015-03-01T08:00:00Z',
        byCount: true,
        dates: [
          '2015-03-09T08:00:00Z',
          '2015-03-13T08:00:00Z',
          '2015-03-23T08:00:00Z',
          '2015-03-27T08:00:00Z',
        ]
      });
      testRRULE('FREQ=MONTHLY;BYDAY=MO,FR;BYMONTHDAY=1,3,5,7,9,11,13,15,17,19,21,23,25,27,29,31;COUNT=4', {
        dtStart: '2015-04-01T08:00:00Z',
        byCount: true,
        dates: [
          '2015-04-03T08:00:00Z',
          '2015-04-13T08:00:00Z',
          '2015-04-17T08:00:00Z',
          '2015-04-27T08:00:00Z'
        ]
      });
      testRRULE('FREQ=MONTHLY;BYDAY=MO,SA;BYMONTHDAY=1,3,5,7,9,11,13,15,17,19,21,23,25,27,29,31;COUNT=4', {
        dtStart: '2015-04-01T08:00:00Z',
        byCount: true,
        dates: [
          '2015-04-11T08:00:00Z',
          '2015-04-13T08:00:00Z',
          '2015-04-25T08:00:00Z',
          '2015-04-27T08:00:00Z'
        ]
      });
      testRRULE('FREQ=MONTHLY;BYDAY=SU,FR;BYMONTHDAY=1,3,5,7,9,11,13,15,17,19,21,23,25,27,29,31;COUNT=9', {
        dtStart: '2015-02-28T08:00:00Z',
        byCount: true,
        dates: [
          "2015-03-01T08:00:00Z",
          "2015-03-13T08:00:00Z",
          "2015-03-15T08:00:00Z",
          "2015-03-27T08:00:00Z",
          "2015-03-29T08:00:00Z",
          "2015-04-03T08:00:00Z",
          "2015-04-05T08:00:00Z",
          "2015-04-17T08:00:00Z",
          "2015-04-19T08:00:00Z"
        ]
      });
    });

    suite('YEARLY', function() {
      //yearly & by month with one by day
      testRRULE('FREQ=YEARLY;BYMONTH=3;BYDAY=TU', {
        dtStart: '1970-03-08T02:00:00',
        dates: [
          '1970-03-10T02:00:00'
        ]
      });

      //every monday in January, for 3 years
      testRRULE('FREQ=YEARLY;UNTIL=20150131T090000Z;BYMONTH=1;BYDAY=MO', {
        dtStart: '2012-05-01T09:00:00',
        until: true,
        dates: [
          '2013-01-07T09:00:00',
          '2013-01-14T09:00:00',
          '2013-01-21T09:00:00',
          '2013-01-28T09:00:00',
          '2014-01-06T09:00:00',
          '2014-01-13T09:00:00',
          '2014-01-20T09:00:00',
          '2014-01-27T09:00:00',
          '2015-01-05T09:00:00',
          '2015-01-12T09:00:00',
          '2015-01-19T09:00:00',
          '2015-01-26T09:00:00'
        ]
      });

      //Every year the last day of February (rule with BYMONTH)
      testRRULE('FREQ=YEARLY;BYMONTHDAY=-1;BYMONTH=2', {
        dates: [
          '2014-02-28T08:00:00',
          '2015-02-28T08:00:00',
          '2016-02-29T08:00:00',
          '2017-02-28T08:00:00',
          '2018-02-28T08:00:00',
          '2019-02-28T08:00:00'
        ]
      });

      //Every year the last day of April (rule without BYMONTH)
      testRRULE('FREQ=YEARLY;BYMONTHDAY=-1', {
        dates: [
          '2014-04-30T08:00:00',
          '2015-04-30T08:00:00',
          '2016-04-30T08:00:00',
          '2017-04-30T08:00:00',
          '2018-04-30T08:00:00',
          '2019-04-30T08:00:00'
        ]
      });

      //Yearly, every WE and FR of January and March (more BYMONTH and more BYDAY)
      testRRULE('FREQ=YEARLY;BYMONTH=1,3;BYDAY=WE,FR', {
        dates: [
          '2014-01-01T08:00:00', '2014-01-03T08:00:00',
          '2014-01-08T08:00:00', '2014-01-10T08:00:00',
          '2014-01-15T08:00:00', '2014-01-17T08:00:00',
          '2014-01-22T08:00:00', '2014-01-24T08:00:00',
          '2014-01-29T08:00:00', '2014-01-31T08:00:00',
          '2014-03-05T08:00:00', '2014-03-07T08:00:00',
          '2014-03-12T08:00:00', '2014-03-14T08:00:00',
          '2014-03-19T08:00:00', '2014-03-21T08:00:00',
          '2014-03-26T08:00:00', '2014-03-28T08:00:00'
        ]
      });

      // Yearly, every day of January (one BYMONTH and more BYDAY
      testRRULE('FREQ=YEARLY;BYMONTH=1;BYDAY=SU,MO,TU,WE,TH,FR,SA', {
        dates: [
          '2014-01-01T08:00:00',
          '2014-01-02T08:00:00',
          '2014-01-03T08:00:00',
          '2014-01-04T08:00:00',
          '2014-01-05T08:00:00',
          '2014-01-06T08:00:00',
          '2014-01-07T08:00:00',
          '2014-01-08T08:00:00',
          '2014-01-09T08:00:00',
          '2014-01-10T08:00:00',
          '2014-01-11T08:00:00',
          '2014-01-12T08:00:00',
          '2014-01-13T08:00:00',
          '2014-01-14T08:00:00',
          '2014-01-15T08:00:00',
          '2014-01-16T08:00:00',
          '2014-01-17T08:00:00',
          '2014-01-18T08:00:00',
          '2014-01-19T08:00:00',
          '2014-01-20T08:00:00',
          '2014-01-21T08:00:00',
          '2014-01-22T08:00:00',
          '2014-01-23T08:00:00',
          '2014-01-24T08:00:00',
          '2014-01-25T08:00:00',
          '2014-01-26T08:00:00',
          '2014-01-27T08:00:00',
          '2014-01-28T08:00:00',
          '2014-01-29T08:00:00',
          '2014-01-30T08:00:00',
          '2014-01-31T08:00:00',
          '2015-01-01T08:00:00'
        ]
      });

      //Weekly Sunday, Monday, Tuesday with count=3
      testRRULE('FREQ=WEEKLY;COUNT=3;BYDAY=MO,SU,TU', {
              dtStart: '2017-07-30',
              byCount: true,
              dates: [
                '2017-07-30',
                '2017-07-31',
                '2017-08-01'
              ]
      });

      //Weekly Sunday, Wednesday with count=5
      testRRULE('FREQ=WEEKLY;COUNT=5;BYDAY=SU,WE', {
              dtStart: '2017-04-23',
              byCount: true,
              dates: [
                '2017-04-23',
                '2017-04-26',
                '2017-04-30',
                '2017-05-03',
                '2017-05-07'
              ]
      });

      //yearly, byMonth, byweekNo
      /* TODO BYWEEKNO is not well supported
      testRRULE('FREQ=YEARLY;BYMONTH=6,9;BYWEEKNO=23', {
        dates: [
          '2015-06-08T08:00:00',
          '2016-06-06T08:00:00',
          '2017-06-05T08:00:00',
          '2018-06-04T08:00:00'
        ]
      });

      //yearly, byMonth, byweekNo negative
      testRRULE('FREQ=YEARLY;BYMONTH=6,9;BYWEEKNO=-28', {
        dates: [
          '2015-06-15T08:00:00',
          '2016-06-06T08:00:00',
          '2017-06-05T08:00:00',
          '2018-06-04T08:00:00'
        ]
      });
      //yearly, negative byweekNo, negative bymonthday
      testRRULE('FREQ=YEARLY;BYMONTHDAY=-27,-26,-25,-24,-23;BYWEEKNO=-28', {
        dates: [
          '2016-06-06T08:00:00',
          '2016-06-07T08:00:00',
          '2016-06-08T08:00:00',
          '2017-06-05T08:00:00',
          '2017-06-06T08:00:00',
          '2017-06-07T08:00:00',
          '2017-06-08T08:00:00',
          '2018-06-04T08:00:00',
          '2018-06-05T08:00:00',
          '2018-06-06T08:00:00',
          '2018-06-07T08:00:00',
          '2018-06-08T08:00:00'
        ]
      });

      //yearly, byweekNo, bymonthday
      testRRULE('FREQ=YEARLY;BYMONTHDAY=4,5,6,7,8;BYWEEKNO=23', {
        dates: [
          '2015-06-08T08:00:00',
          '2016-06-06T08:00:00',
          '2016-06-07T08:00:00',
          '2016-06-08T08:00:00',
          '2017-06-05T08:00:00',
          '2017-06-06T08:00:00',
          '2017-06-07T08:00:00',
          '2017-06-08T08:00:00',
          '2018-06-04T08:00:00',
          '2018-06-05T08:00:00',
          '2018-06-06T08:00:00',
          '2018-06-07T08:00:00',
          '2018-06-08T08:00:00'
        ]
      });

      //yearly, negative byweekNo, bymonthday
      testRRULE('FREQ=YEARLY;BYMONTHDAY=4,5,6,7,8;BYWEEKNO=-28', {
        dates: [
          '2016-06-06T08:00:00',
          '2016-06-07T08:00:00',
          '2016-06-08T08:00:00',
          '2017-06-05T08:00:00',
          '2017-06-06T08:00:00',
          '2017-06-07T08:00:00',
          '2017-06-08T08:00:00',
          '2018-06-04T08:00:00',
          '2018-06-05T08:00:00',
          '2018-06-06T08:00:00',
          '2018-06-07T08:00:00',
          '2018-06-08T08:00:00'
        ]
      });
      */

      //yearly, byweekNo, byDay
      testRRULE('FREQ=YEARLY;BYWEEKNO=9;BYDAY=SA', {
        dates: [
          '2022-03-05T09:00:00',
          '2023-03-04T09:00:00',
          '2024-03-02T09:00:00',
          '2025-03-01T09:00:00',
          '2026-02-28T09:00:00'
        ]
      });

      //yearly, byweekNo 53, byDay
      testRRULE('FREQ=YEARLY;BYWEEKNO=53;BYDAY=MO', {
        dates: [
          '2015-12-28T09:00:00',
          '2020-12-28T09:00:00',
          '2026-12-28T09:00:00',
          '2032-12-27T09:00:00'
        ]
      });

      //yearly, negative byweekNo, byDay
      testRRULE('FREQ=YEARLY;BYWEEKNO=-1;BYDAY=MO', {
        dates: [
          '2024-12-23T09:00:00',
          '2025-12-22T09:00:00',
          '2026-12-28T09:00:00',
          '2027-12-27T09:00:00'
        ]
      });

      //yearly, byweekNo, byDay, week 1 starting in December
      testRRULE('FREQ=YEARLY;BYWEEKNO=1;BYDAY=MO,FR', {
        dates: [
          '2025-12-29T09:00:00',
          '2026-01-02T09:00:00',
          '2027-01-04T09:00:00',
          '2027-01-08T09:00:00'
        ]
      });

      //yearly, byweekNo, byDay, week 53 ending in January
      testRRULE('FREQ=YEARLY;BYWEEKNO=53;BYDAY=FR', {
        dates: [
          '2021-01-01T09:00:00',
          '2027-01-01T09:00:00',
          '2032-12-31T09:00:00'
        ]
      });

      //yearly, byDay,byMonthday
      testRRULE('FREQ=YEARLY;BYDAY=+1MO;BYMONTHDAY=7', {
        dtStart: '2015-01-01T08:00:00',
        dates: [
          '2019-01-07T08:00:00'
        ]
      });

      // Invalid recurrence rule. The first Monday can never fall later than the
      // 7th.
      testRRULE('FREQ=YEARLY;BYMONTHDAY=15,16,17,18,19,20,21;BYDAY=1MO', {
        dtStart: '2015-01-01T08:00:00',
        noInstance: true,
      });

      // BYYEARDAY bounds.

      // 1st day of the year.
      testRRULE('FREQ=YEARLY;BYYEARDAY=1', {
        dtStart: '2025-01-01T00:00:00',
        dates: [
          '2025-01-01T00:00:00',
          '2026-01-01T00:00:00',
          '2027-01-01T00:00:00',
          '2028-01-01T00:00:00',
          '2029-01-01T00:00:00',
        ],
      });

      // 365th day of the year.
      testRRULE('FREQ=YEARLY;BYYEARDAY=365', {
        dtStart: '2025-01-01T00:00:00',
        dates: [
          '2025-12-31T00:00:00',
          '2026-12-31T00:00:00',
          '2027-12-31T00:00:00',
          '2028-12-30T00:00:00',
          '2029-12-31T00:00:00',
        ],
      });

      // 366th day of the year. Only in leap years.
      testRRULE('FREQ=YEARLY;BYYEARDAY=366', {
        dtStart: '2025-01-01T00:00:00',
        dates: [
          '2028-12-31T00:00:00',
          '2032-12-31T00:00:00',
        ],
      });

      // Last day of the year.
      testRRULE('FREQ=YEARLY;BYYEARDAY=-1', {
        dtStart: '2025-01-01T00:00:00',
        dates: [
          '2025-12-31T00:00:00',
          '2026-12-31T00:00:00',
          '2027-12-31T00:00:00',
          '2028-12-31T00:00:00',
          '2029-12-31T00:00:00',
        ],
      });

      // 365th-to-last day of the year.
      testRRULE('FREQ=YEARLY;BYYEARDAY=-365', {
        dtStart: '2025-01-01T00:00:00',
        dates: [
          '2025-01-01T00:00:00',
          '2026-01-01T00:00:00',
          '2027-01-01T00:00:00',
          '2028-01-02T00:00:00',
          '2029-01-01T00:00:00',
        ],
      });

      // 366th-to-last day of the year. Only in leap years.
      testRRULE('FREQ=YEARLY;BYYEARDAY=-366', {
        dtStart: '2025-01-01T00:00:00',
        dates: [
          '2028-01-01T00:00:00',
          '2032-01-01T00:00:00',
        ],
      });

      // Tycho brahe days - yearly, byYearDay with negative offsets
      testRRULE('FREQ=YEARLY;BYYEARDAY=1,2,4,6,11,12,20,42,48,49,-306,-303,' +
                '-293,-292,-266,-259,-258,-239,-228,-209,-168,-164,-134,-133,' +
                '-113,-105,-87,-56,-44,-26,-21,-14', {
        dtStart: '2015-01-01',
        dates: [
          '2015-01-01',
          '2015-01-02',
          '2015-01-04',
          '2015-01-06',
          '2015-01-11',
          '2015-01-12',
          '2015-01-20',
          '2015-02-11',
          '2015-02-17',
          '2015-02-18',
          '2015-03-01',
          '2015-03-04',
          '2015-03-14',
          '2015-03-15',
          '2015-04-10',
          '2015-04-17',
          '2015-04-18',
          '2015-05-07',
          '2015-05-18',
          '2015-06-06',
          '2015-07-17',
          '2015-07-21',
          '2015-08-20',
          '2015-08-21',
          '2015-09-10',
          '2015-09-18',
          '2015-10-06',
          '2015-11-06',
          '2015-11-18',
          '2015-12-06',
          '2015-12-11',
          '2015-12-18'
        ]
      });

      // Leap year - yearly, byYearDay with negative offsets
      testRRULE('FREQ=YEARLY;BYYEARDAY=-308,-307,-306', {
        dtStart: '2012-01-01',
        dates: [
          '2012-02-28',
          '2012-02-29',
          '2012-03-01',
        ]
      });

      // Non-leap year - yearly, byYearDay with negative offsets
      testRRULE('FREQ=YEARLY;BYYEARDAY=-307,-306,-305', {
        dtStart: '2013-01-01',
        dates: [
          '2013-02-28',
          '2013-03-01',
          '2013-03-02',
        ]
      });

      // BYYEARDAY with positive and negative rules.
      // Occurrences should be in chronological order.
      testRRULE('FREQ=YEARLY;BYYEARDAY=359,-7', {
        dtStart: '2024-01-01',
        dates: [
          '2024-12-24', // 359
          '2024-12-25', // -7
          '2025-12-25',
          '2026-12-25',
          '2027-12-25',
          '2028-12-24',
          '2028-12-25',
        ]
      });

      // BYYEARDAY with negative and positive rules.
      // Occurrences should be in chronological order.
      testRRULE('FREQ=YEARLY;BYYEARDAY=-7,359', {
        dtStart: '2024-01-01',
        dates: [
          '2024-12-24', // 359
          '2024-12-25', // -7
          '2025-12-25',
          '2026-12-25',
          '2027-12-25',
          '2028-12-24',
          '2028-12-25',
        ]
      });

      testRRULE('FREQ=DAILY;INTERVAL=2;COUNT=3', {
        dtStart: '2013-01-01',
        byCount: true,
        dates: [
          '2013-01-01',
          '2013-01-03',
          '2013-01-05'
        ]
      });

      testRRULE('FREQ=DAILY;INTERVAL=321;COUNT=3', {
        dtStart: '2013-01-01',
        byCount: true,
        dates: [
          '2013-01-01',
          '2013-11-18',
          '2014-10-05'
        ]
      });

      testRRULE('FREQ=DAILY;INTERVAL=366', {
        dtStart: '2013-01-01',
        dates: [
          '2013-01-01',
          '2014-01-02',
          '2015-01-03',
          '2016-01-04'
        ]
      });

      testRRULE('FREQ=DAILY;INTERVAL=366;UNTIL=20160104', {
        dtStart: '2013-01-01',
        until: true,
        dates: [
          '2013-01-01',
          '2014-01-02',
          '2015-01-03',
          '2016-01-04'
        ]
      });

      testRRULE('FREQ=DAILY;INTERVAL=1;UNTIL=20160101', {
        dtStart: '2016-01-01',
        until: true,
        dates: [
          '2016-01-01'
        ]
      });

      testRRULE('FREQ=DAILY;INTERVAL=1;UNTIL=20160102', {
        dtStart: '2016-01-01',
        until: true,
        dates: [
          '2016-01-01',
          '2016-01-02'
        ]
      });

      testRRULE('FREQ=WEEKLY;INTERVAL=2;BYDAY=SU;UNTIL=20160301', {
        dtStart: '2016-01-03',
        until: true,
        dates: [
          '2016-01-03',
          '2016-01-17',
          '2016-01-31',
          "2016-02-14",
          "2016-02-28"
        ]
      });


      testRRULE('FREQ=WEEKLY;INTERVAL=2;BYDAY=SU;UNTIL=20160103', {
        dtStart: '2016-01-03',
        until: true,
        dates: [
          '2016-01-03'
        ]
      });

      testRRULE('FREQ=WEEKLY;INTERVAL=2;BYDAY=FR;COUNT=2', {
        dtStart: '2016-01-01',
        byCount: true,
        dates: [
          '2016-01-01',
          '2016-01-15',
        ]
      });

      testRRULE('FREQ=WEEKLY;INTERVAL=1;BYDAY=SU,MO,TU,WE,TH,FR,SA;UNTIL=20160107', {
        dtStart: '2016-01-01',
        until: true,
        dates: [
          '2016-01-01',
          '2016-01-02',
          '2016-01-03',
          '2016-01-04',
          '2016-01-05',
          '2016-01-06',
          '2016-01-07'
        ]
      });

      testRRULE('FREQ=WEEKLY;INTERVAL=2;BYDAY=FR,SA;COUNT=3', {
        dtStart: '2016-01-01',
        byCount: true,
        dates: [
          '2016-01-01',
          '2016-01-02',
          '2016-01-15'
        ]
      });

      testRRULE('FREQ=WEEKLY;INTERVAL=53;BYDAY=FR,SA;COUNT=3', {
        dtStart: '2016-01-01',
        byCount: true,
        dates: [
          '2016-01-01',
          '2016-01-02',
          '2017-01-06'
        ]
      });

      testRRULE('FREQ=MONTHLY;BYMONTHDAY=1,2,3;INTERVAL=1;COUNT=7', {
        dtStart: '2016-01-01',
        byCount: true,
        dates: [
          '2016-01-01',
          '2016-01-02',
          '2016-01-03',
          '2016-02-01',
          '2016-02-02',
          '2016-02-03',
          '2016-03-01',
        ]
      });

      testRRULE('FREQ=MONTHLY;INTERVAL=1;BYDAY=SU;BYSETPOS=3;COUNT=3', {
        dtStart: '2017-07-15',
        byCount: true,
        dates: [
          '2017-07-16',
          "2017-08-20",
          '2017-09-17',
        ]
      });


      testRRULE('FREQ=MONTHLY;BYMONTHDAY=1,3;INTERVAL=2;COUNT=3', {
        dtStart: '2016-01-01',
        byCount: true,
        dates: [
          '2016-01-01',
          '2016-01-03',
          '2016-03-01',
        ]
      });

      testRRULE('FREQ=MONTHLY;BYMONTHDAY=3,4;INTERVAL=2;COUNT=3', {
        dtStart: '2016-01-01',
        byCount: true,
        dates: [
          '2016-01-03',
          '2016-01-04',
          '2016-03-03',
        ]
      });

      testRRULE('FREQ=MONTHLY;BYMONTHDAY=3,4;INTERVAL=2;UNTIL=20160303', {
        dtStart: '2016-01-01',
        until: true,
        dates: [
          '2016-01-03',
          '2016-01-04',
          '2016-03-03',
        ]
      });

      testRRULE('FREQ=MONTHLY;BYMONTHDAY=31;INTERVAL=1;UNTIL=20161231', {
        dtStart: '2016-01-01',
        until: true,
        dates: [
          '2016-01-31',
          '2016-03-31',
          '2016-05-31',
          '2016-07-31',
          '2016-08-31',
          '2016-10-31',
          '2016-12-31',
        ]
      });

      testRRULE('FREQ=MONTHLY;BYMONTHDAY=29;INTERVAL=1;UNTIL=20160630', {
        dtStart: '2016-01-01',
        until: true,
        dates: [
          '2016-01-29',
          '2016-02-29',
          '2016-03-29',
          '2016-04-29',
          '2016-05-29',
          '2016-06-29',
        ]
      });

      // The start date is the 1st, which is neither the last nor the second
      // day of the month, so it is not part of the set.
      testRRULE('FREQ=MONTHLY;BYSETPOS=-1;BYDAY=SU,MO,TU,WE,TH,FR,SA;INTERVAL=1;COUNT=4', {
        dtStart: '2016-01-01',
        byCount: true,
        dates: [
          '2016-01-31',
          '2016-02-29',
          '2016-03-31',
          '2016-04-30',
          ]
      });

      testRRULE('FREQ=MONTHLY;BYSETPOS=2;BYDAY=SU,MO,TU,WE,TH,FR,SA;INTERVAL=1;COUNT=4', {
        dtStart: '2016-01-01',
        byCount: true,
        dates: [
          '2016-01-02',
          '2016-02-02',
          '2016-03-02',
          '2016-04-02',
        ]
      });

      testRRULE('FREQ=MONTHLY;BYSETPOS=1;BYDAY=SU;INTERVAL=1;COUNT=3', {
        byCount: true,
        dtStart: '2016-01-01',
        dates: [
          '2016-01-03',
          '2016-02-07',
          '2016-03-06',
        ]
      });

      testRRULE('FREQ=MONTHLY;BYSETPOS=1;BYDAY=SU;INTERVAL=1;UNTIL=20160306', {
        dtStart: '2016-01-01',
        until: true,
        dates: [
          '2016-01-03',
          '2016-02-07',
          '2016-03-06',
        ]
      });

      // Invalid recurrence rule. There can't be a second first Thursday.
      testRRULE('FREQ=MONTHLY;BYDAY=1TH;BYSETPOS=2', {
        dtStart: '2015-01-11T08:00:00',
        noInstance: true
      });

      // Invalid recurrence rule. There can't be a 24th weekday in a month.
      testRRULE('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=24', {
        dtStart: '2025-07-18T00:00:00',
        noInstance: true
      });

      //YEARLY TESTS

      testRRULE('FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=21;COUNT=3', {
        byCount: true,
        dtStart: '2016-01-01',
        dates: [
          '2016-02-21',
          '2017-02-21',
          '2018-02-21',
        ]
      });

      testRRULE('FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=21;UNTIL=20180220', {
        until: true,
        dtStart: '2016-01-01',
        dates: [
          '2016-02-21',
          '2017-02-21',
        ]
      });

      testRRULE('FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=21;UNTIL=20180221', {
        until: true,
        dtStart: '2016-01-01',
        dates: [
          '2016-02-21',
          '2017-02-21',
          '2018-02-21'
        ]
      });

      testRRULE('FREQ=YEARLY;BYDAY=SU;BYSETPOS=1;BYMONTH=1;COUNT=3', {
        byCount: true,
        dtStart: '2016-01-01',
        dates: [
          '2016-01-03',
          '2017-01-01',
          '2018-01-07'
        ]
      });

      testRRULE('FREQ=YEARLY;BYDAY=SA;BYSETPOS=-1;BYMONTH=3;COUNT=3', {
        byCount: true,
        dtStart: '2016-01-01',
        dates: [
          '2016-03-26',
          '2017-03-25',
          '2018-03-31'
        ]
      });

      testRRULE('FREQ=YEARLY;BYDAY=SA;BYSETPOS=-1;BYMONTH=3;COUNT=3;INTERVAL=2', {
        byCount: true,
        dtStart: '2016-01-01',
        dates: [
          '2016-03-26',
          '2018-03-31',
          '2020-03-28',
        ]
      });

      testRRULE('FREQ=YEARLY;BYDAY=SU;BYSETPOS=-1;BYMONTH=3;COUNT=3;INTERVAL=2', {
        byCount: true,
        dtStart: '2016-03-27',
        dates: [
          '2016-03-27',
          '2018-03-25',
          '2020-03-29',
        ]
      });

      testRRULE('FREQ=YEARLY;BYDAY=SU;BYSETPOS=-1;BYMONTH=3;INTERVAL=2;UNTIL=20200329', {
        until: true,
        dtStart: '2016-03-27',
        dates: [
          '2016-03-27',
          '2018-03-25',
          '2020-03-29',
        ]
      });

      /*
       * Leap-year test for February 29th
       *
       * A bare yearly rule anchored on February 29th must recur only in leap
       * years; non-leap years have no February 29th and per RFC 5545 3.3.10
       * those invalid instances MUST be ignored (not rolled over to March 1st).
       *
       * See https://github.com/kewisch/ical.js/issues/91 for details.
       */
      testRRULE('FREQ=YEARLY;', {
        dtStart: '2012-02-29T12:00:00',
        dates: [
          '2012-02-29T12:00:00',
          '2016-02-29T12:00:00'
        ]
      });

      // Multiple BYYEARDAYs, checks that we start on the right one.
      testRRULE('FREQ=YEARLY;BYYEARDAY=73,146,219,292', {
        dtStart: '2024-02-06T01:00:00',
        dates: [
          '2024-03-13T01:00:00',
          '2024-05-25T01:00:00',
          '2024-08-06T01:00:00',
          '2024-10-18T01:00:00',
          '2025-03-14T01:00:00',
        ]
      });

      testRRULE('FREQ=YEARLY;BYYEARDAY=73,146,219,292', {
        dtStart: '2024-04-19T01:00:00',
        dates: [
          '2024-05-25T01:00:00',
          '2024-08-06T01:00:00',
          '2024-10-18T01:00:00',
          '2025-03-14T01:00:00',
          '2025-05-26T01:00:00',
        ]
      });

      testRRULE('FREQ=YEARLY;BYYEARDAY=73,146,219,292', {
        dtStart: '2024-07-01T01:00:00',
        dates: [
          '2024-08-06T01:00:00',
          '2024-10-18T01:00:00',
          '2025-03-14T01:00:00',
          '2025-05-26T01:00:00',
          '2025-08-07T01:00:00',
        ]
      });

      testRRULE('FREQ=YEARLY;BYYEARDAY=73,146,219,292', {
        dtStart: '2024-09-12T01:00:00',
        dates: [
          '2024-10-18T01:00:00',
          '2025-03-14T01:00:00',
          '2025-05-26T01:00:00',
          '2025-08-07T01:00:00',
          '2025-10-19T01:00:00',
        ]
      });

      testRRULE('FREQ=YEARLY;BYYEARDAY=73,146,219,292', {
        dtStart: '2024-11-24T01:00:00',
        dates: [
          '2025-03-14T01:00:00',
          '2025-05-26T01:00:00',
          '2025-08-07T01:00:00',
          '2025-10-19T01:00:00',
          '2026-03-14T01:00:00',
        ]
      });

      testRRULE('FREQ=YEARLY;BYYEARDAY=-275,-276,-277,-278,-279,-280,-281;BYDAY=MO', {
        dtStart: '2014-03-31T03:00:00',
        dates: [
          '2014-03-31T03:00:00',
          '2015-03-30T03:00:00',
          '2016-03-28T03:00:00'
        ]
      });

      // A yearly rule expands the sub-day parts too.
      testRRULE('FREQ=YEARLY;BYMONTH=6;BYMONTHDAY=15;BYHOUR=9,17;COUNT=4', {
        byCount: true,
        dtStart: '2016-06-15T09:00:00',
        dates: [
          '2016-06-15T09:00:00',
          '2016-06-15T17:00:00',
          '2017-06-15T09:00:00',
          '2017-06-15T17:00:00'
        ]
      });

      testRRULE('FREQ=YEARLY;BYMINUTE=0,30;COUNT=4', {
        byCount: true,
        dtStart: '2016-06-15T09:00:00',
        dates: [
          '2016-06-15T09:00:00',
          '2016-06-15T09:30:00',
          '2017-06-15T09:00:00',
          '2017-06-15T09:30:00'
        ]
      });

      testRRULE('FREQ=YEARLY;BYMONTH=1;BYMONTHDAY=1,2;BYHOUR=1,2;BYSECOND=1,2;COUNT=8', {
        byCount: true,
        dtStart: '2026-01-01T01:00:01',
        dates: [
          '2026-01-01T01:00:01',
          '2026-01-01T01:00:02',
          '2026-01-01T02:00:01',
          '2026-01-01T02:00:02',
          '2026-01-02T01:00:01',
          '2026-01-02T01:00:02',
          '2026-01-02T02:00:01',
          '2026-01-02T02:00:02'
        ]
      });
    });

    suite('BYSETPOS', function() {
      // The second-to-last weekday of the month, from RFC 5545 section 3.8.5.3.
      testRRULE('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-2', {
        dtStart: '1997-09-29T09:00:00',
        dates: [
          '1997-09-29T09:00:00',
          '1997-10-30T09:00:00',
          '1997-11-27T09:00:00',
          '1997-12-30T09:00:00',
          '1998-01-29T09:00:00',
          '1998-02-26T09:00:00',
          '1998-03-30T09:00:00'
        ]
      });

      // The set is numbered over the whole period, so it counts the instances
      // before the start date even though they are not part of the recurrence.
      testRRULE('FREQ=MONTHLY;COUNT=2;BYDAY=TU,WE,TH;BYSETPOS=1', {
        byCount: true,
        dtStart: '1997-09-04T09:00:00',
        dates: [
          '1997-10-01T09:00:00',
          '1997-11-04T09:00:00'
        ]
      });

      // A position no period reaches gives an empty set, a position only some
      // periods reach gives a sparse one.
      testRRULE('FREQ=MONTHLY;BYDAY=MO;BYSETPOS=5', {
        dtStart: '2016-01-01T09:00:00',
        dates: [
          '2016-02-29T09:00:00',
          '2016-05-30T09:00:00',
          '2016-08-29T09:00:00',
          '2016-10-31T09:00:00',
          '2017-01-30T09:00:00'
        ]
      });

      // Positions counted from either end at once.
      testRRULE('FREQ=DAILY;BYHOUR=9,12,17;BYSETPOS=1,-1', {
        dtStart: '2016-01-01T09:00:00',
        dates: [
          '2016-01-01T09:00:00',
          '2016-01-01T17:00:00',
          '2016-01-02T09:00:00',
          '2016-01-02T17:00:00',
          '2016-01-03T09:00:00'
        ]
      });

      testRRULE('FREQ=HOURLY;BYMINUTE=0,15,30,45;BYSETPOS=2', {
        dtStart: '2016-01-01T09:00:00',
        dates: [
          '2016-01-01T09:15:00',
          '2016-01-01T10:15:00',
          '2016-01-01T11:15:00',
          '2016-01-01T12:15:00'
        ]
      });

      // The week the start date falls in begins before it, and the first
      // weekday of that week is not part of the recurrence.
      testRRULE('FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=1,-1', {
        dtStart: '2016-01-01T09:00:00',
        dates: [
          '2016-01-01T09:00:00',
          '2016-01-04T09:00:00',
          '2016-01-08T09:00:00',
          '2016-01-11T09:00:00'
        ]
      });

      // A yearly period is the whole year, not each of its months.
      testRRULE('FREQ=YEARLY;BYMONTH=3,6;BYDAY=SU;BYSETPOS=2,-2', {
        dtStart: '2016-01-01T09:00:00',
        dates: [
          '2016-03-13T09:00:00',
          '2016-06-19T09:00:00',
          '2017-03-12T09:00:00',
          '2017-06-18T09:00:00'
        ]
      });

      // Zero names nothing, so the rule has no occurrences at all and no
      // period is expanded looking for one.
      testRRULE('FREQ=MONTHLY;BYDAY=MO;BYSETPOS=0', {
        dtStart: '2016-01-01T09:00:00',
        noInstance: true
      });

      test('resuming from a serialized iterator', function() {
        let recur = ICAL.Recur.fromString('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=1,-1');
        let iterator = recur.iterator(ICAL.Time.fromString('2016-01-01T09:00:00'));

        assert.equal(iterator.next().toString(), '2016-01-01T09:00:00');
        assert.equal(iterator.next().toString(), '2016-01-29T09:00:00');

        let resumed = new ICAL.RecurIterator(iterator.toJSON());
        for (let expected of ['2016-02-01T09:00:00', '2016-02-29T09:00:00']) {
          assert.equal(iterator.next().toString(), expected);
          assert.equal(resumed.next().toString(), expected);
        }
      });

      test('dense yearly rule with sub-day parts selects positions directly', function() {
        let range = (n) => Array.from({ length: n }, (_, i) => i).join(',');
        let recur = ICAL.Recur.fromString(
          'FREQ=YEARLY;BYDAY=SU,MO,TU,WE,TH,FR,SA' +
          ';BYHOUR=' + range(24) +
          ';BYMINUTE=' + range(60) +
          ';BYSECOND=' + range(60) +
          ';BYSETPOS=1,2,-2,-1'
        );
        let iterator = recur.iterator(ICAL.Time.fromDateTimeString('2025-01-01T00:00:00Z'));

        assert.equal(iterator.next().toString(), '2025-01-01T00:00:00Z');
        assert.equal(iterator.next().toString(), '2025-01-01T00:00:01Z');
        assert.equal(iterator.next().toString(), '2025-12-31T23:59:58Z');
        assert.equal(iterator.next().toString(), '2025-12-31T23:59:59Z');

        let resumed = new ICAL.RecurIterator(iterator.toJSON());
        assert.equal(resumed.next().toString(), '2026-01-01T00:00:00Z');
        assert.equal(resumed.next().toString(), '2026-01-01T00:00:01Z');
      });

      testRRULE('FREQ=YEARLY;BYMONTH=3;BYDAY=MO,1MO,-5MO;BYHOUR=9,17;BYSETPOS=-1', {
        dtStart: '2025-03-31T00:00:00Z',
        dates: [
          '2025-03-31T17:00:00Z',
          '2026-03-30T17:00:00Z'
        ]
      });

      testRRULE('FREQ=WEEKLY;WKST=MO;BYMONTH=1;BYDAY=MO,WE;BYHOUR=9,17;BYSETPOS=1,2,3', {
        dtStart: '2025-01-01T09:00:00Z',
        dates: [
          '2025-01-01T09:00:00Z',
          '2025-01-01T17:00:00Z',
          '2025-01-06T09:00:00Z',
          '2025-01-06T17:00:00Z'
        ]
      });

      testRRULE('FREQ=MINUTELY;BYSECOND=0,60;BYSETPOS=1,2', {
        dtStart: '2025-01-01T00:00:00Z',
        dates: [
          '2025-01-01T00:00:00Z',
          '2025-01-01T00:01:00Z',
          '2025-01-01T00:02:00Z'
        ]
      });

      test('preserves saved iterator whose inner rule still includes BYHOUR', function() {
        let dtstart = ICAL.Time.fromString('2025-01-01T00:00:00Z');
        let inner = ICAL.Recur.fromString('FREQ=DAILY;BYHOUR=9,17').iterator(dtstart);
        let first = inner.next().clone();
        let resumed = new ICAL.RecurIterator({
          initialized: true,
          rule: ICAL.Recur.fromString('FREQ=DAILY;BYHOUR=9,17;BYSETPOS=1,2').toJSON(),
          dtstart: dtstart.toJSON(),
          last: first.toJSON(),
          occurrence_number: 1,
          setpos_iterator: inner.toJSON(),
          setpos_buffer: [],
          setpos_pending: null
        });
        assert.equal(resumed.next().toString(), '2025-01-01T17:00:00Z');
        assert.equal(resumed.next().toString(), '2025-01-02T09:00:00Z');
      });

      test('does not duplicate DST spring-forward instant with BYSETPOS', async function() {
        let icsData = await testSupport.loadSample('timezones/America/New_York.ics');
        let vcal = new ICAL.Component(ICAL.parse(icsData));
        let zone = new ICAL.Timezone(vcal.getFirstSubcomponent('vtimezone'));
        let recur = ICAL.Recur.fromString('FREQ=DAILY;BYHOUR=1,2;BYSETPOS=1,2');
        let iterator = recur.iterator(new ICAL.Time({ year: 2025, month: 3, day: 9, hour: 0 }, zone));
        assert.equal(iterator.next().toString(), '2025-03-09T01:00:00');
        assert.equal(iterator.next().toString(), '2025-03-10T01:00:00');
      });

      testRRULE('FREQ=MONTHLY;BYMONTHDAY=1,15;BYHOUR=9,17;BYMINUTE=0,30;BYSETPOS=1,4,5,-1', {
        dtStart: '2025-01-01T10:00:00Z',
        dates: [
          '2025-01-01T17:30:00Z',
          '2025-01-15T09:00:00Z',
          '2025-01-15T17:30:00Z',
          '2025-02-01T09:00:00Z'
        ]
      });

      testRRULE('FREQ=HOURLY;BYMINUTE=0,15;BYSECOND=10,40;BYSETPOS=2,-1', {
        dtStart: '2025-01-01T09:00:00Z',
        dates: [
          '2025-01-01T09:00:40Z',
          '2025-01-01T09:15:40Z',
          '2025-01-01T10:00:40Z',
          '2025-01-01T10:15:40Z'
        ]
      });

      testRRULE('FREQ=MINUTELY;BYSECOND=5,25,45;BYSETPOS=-2', {
        dtStart: '2025-01-01T09:00:00Z',
        dates: [
          '2025-01-01T09:00:25Z',
          '2025-01-01T09:01:25Z'
        ]
      });

      testRRULE('FREQ=DAILY;BYHOUR=17,9;BYSETPOS=1,-1', {
        dtStart: '2025-01-01T00:00:00Z',
        dates: [
          '2025-01-01T17:00:00Z',
          '2025-01-01T09:00:00Z',
          '2025-01-02T17:00:00Z',
          '2025-01-02T09:00:00Z'
        ]
      });
    });
  });
});

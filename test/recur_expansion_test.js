suite('recur_expansion', function() {
  let subject, primary;

  function createSubject(file) {
    setup(async function() {
      let icsData = await testSupport.loadSample(file);
      let exceptions = [];

      await new Promise((resolve) => {
        let parse = new ICAL.ComponentParser();

        parse.onevent = function(event) {
          if (event.isRecurrenceException()) {
            exceptions.push(event);
          } else {
            primary = event;
          }
        };

        parse.oncomplete = function() {
          exceptions.forEach(primary.relateException, primary);
          subject = new ICAL.RecurExpansion({
            component: primary.component,
            dtstart: primary.startDate
          });

          resolve();
        };
        parse.process(icsData);
      });

    });
  }

  createSubject('recur_instances.ics');

  suite('initialization', function() {
    test('successful', function() {
      assert.deepEqual(
        subject.last.toJSDate(),
        new Date('2012-10-02T17:00:00Z')
      );

      assert.instanceOf(subject.ruleIterators, Array);
      assert.ok(subject.exDates);
    });

    test('invalid', function() {
      assert.throws(() => new ICAL.RecurExpansion({}), ".dtstart (ICAL.Time) must be given");
      assert.throws(() => {
        return new ICAL.RecurExpansion({
          dtstart: ICAL.Time.now()
        });
      }, ".ruleIterators or .component must be given");
    });

    test('default', function() {
      let dtstart = ICAL.Time.fromData({
        year: 2012,
        month: 2,
        day: 2
      });
      let expansion = new ICAL.RecurExpansion({
        dtstart: dtstart,
        ruleIterators: []
      });

      assert.lengthOf(expansion.ruleDates, 0);
      assert.lengthOf(expansion.exDates, 0);
      assert.isFalse(expansion.complete);

      assert.deepEqual(expansion.toJSON(), {
        ruleIterators: [],
        ruleDates: [],
        exDates: [],
        ruleDateInc: undefined,
        exDateInc: undefined,
        dtstart: dtstart.toJSON(),
        last: dtstart.toJSON(),
        complete: false
      });
    });
  });

  suite('#_ensureRules', function() {
    test('.ruleDates', function() {
      let expected = [
        new Date('2012-11-05T18:00:00.000Z'),
        new Date('2012-11-10T18:00:00.000Z'),
        new Date('2012-11-30T18:00:00.000Z'),

        // RDATEs
        new Date('2023-11-23T09:00:00.000Z'),
        new Date('2023-11-25T09:00:00.000Z')
      ];

      let dates = subject.ruleDates.map(function(time) {
        // We have a period in here, take the start date
        return (time.start || time).toJSDate();
      });

      assert.deepEqual(dates, expected);
    });

    test('.exDates', function() {
      let expected = [
        new Date('2012-12-04T18:00:00.000Z'),
        new Date('2013-02-05T18:00:00.000Z'),
        new Date('2013-04-02T17:00:00.000Z')
      ];

      let dates = subject.exDates.map(function(time) {
        return time.toJSDate();
      });

      assert.deepEqual(dates, expected);
    });
  });

  suite('#_nextRecurrenceIter', function() {
    let component;

    setup(function() {
      // setup a clean component with no rules
      component = primary.component.toJSON();
      component = new ICAL.Component(component);

      // Simulate a more complicated event by using
      // the original as a base and adding more complex rrule's
      component.removeProperty('rrule');
    });

    test('when rule ends', function() {
      let start = {
        year: 2012,
        month: 1,
        day: 1
      };

      component.removeAllProperties('rdate');
      component.removeAllProperties('exdate');
      component.addPropertyWithValue('rrule', { freq: "WEEKLY", count: 3, byday: ["SU"] });

      let expansion = new ICAL.RecurExpansion({
        component: component,
        dtstart: start
      });

      let expected = [
        new Date(2012, 0, 1),
        new Date(2012, 0, 8),
        new Date(2012, 0, 15)
      ];

      let max = 10;
      let i = 0;
      let next;
      let dates = [];

      while (i++ <= max && (next = expansion.next())) {
        dates.push(next.toJSDate());
      }

      assert.deepEqual(dates, expected);
    });

    test('multiple rules', function() {
      component.addPropertyWithValue('rrule', { freq: "MONTHLY", bymonthday: [13] });
      component.addPropertyWithValue('rrule', { freq: "WEEKLY", byday: ["TH"] });

      let start = ICAL.Time.fromData({
        year: 2012,
        month: 2,
        day: 2
      });

      let expansion = new ICAL.RecurExpansion({
        component: component,
        dtstart: start
      });

      let expected = [
        new Date(2012, 1, 2),
        new Date(2012, 1, 9),
        new Date(2012, 1, 13),
        new Date(2012, 1, 16),
        new Date(2012, 1, 23)
      ];

      let inc = 0;
      let max = expected.length;
      let next;
      let dates = [];

      while (inc++ < max) {
        next = expansion._nextRecurrenceIter();
        dates.push(next.last.toJSDate());
        next.next();
      }

      assert.deepEqual(dates, expected);
    });

  });

  suite('#next', function() {
    // I use JS dates widely because it is much easier
    // to compare them via chai's deepEquals function
    let expected = [
      new Date('2012-10-02T17:00:00.000Z'),
      new Date('2012-11-05T18:00:00.000Z'),
      new Date('2012-11-06T18:00:00.000Z'),
      new Date('2012-11-10T18:00:00.000Z'),
      new Date('2012-11-30T18:00:00.000Z'),
      new Date('2013-01-01T18:00:00.000Z')
    ];

    test('6 items', function() {
      let dates = [];
      let max = 6;
      let inc = 0;
      let next;

      while (inc++ < max && (next = subject.next())) {
        dates.push(next.toJSDate());
      }

      assert.deepEqual(
        dates,
        expected
      );
    });
  });

  suite('#next - finite', function() {
    createSubject('recur_instances_finite.ics');

    test('until complete', function() {
      let max = 100;
      let inc = 0;
      let next;

      let dates = [];
      let expected = [
        new Date('2012-10-02T17:00:00.000Z'),
        new Date('2012-11-05T18:00:00.000Z'),
        new Date('2012-11-06T18:00:00.000Z'),
        new Date('2012-11-10T18:00:00.000Z'),
        new Date('2012-12-04T18:00:00.000Z')
      ];

      while (inc++ < max && (next = subject.next())) {
        dates.push(next.toJSDate());
      }

      // round trip
      subject = new ICAL.RecurExpansion(subject.toJSON());

      while (inc++ < max && (next = subject.next())) {
        dates.push(next.toJSDate());
      }

      assert.deepEqual(dates, expected);
      assert.isTrue(subject.complete, 'complete');
    });
  });

  function remainingDates(expansion) {
    let dates = [];
    let next;
    while (dates.length < 10 && (next = expansion.next())) {
      dates.push(next.toICALString());
    }
    assert.isTrue(expansion.complete);
    return dates;
  }

  suite('DTSTART and RRULE (#294)', function() {
    function event(rule, ...properties) {
      return new ICAL.Event(ICAL.Component.fromString([
        'BEGIN:VEVENT',
        'DTSTART:20170301T100000',
        'RRULE:' + rule,
        ...properties,
        'END:VEVENT'
      ].join('\r\n')));
    }

    test('include Wednesday before the first Thursday', function() {
      let expansion = event('FREQ=WEEKLY;BYDAY=TH').iterator();
      assert.equal(expansion.next().toICALString(), '20170301T100000');
      assert.equal(expansion.next().toICALString(), '20170302T100000');
      assert.equal(expansion.next().toICALString(), '20170309T100000');
    });

    test('count DTSTART once when the rule already includes it', function() {
      let expansion = event('FREQ=WEEKLY;BYDAY=MO,WE;COUNT=2').iterator();
      assert.deepEqual(remainingDates(expansion), ['20170301T100000', '20170306T100000']);
    });

    test('COUNT=1 includes only DTSTART', function() {
      let expansion = event('FREQ=WEEKLY;BYDAY=TH;COUNT=1').iterator();
      assert.deepEqual(remainingDates(expansion), ['20170301T100000']);
    });

    test('count DTSTART even when excluded by EXDATE', function() {
      let expansion = event('FREQ=WEEKLY;BYDAY=TH;COUNT=3', 'EXDATE:20170301T100000').iterator();
      assert.deepEqual(remainingDates(expansion), ['20170302T100000', '20170309T100000']);
    });

    test('exclude DTSTART after an earlier RDATE and an unused EXDATE', function() {
      let expansion = event(
        'FREQ=WEEKLY;BYDAY=TH;COUNT=2',
        'RDATE:20170227T100000',
        'EXDATE;VALUE=DATE:20170228,20170301'
      ).iterator();
      assert.deepEqual(remainingDates(expansion), ['20170227T100000', '20170302T100000']);
    });

    test('count a shared DTSTART for each rule and return it once', function() {
      let expansion = event(
        'FREQ=WEEKLY;BYDAY=TH;COUNT=2',
        'RRULE:FREQ=WEEKLY;BYDAY=FR;COUNT=2'
      ).iterator();
      assert.deepEqual(remainingDates(expansion), [
        '20170301T100000', '20170302T100000', '20170303T100000'
      ]);
    });

    test('return DTSTART once when both rules match it', function() {
      let expansion = event(
        'FREQ=WEEKLY;BYDAY=WE,TH;COUNT=2',
        'RRULE:FREQ=WEEKLY;BYDAY=WE,FR;COUNT=2'
      ).iterator();
      assert.deepEqual(remainingDates(expansion), [
        '20170301T100000', '20170302T100000', '20170303T100000'
      ]);
    });

    test('merge DTSTART with earlier and later RDATEs in order', function() {
      let expansion = event(
        'FREQ=WEEKLY;BYDAY=TH;COUNT=2',
        'RDATE:20170228T100000,20170305T100000'
      ).iterator();
      assert.deepEqual(remainingDates(expansion), [
        '20170228T100000', '20170301T100000', '20170302T100000', '20170305T100000'
      ]);
    });

    test('count DTSTART once when also supplied by RDATE', function() {
      let expansion = event('FREQ=WEEKLY;BYDAY=TH;COUNT=2', 'RDATE:20170301T100000').iterator();
      assert.deepEqual(remainingDates(expansion), ['20170301T100000', '20170302T100000']);
    });

    test('include DTSTART when UNTIL precedes the first rule match', function() {
      let expansion = event('FREQ=WEEKLY;BYDAY=TH;UNTIL=20170301T100000').iterator();
      assert.deepEqual(remainingDates(expansion), ['20170301T100000']);
    });

    test('respect UNTIL before DTSTART', function() {
      let expansion = event('FREQ=WEEKLY;BYDAY=TH;UNTIL=20170228T100000').iterator();
      assert.deepEqual(remainingDates(expansion), []);
    });

    test('resume before and after each occurrence', function() {
      let expansion = event('FREQ=MONTHLY;BYMONTHDAY=15;COUNT=3').iterator();
      for (let date of ['20170301T100000', '20170315T100000', '20170415T100000']) {
        expansion = new ICAL.RecurExpansion(JSON.parse(JSON.stringify(expansion)));
        assert.equal(expansion.next().toICALString(), date);
      }
      assert.deepEqual(remainingDates(new ICAL.RecurExpansion(expansion.toJSON())), []);
    });

    test('a custom start time does not add an occurrence', function() {
      let start = ICAL.Time.fromString('2017-03-08T10:00:00');
      let expansion = event('FREQ=WEEKLY;BYDAY=TH').iterator(start);
      assert.equal(expansion.next().toICALString(), '20170309T100000');
    });
  });

  suite('overlapping RDATE and RRULE', function() {
    createSubject('recur_duplicate_dates.ics');

    test('emit matching first and last occurrences once', function() {
      assert.deepEqual(remainingDates(primary.iterator()), [
        '20240101T090000Z',
        '20240102T090000Z',
        '20240103T090000Z',
        '20240104T090000Z'
      ]);
    });

    test('resume after a matching occurrence', function() {
      assert.equal(subject.next().toICALString(), '20240101T090000Z');
      let resumed = new ICAL.RecurExpansion(JSON.parse(JSON.stringify(subject)));
      assert.deepEqual(remainingDates(resumed), [
        '20240102T090000Z',
        '20240103T090000Z',
        '20240104T090000Z'
      ]);
    });

    test('exclude a matching occurrence from both sources', function() {
      primary.component.addPropertyWithValue(
        'exdate', ICAL.Time.fromString('2024-01-03T09:00:00Z')
      );
      assert.deepEqual(remainingDates(primary.iterator()), [
        '20240101T090000Z',
        '20240102T090000Z',
        '20240104T090000Z'
      ]);
    });

    test('preserve the matching RDATE period', function() {
      primary.component.removeAllProperties('rdate');
      primary.component.addProperty(ICAL.Property.fromString(
        'RDATE;VALUE=PERIOD:20240101T090000Z/20240103T090000Z'
      ));
      assert.deepEqual(remainingDates(primary.iterator()), [
        '20240101T090000Z/20240103T090000Z',
        '20240102T090000Z',
        '20240103T090000Z'
      ]);
    });

    test('keep a distinct occurrence within an RDATE period', function() {
      primary.component.removeAllProperties('rdate');
      primary.component.addProperty(ICAL.Property.fromString(
        'RDATE;VALUE=PERIOD:20240102T080000Z/20240102T100000Z'
      ));
      assert.deepEqual(remainingDates(primary.iterator()), [
        '20240101T090000Z',
        '20240102T080000Z/20240102T100000Z',
        '20240102T090000Z',
        '20240103T090000Z'
      ]);
    });
  });

  suite('#toJSON', function() {
    // While other tests in this file don't require specifying a timezone, we
    // need to do so here because we're building the `RecurExpansion` from a
    // limited subset of the ICS which does not include the timezone definition.
    testSupport.useTimezones('America/Los_Angeles');

    test('from start', function() {
      let json = subject.toJSON();
      let newIter = new ICAL.RecurExpansion(json);
      let cur = 0;

      while (cur++ < 10) {
        assert.deepEqual(
          subject.next().toJSDate(),
          newIter.next().toJSDate(),
          'failed compare at #' + cur
        );
      }
    });

    test('from two iterations', function() {
      subject.next();
      subject.next();

      let json = subject.toJSON();
      let newIter = new ICAL.RecurExpansion(json);
      let cur = 0;

      while (cur++ < 10) {
        assert.deepEqual(
          subject.next().toJSDate(),
          newIter.next().toJSDate(),
          'failed compare at #' + cur
        );
      }
    });

  });

  suite('event without recurrences', function() {
    createSubject('minimal.ics');

    test('iterate', function() {
      let dates = [];
      let next;

      let expected = primary.startDate.toJSDate();

      while ((next = subject.next())) {
        dates.push(next.toJSDate());
      }

      assert.deepEqual(dates[0], expected);
      assert.lengthOf(dates, 1);
      assert.isTrue(subject.complete);

      // json check
      subject = new ICAL.RecurExpansion(
        subject.toJSON()
      );

      assert.isTrue(subject.complete, 'complete after json');
      assert.ok(!subject.next(), 'next value');
    });

  });

  suite('EXDATE and DTSTART have different value type', function() {
    createSubject('rdate_exdate.ics');
    test('Compare EXDATE;VALUE=DATE and DTSTART;VALUE=DATE-TIME', function() {
      let dates = [], next;
      while ((next = subject.next()))
        dates.push(next.toJSDate());
      assert.deepEqual(dates, [
        new Date('2024-06-09T03:00:00.000Z'),
        new Date('2024-06-10T03:00:00.000Z'),
        new Date('2024-06-12T03:00:00.000Z')
      ]);
    });
  });

  suite('unsorted and repeated RDATE and EXDATE', function() {
    test('expanded in order, once', function() {
      let component = ICAL.Component.fromString([
        'BEGIN:VEVENT',
        'DTSTART:20260101T100000Z',
        'RDATE:20260110T100000Z,20260108T100000Z,20260106T100000Z',
        'RDATE:20260109T100000Z',
        'RDATE:20260105T100000Z,20260107T100000Z,20260107T100000Z',
        'EXDATE:20260109T100000Z,20260106T100000Z',
        'EXDATE:20260108T100000Z,20260109T100000Z',
        'END:VEVENT'
      ].join('\r\n'));
      let expansion = new ICAL.RecurExpansion({
        component: component,
        dtstart: component.getFirstPropertyValue('dtstart')
      });

      let dates = [], next;
      while ((next = expansion.next()))
        dates.push(next.toString());
      assert.deepEqual(dates, [
        '2026-01-05T10:00:00Z',
        '2026-01-07T10:00:00Z',
        '2026-01-10T10:00:00Z'
      ]);
    });

    test('overlapping periods are kept', function() {
      let component = ICAL.Component.fromString([
        'BEGIN:VEVENT',
        'DTSTART:20260101T100000Z',
        'RDATE;VALUE=PERIOD:20260105T110000Z/PT2H,20260105T100000Z/PT2H',
        'END:VEVENT'
      ].join('\r\n'));
      let expansion = new ICAL.RecurExpansion({
        component: component,
        dtstart: component.getFirstPropertyValue('dtstart')
      });

      assert.lengthOf(expansion.ruleDates, 2);
    });

    test('multiple RRULEs sharing an excluded date', function() {
      let component = ICAL.Component.fromString([
        'BEGIN:VEVENT',
        'DTSTART:20170301T100000',
        'RRULE:FREQ=WEEKLY;BYDAY=TH;COUNT=3',
        'RRULE:FREQ=MONTHLY;BYMONTHDAY=2;COUNT=2',
        'EXDATE:20170302T100000',
        'END:VEVENT'
      ].join('\r\n'));
      let expansion = new ICAL.RecurExpansion({
        component: component,
        dtstart: component.getFirstPropertyValue('dtstart')
      });

      let dates = [], next;
      while ((next = expansion.next())) {
        dates.push(next.toString());
      }
      assert.deepEqual(dates, [
        '2017-03-01T10:00:00',
        '2017-03-09T10:00:00'
      ]);
    });
  });
});

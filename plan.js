/* Reading plans: maps a plan + day number to a list of chapters.
   Works in the browser (window.BiblePlan) and in Node (module.exports). */
(function (root) {
  'use strict';

  // [name, chapter count, testament]
  var BOOKS = [
    ['Genesis', 50, 'OT'], ['Exodus', 40, 'OT'], ['Leviticus', 27, 'OT'], ['Numbers', 36, 'OT'],
    ['Deuteronomy', 34, 'OT'], ['Joshua', 24, 'OT'], ['Judges', 21, 'OT'], ['Ruth', 4, 'OT'],
    ['1 Samuel', 31, 'OT'], ['2 Samuel', 24, 'OT'], ['1 Kings', 22, 'OT'], ['2 Kings', 25, 'OT'],
    ['1 Chronicles', 29, 'OT'], ['2 Chronicles', 36, 'OT'], ['Ezra', 10, 'OT'], ['Nehemiah', 13, 'OT'],
    ['Esther', 10, 'OT'], ['Job', 42, 'OT'], ['Psalms', 150, 'OT'], ['Proverbs', 31, 'OT'],
    ['Ecclesiastes', 12, 'OT'], ['Song of Solomon', 8, 'OT'], ['Isaiah', 66, 'OT'], ['Jeremiah', 52, 'OT'],
    ['Lamentations', 5, 'OT'], ['Ezekiel', 48, 'OT'], ['Daniel', 12, 'OT'], ['Hosea', 14, 'OT'],
    ['Joel', 3, 'OT'], ['Amos', 9, 'OT'], ['Obadiah', 1, 'OT'], ['Jonah', 4, 'OT'], ['Micah', 7, 'OT'],
    ['Nahum', 3, 'OT'], ['Habakkuk', 3, 'OT'], ['Zephaniah', 3, 'OT'], ['Haggai', 2, 'OT'],
    ['Zechariah', 14, 'OT'], ['Malachi', 4, 'OT'],
    ['Matthew', 28, 'NT'], ['Mark', 16, 'NT'], ['Luke', 24, 'NT'], ['John', 21, 'NT'], ['Acts', 28, 'NT'],
    ['Romans', 16, 'NT'], ['1 Corinthians', 16, 'NT'], ['2 Corinthians', 13, 'NT'], ['Galatians', 6, 'NT'],
    ['Ephesians', 6, 'NT'], ['Philippians', 4, 'NT'], ['Colossians', 4, 'NT'], ['1 Thessalonians', 5, 'NT'],
    ['2 Thessalonians', 3, 'NT'], ['1 Timothy', 6, 'NT'], ['2 Timothy', 4, 'NT'], ['Titus', 3, 'NT'],
    ['Philemon', 1, 'NT'], ['Hebrews', 13, 'NT'], ['James', 5, 'NT'], ['1 Peter', 5, 'NT'],
    ['2 Peter', 3, 'NT'], ['1 John', 5, 'NT'], ['2 John', 1, 'NT'], ['3 John', 1, 'NT'],
    ['Jude', 1, 'NT'], ['Revelation', 22, 'NT']
  ];

  function chaptersOf(filter) {
    var out = [];
    BOOKS.forEach(function (b) {
      if (!filter(b[0], b[2])) return;
      for (var c = 1; c <= b[1]; c++) out.push({ book: b[0], ch: c });
    });
    return out;
  }

  var PLANS = {
    year: {
      name: 'Whole Bible in a year',
      blurb: 'Genesis to Revelation in order, about 3 chapters a day.',
      days: 365,
      chapters: chaptersOf(function () { return true; })
    },
    nt90: {
      name: 'New Testament in 90 days',
      blurb: 'Matthew to Revelation, about 3 chapters a day.',
      days: 90,
      chapters: chaptersOf(function (n, t) { return t === 'NT'; })
    },
    psprov: {
      name: 'Psalms & Proverbs in 60 days',
      blurb: 'Songs and wisdom, about 3 chapters a day.',
      days: 60,
      chapters: chaptersOf(function (n) { return n === 'Psalms' || n === 'Proverbs'; })
    }
  };

  // Chapters are spread as evenly as possible across the days.
  function dayChapters(planId, day) {
    var p = PLANS[planId];
    var total = p.chapters.length;
    var a = Math.floor((day - 1) * total / p.days);
    var b = Math.floor(day * total / p.days);
    return p.chapters.slice(a, b);
  }

  function formatRefs(list) {
    var runs = [];
    list.forEach(function (x) {
      var last = runs[runs.length - 1];
      if (last && last.book === x.book && last.to === x.ch - 1) last.to = x.ch;
      else runs.push({ book: x.book, from: x.ch, to: x.ch });
    });
    return runs.map(function (r) {
      return r.from === r.to ? r.book + ' ' + r.from : r.book + ' ' + r.from + '–' + r.to;
    }).join('; ');
  }

  function dayRefs(planId, day) {
    return formatRefs(dayChapters(planId, day));
  }

  function refsLink(refs) {
    return 'https://www.biblegateway.com/passage/?search=' +
      encodeURIComponent(refs.replace(/–/g, '-')) + '&version=NIV';
  }

  var api = { BOOKS: BOOKS, PLANS: PLANS, dayChapters: dayChapters, dayRefs: dayRefs, formatRefs: formatRefs, refsLink: refsLink };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BiblePlan = api;
})(typeof window !== 'undefined' ? window : this);

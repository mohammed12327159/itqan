/* ==========================================================================
   إتقان | ITQAN — Main Application Logic
   Vanilla JS · Read-Only QUIZ_DATA · Safe DOM · Offline/file:// Compatible
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------------------------------------------------
     1. Constants & Storage Layer
     ------------------------------------------------------------------------ */
  var STORAGE_PREFIX = "islamic_qbank_v1_";
  var KEYS = {
    THEME: STORAGE_PREFIX + "theme",
    PROGRESS: STORAGE_PREFIX + "progress",
    EXAM_HISTORY: STORAGE_PREFIX + "exam_history",
    PRACTICE_PREFS: STORAGE_PREFIX + "practice_prefs",
    EXAM_PREFS: STORAGE_PREFIX + "exam_prefs",
    ACTIVE_PRACTICE: STORAGE_PREFIX + "active_practice",
    ACTIVE_EXAM: STORAGE_PREFIX + "active_exam"
  };

  var ARABIC_LETTERS = ["أ", "ب", "ج", "د", "هـ"];
  var MEMORY_STORE = Object.create(null);
  var storageAvailable = true;
  var storageWarningMsg = "";

  function testStorage() {
    try {
      var probe = STORAGE_PREFIX + "__probe__";
      window.localStorage.setItem(probe, "1");
      window.localStorage.removeItem(probe);
      storageAvailable = true;
    } catch (e) {
      storageAvailable = false;
      storageWarningMsg =
        "تعذر الوصول إلى التخزين المحلي في هذا المتصفح (قد يكون التصفح الخاص مفعلاً). يمكنك الدراسة بحرية، لكن لن يُحفظ تقدمك بعد إغلاق الصفحة.";
    }
  }

  function showStorageBanner(msg) {
    var banner = document.getElementById("storage-warning");
    var txt = document.getElementById("storage-warning-text");
    if (!banner || !txt || !msg) return;
    txt.textContent = msg;
    banner.hidden = false;
  }

  function readStorage(key, fallback) {
    if (!storageAvailable) {
      return Object.prototype.hasOwnProperty.call(MEMORY_STORE, key)
        ? MEMORY_STORE[key]
        : fallback;
    }
    try {
      var raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      storageWarningMsg =
        "تم اكتشاف بيانات محفوظة تالفة في المتصفح وتمت استعادة الإعدادات الافتراضية بأمان.";
      showStorageBanner(storageWarningMsg);
      try {
        window.localStorage.removeItem(key);
      } catch (ignore) {}
      return fallback;
    }
  }

  function writeStorage(key, value) {
    MEMORY_STORE[key] = value;
    if (!storageAvailable) return false;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      storageAvailable = false;
      storageWarningMsg =
        "تعذر حفظ التقدم في المتصفح (ربما امتلأت مساحة التخزين أو تم تقييدها).";
      showStorageBanner(storageWarningMsg);
      return false;
    }
  }

  function removeStorage(key) {
    delete MEMORY_STORE[key];
    if (!storageAvailable) return;
    try {
      window.localStorage.removeItem(key);
    } catch (ignore) {}
  }

  function clearAppProgressStorage() {
    // Only remove application keys with our prefix — NEVER localStorage.clear()
    var keysToKeep = {};
    keysToKeep[KEYS.THEME] = true;

    Object.keys(MEMORY_STORE).forEach(function (k) {
      if (k.indexOf(STORAGE_PREFIX) === 0 && !keysToKeep[k]) {
        delete MEMORY_STORE[k];
      }
    });

    if (storageAvailable) {
      try {
        var found = [];
        for (var i = 0; i < window.localStorage.length; i++) {
          var k = window.localStorage.key(i);
          if (k && k.indexOf(STORAGE_PREFIX) === 0 && !keysToKeep[k]) {
            found.push(k);
          }
        }
        found.forEach(function (k) {
          window.localStorage.removeItem(k);
        });
      } catch (ignore) {}
    }
  }

  /* ------------------------------------------------------------------------
     2. Safe DOM Helpers & SVG Icons
     ------------------------------------------------------------------------ */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var val = attrs[k];
        if (val === undefined || val === null || val === false) return;
        if (k === "className") {
          node.className = val;
        } else if (k === "text") {
          node.textContent = String(val);
        } else if (k === "dataset" && typeof val === "object") {
          Object.keys(val).forEach(function (dk) {
            node.dataset[dk] = String(val[dk]);
          });
        } else if (k.indexOf("on") === 0 && typeof val === "function") {
          node.addEventListener(k.slice(2).toLowerCase(), val);
        } else if (val === true) {
          node.setAttribute(k, "");
        } else {
          node.setAttribute(k, String(val));
        }
      });
    }
    if (children !== undefined && children !== null) {
      appendChildren(node, children);
    }
    return node;
  }

  function appendChildren(parent, children) {
    if (Array.isArray(children)) {
      children.forEach(function (c) {
        appendChildren(parent, c);
      });
    } else if (children instanceof Node) {
      parent.appendChild(children);
    } else if (typeof children === "string" || typeof children === "number") {
      parent.appendChild(document.createTextNode(String(children)));
    }
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function svgIcon(paths, size) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", String(size || 18));
    svg.setAttribute("height", String(size || 18));
    svg.setAttribute("aria-hidden", "true");
    paths.forEach(function (p) {
      var shape = document.createElementNS(ns, p.tag || "path");
      Object.keys(p).forEach(function (k) {
        if (k !== "tag") shape.setAttribute(k, p[k]);
      });
      svg.appendChild(shape);
    });
    return svg;
  }

  var ICONS = {
    play: function () {
      return svgIcon([
        { d: "M6 4l14 8-14 8V4z", fill: "currentColor" }
      ]);
    },
    bookmark: function (filled) {
      return svgIcon([
        {
          d: "M6 4h12a1 1 0 0 1 1 1v16l-7-4-7 4V5a1 1 0 0 1 1-1z",
          fill: filled ? "currentColor" : "none",
          stroke: "currentColor",
          "stroke-width": "1.9",
          "stroke-linejoin": "round"
        }
      ], 16);
    },
    flag: function (filled) {
      return svgIcon([
        {
          d: "M5 3v18M5 4h11l-2 4.5L16 13H5",
          fill: filled ? "currentColor" : "none",
          stroke: "currentColor",
          "stroke-width": "1.9",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        }
      ], 16);
    },
    clock: function () {
      return svgIcon([
        { tag: "circle", cx: "12", cy: "12", r: "9", fill: "none", stroke: "currentColor", "stroke-width": "1.9" },
        { d: "M12 7v5l3 2", fill: "none", stroke: "currentColor", "stroke-width": "1.9", "stroke-linecap": "round" }
      ]);
    },
    check: function () {
      return svgIcon([
        { d: "M5 13l4 4L19 7", fill: "none", stroke: "currentColor", "stroke-width": "2.2", "stroke-linecap": "round", "stroke-linejoin": "round" }
      ]);
    },
    warn: function () {
      return svgIcon([
        { d: "M12 3L2.5 19.5a1 1 0 0 0 .87 1.5h17.26a1 1 0 0 0 .87-1.5L12 3z", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linejoin": "round" },
        { d: "M12 9v5M12 17h.01", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round" }
      ]);
    },
    search: function () {
      return svgIcon([
        { tag: "circle", cx: "11", cy: "11", r: "7", fill: "none", stroke: "currentColor", "stroke-width": "1.8" },
        { d: "M20 20l-4.2-4.2", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round" }
      ]);
    },
    practice: function () {
      return svgIcon([
        { d: "M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linejoin": "round" },
        { d: "M9 12l2 2 4-4", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round" }
      ]);
    },
    book: function () {
      return svgIcon([
        { d: "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5V5.5z", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linejoin": "round" },
        { d: "M4 19h16", fill: "none", stroke: "currentColor", "stroke-width": "1.8" }
      ]);
    },
    arrowRight: function () {
      return svgIcon([
        { d: "M5 12h14M13 6l6 6-6 6", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" }
      ]);
    },
    arrowLeft: function () {
      return svgIcon([
        { d: "M19 12H5M11 6l-6 6 6 6", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" }
      ]);
    },
    eye: function () {
      return svgIcon([
        { d: "M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z", fill: "none", stroke: "currentColor", "stroke-width": "1.8" },
        { tag: "circle", cx: "12", cy: "12", r: "3", fill: "none", stroke: "currentColor", "stroke-width": "1.8" }
      ]);
    },
    refresh: function () {
      return svgIcon([
        { d: "M4 4v5h5M20 20v-5h-5", fill: "none", stroke: "currentColor", "stroke-width": "1.9", "stroke-linecap": "round", "stroke-linejoin": "round" },
        { d: "M20 9A8 8 0 0 0 6.3 5.3L4 9m16 6l-2.3 3.7A8 8 0 0 1 4 15", fill: "none", stroke: "currentColor", "stroke-width": "1.9", "stroke-linecap": "round" }
      ]);
    }
  };

  /* ------------------------------------------------------------------------
     3. Toast & Modal Utilities
     ------------------------------------------------------------------------ */
  function showToast(message, variant) {
    var root = document.getElementById("toast-root");
    if (!root) return;
    var item = el("div", {
      className: "toast-item" + (variant ? " is-" + variant : ""),
      text: message
    });
    root.appendChild(item);
    window.setTimeout(function () {
      item.style.opacity = "0";
      item.style.transform = "translateY(6px)";
      window.setTimeout(function () {
        if (item.parentNode) item.parentNode.removeChild(item);
      }, 220);
    }, 3000);
  }

  var modalOpen = false;
  var lastFocusedEl = null;

  function openModal(title, bodyNodes, footerNodes) {
    var root = document.getElementById("modal-root");
    var titleEl = document.getElementById("modal-title");
    var bodyEl = document.getElementById("modal-body");
    var footerEl = document.getElementById("modal-footer");
    if (!root || !titleEl || !bodyEl || !footerEl) return;

    lastFocusedEl = document.activeElement;
    titleEl.textContent = title;
    clearNode(bodyEl);
    clearNode(footerEl);
    appendChildren(bodyEl, bodyNodes);
    appendChildren(footerEl, footerNodes);

    root.hidden = false;
    modalOpen = true;
    var closeBtn = document.getElementById("modal-close");
    if (closeBtn) closeBtn.focus();
  }

  function closeModal() {
    var root = document.getElementById("modal-root");
    if (!root || root.hidden) return;
    root.hidden = true;
    modalOpen = false;
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  /* ------------------------------------------------------------------------
     4. Data Normalization, Shuffling & Eligibility Rules
     ------------------------------------------------------------------------ */
  function normalizeArabic(str) {
    if (!str) return "";
    return String(str)
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "") // Strip tashkeel
      .replace(/\u0640/g, "") // Strip tatweel
      .replace(/[أإآٱ]/g, "ا") // Unify alif forms
      .replace(/[٠-٩]/g, function (d) {
        return String(d.charCodeAt(0) - 0x0660);
      })
      .replace(/[۰-۹]/g, function (d) {
        return String(d.charCodeAt(0) - 0x06f0);
      })
      .toLowerCase()
      .trim();
  }

  function shuffleArray(arr) {
    // Fisher-Yates unbiased shuffle on a derived copy
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function buildOptionOrder(q, allowShuffle) {
    var count = Array.isArray(q.options) ? q.options.length : 0;
    var order = [];
    for (var i = 0; i < count; i++) order.push(i);
    if (allowShuffle && q.shuffleOptions === true && count > 1) {
      return shuffleArray(order);
    }
    return order;
  }

  function isOrderShuffled(order) {
    if (!Array.isArray(order)) return false;
    for (var i = 0; i < order.length; i++) {
      if (order[i] !== i) return true;
    }
    return false;
  }

  function isConvertedQuestion(q) {
    return q.category !== "سنوات أصلي";
  }

  function isScoredVerified(q) {
    return (
      q.status === "verified" &&
      q.type === "single_choice" &&
      q.isScored === true &&
      Array.isArray(q.correctIndices) &&
      q.correctIndices.length > 0
    );
  }

  function isExamEligible(q) {
    return isScoredVerified(q) && q.includeInExam === true;
  }

  function isTrapOrAmbiguous(q) {
    if (q.status === "archived") return false;
    if (q.status === "ambiguous") return true;
    var exp = q.explanation || "";
    var note = q.auditNote || "";
    return exp.indexOf("فخ") !== -1 || note.indexOf("فخ") !== -1;
  }

  function formatPercent(num, den) {
    if (!den || den <= 0) return 0;
    return Math.round((num / den) * 100);
  }

  function formatScore(correct, total) {
    if (!total || total <= 0) return 0;
    var raw = (correct / total) * 100;
    return Math.round(raw * 10) / 10;
  }

  function formatDurationMMSS(totalSec) {
    var s = Math.max(0, Math.floor(totalSec));
    var mins = Math.floor(s / 60);
    var secs = s % 60;
    return (mins < 10 ? "0" : "") + mins + ":" + (secs < 10 ? "0" : "") + secs;
  }

  function formatDateArabic(ts) {
    try {
      return new Intl.DateTimeFormat("ar", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      }).format(new Date(ts));
    } catch (e) {
      return new Date(ts).toLocaleDateString();
    }
  }

  /* ------------------------------------------------------------------------
     5. Application State
     ------------------------------------------------------------------------ */
  var BANK = []; // Read-only reference array derived from window.QUIZ_DATA
  var BANK_BY_ID = Object.create(null);
  var STUDY_SECTIONS = []; // Derived dynamically excluding archived
  var CATEGORIES = [];

  var state = {
    view: "dashboard", // dashboard | practice | exam | review | traps | explorer
    theme: "light",
    progress: {
      answeredIds: [],
      correctAttempts: 0,
      totalAttempts: 0,
      wrongIds: [],
      bookmarkedIds: [],
      reviewCards: {},
      lastExamWrongIds: []
    },
    examHistory: [],
    practicePrefs: {
      sections: [], // empty = all
      includeConverted: true,
      includeAmbiguous: false,
      includeReview: true,
      shuffleQuestions: false,
      shuffleOptions: true,
      unsolvedOnly: false
    },
    examPrefs: {
      sections: [], // empty = all
      count: 40, // 20 | 40 | 60 | "all"
      durationMinutes: 40, // 0 = untimed
      includeConverted: true,
      shuffleQuestions: true,
      shuffleOptions: true
    },
    activePractice: null,
    activeExam: null,
    lastExamResult: null,
    examReviewFilter: "all",
    reviewTab: "wrong", // wrong | bookmarked | unsolved | lastExam
    reviewSectionFilter: "all",
    trapsFilter: "all", // all | ambiguous | trap
    trapsSectionFilter: "all",
    trapsInteractive: null, // active interactive traps session (non-persisted or lightweight)
    explorerTab: "bank", // bank | archive
    explorerQuery: "",
    explorerSection: "all",
    explorerStatus: "all",
    explorerCategory: "all",
    explorerShowAllAnswers: false,
    explorerExpandedRaw: Object.create(null)
  };

  var examTimerHandle = null;

  /* ------------------------------------------------------------------------
     6. Persistence Sync Helpers
     ------------------------------------------------------------------------ */
  function loadState() {
    var savedTheme = readStorage(KEYS.THEME, null);
    if (savedTheme === "dark" || savedTheme === "light") {
      state.theme = savedTheme;
    } else if (
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    ) {
      state.theme = "dark";
    }
    applyTheme(state.theme, false);

    var p = readStorage(KEYS.PROGRESS, null);
    if (p && typeof p === "object") {
      state.progress = {
        answeredIds: Array.isArray(p.answeredIds) ? p.answeredIds : [],
        correctAttempts: typeof p.correctAttempts === "number" ? p.correctAttempts : 0,
        totalAttempts: typeof p.totalAttempts === "number" ? p.totalAttempts : 0,
        wrongIds: Array.isArray(p.wrongIds) ? p.wrongIds : [],
        bookmarkedIds: Array.isArray(p.bookmarkedIds) ? p.bookmarkedIds : [],
        reviewCards: p.reviewCards && typeof p.reviewCards === "object" ? p.reviewCards : {},
        lastExamWrongIds: Array.isArray(p.lastExamWrongIds) ? p.lastExamWrongIds : []
      };
    }

    var hist = readStorage(KEYS.EXAM_HISTORY, []);
    if (Array.isArray(hist)) {
      state.examHistory = hist;
    }

    var pp = readStorage(KEYS.PRACTICE_PREFS, null);
    if (pp && typeof pp === "object") {
      state.practicePrefs = Object.assign({}, state.practicePrefs, pp);
    }

    var ep = readStorage(KEYS.EXAM_PREFS, null);
    if (ep && typeof ep === "object") {
      state.examPrefs = Object.assign({}, state.examPrefs, ep);
    }

    var ap = readStorage(KEYS.ACTIVE_PRACTICE, null);
    if (ap && typeof ap === "object" && Array.isArray(ap.items) && ap.items.length > 0) {
      // Validate all question IDs still exist
      var validPractice = ap.items.every(function (it) { return !!BANK_BY_ID[it.id]; });
      if (validPractice) {
        state.activePractice = ap;
      } else {
        removeStorage(KEYS.ACTIVE_PRACTICE);
      }
    }

    var ae = readStorage(KEYS.ACTIVE_EXAM, null);
    if (ae && typeof ae === "object" && Array.isArray(ae.items) && ae.items.length > 0 && !ae.submitted) {
      var validExam = ae.items.every(function (it) { return !!BANK_BY_ID[it.id]; });
      if (validExam) {
        state.activeExam = ae;
        // If timer already expired while away, auto-submit immediately!
        if (ae.endTime && Date.now() >= ae.endTime) {
          submitExam(true);
        }
      } else {
        removeStorage(KEYS.ACTIVE_EXAM);
      }
    }
  }

  function saveProgress() {
    writeStorage(KEYS.PROGRESS, state.progress);
    updateNavBadges();
  }

  function savePracticePrefs() {
    writeStorage(KEYS.PRACTICE_PREFS, state.practicePrefs);
  }

  function saveExamPrefs() {
    writeStorage(KEYS.EXAM_PREFS, state.examPrefs);
  }

  function saveActivePractice() {
    if (state.activePractice) {
      writeStorage(KEYS.ACTIVE_PRACTICE, state.activePractice);
    } else {
      removeStorage(KEYS.ACTIVE_PRACTICE);
    }
  }

  function saveActiveExam() {
    if (state.activeExam && !state.activeExam.submitted) {
      writeStorage(KEYS.ACTIVE_EXAM, state.activeExam);
    } else {
      removeStorage(KEYS.ACTIVE_EXAM);
    }
  }

  function applyTheme(theme, persist) {
    state.theme = theme;
    if (theme === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", theme === "dark" ? "#0E1513" : "#0F5C4D");
    }
    if (persist !== false) {
      writeStorage(KEYS.THEME, theme);
    }
  }

  function toggleBookmark(qid) {
    var idx = state.progress.bookmarkedIds.indexOf(qid);
    if (idx === -1) {
      state.progress.bookmarkedIds.push(qid);
      showToast("تمت إضافة السؤال إلى المحفوظات", "success");
    } else {
      state.progress.bookmarkedIds.splice(idx, 1);
      showToast("تمت إزالة السؤال من المحفوظات");
    }
    saveProgress();
  }

  function isBookmarked(qid) {
    return state.progress.bookmarkedIds.indexOf(qid) !== -1;
  }

  function recordPracticeScoredAnswer(q, isCorrect) {
    if (!isScoredVerified(q)) return;

    if (state.progress.answeredIds.indexOf(q.id) === -1) {
      state.progress.answeredIds.push(q.id);
    }
    state.progress.totalAttempts += 1;
    if (isCorrect) {
      state.progress.correctAttempts += 1;
      // Remove from current mistakes when solved correctly in a subsequent attempt
      var wIdx = state.progress.wrongIds.indexOf(q.id);
      if (wIdx !== -1) {
        state.progress.wrongIds.splice(wIdx, 1);
      }
    } else {
      if (state.progress.wrongIds.indexOf(q.id) === -1) {
        state.progress.wrongIds.push(q.id);
      }
    }
    saveProgress();
  }

  /* ------------------------------------------------------------------------
     7. Pool Filtering & Session Builders
     ------------------------------------------------------------------------ */
  function getPracticeMatchingQuestions(prefs) {
    var selectedSections = prefs.sections || [];
    return BANK.filter(function (q) {
      if (q.status === "archived" || q.includeInPractice !== true) return false;
      if (selectedSections.length > 0 && selectedSections.indexOf(q.section) === -1) {
        return false;
      }
      if (!prefs.includeConverted && isConvertedQuestion(q)) return false;
      if (q.status === "ambiguous" && !prefs.includeAmbiguous) return false;
      if (q.type === "review_card" && !prefs.includeReview) return false;
      if (prefs.unsolvedOnly) {
        if (q.type === "review_card") {
          if (state.progress.reviewCards[q.id] === "understood") return false;
        } else if (state.progress.answeredIds.indexOf(q.id) !== -1) {
          return false;
        }
      }
      return true;
    });
  }

  function startPracticeSession(questionsList, options) {
    var opts = options || {};
    var pool = questionsList.slice();
    if (pool.length === 0) {
      showToast("لا توجد أسئلة مطابقة للخيارات المحددة", "warning");
      return;
    }
    if (opts.shuffleQuestions) {
      pool = shuffleArray(pool);
    }
    var allowOptShuffle = opts.shuffleOptions !== false;

    state.activePractice = {
      title: opts.title || "جلسة تدريب ذكي",
      startedAt: Date.now(),
      currentIndex: 0,
      completed: false,
      items: pool.map(function (q) {
        return {
          id: q.id,
          optionOrder: buildOptionOrder(q, allowOptShuffle),
          selectedOriginalIndex: null,
          answered: false,
          isCorrect: null,
          revealed: false,
          reviewStatus: state.progress.reviewCards[q.id] || null
        };
      })
    };
    saveActivePractice();
    navigate("practice");
  }

  function getExamEligibleUniquePool(prefs) {
    var selectedSections = prefs.sections || [];
    var filtered = BANK.filter(function (q) {
      if (!isExamEligible(q)) return false;
      if (selectedSections.length > 0 && selectedSections.indexOf(q.section) === -1) {
        return false;
      }
      if (!prefs.includeConverted && isConvertedQuestion(q)) return false;
      return true;
    });

    // Group by sourceId and pick one random variant per sourceId to prevent duplicates
    var groups = Object.create(null);
    var groupOrder = [];
    filtered.forEach(function (q) {
      var sid = q.sourceId || q.id;
      if (!groups[sid]) {
        groups[sid] = [];
        groupOrder.push(sid);
      }
      groups[sid].push(q);
    });

    return groupOrder.map(function (sid) {
      var variants = groups[sid];
      if (variants.length === 1) return variants[0];
      var pick = Math.floor(Math.random() * variants.length);
      return variants[pick];
    });
  }

  function startMockExam() {
    var pool = getExamEligibleUniquePool(state.examPrefs);
    if (pool.length === 0) {
      showToast("لا توجد أسئلة مؤهلة للامتحان ضمن الفلاتر المختارة", "warning");
      return;
    }

    if (state.examPrefs.shuffleQuestions) {
      pool = shuffleArray(pool);
    }

    var targetCount =
      state.examPrefs.count === "all"
        ? pool.length
        : Math.min(Number(state.examPrefs.count) || pool.length, pool.length);

    var chosen = pool.slice(0, targetCount);
    var durationMin = Number(state.examPrefs.durationMinutes) || 0;
    var now = Date.now();

    state.lastExamResult = null;
    state.activeExam = {
      examId: "EX_" + now + "_" + Math.floor(Math.random() * 10000),
      startedAt: now,
      durationMinutes: durationMin,
      endTime: durationMin > 0 ? now + durationMin * 60 * 1000 : null,
      currentIndex: 0,
      submitted: false,
      items: chosen.map(function (q) {
        return {
          id: q.id,
          optionOrder: buildOptionOrder(q, state.examPrefs.shuffleOptions),
          selectedOriginalIndex: null,
          flagged: false
        };
      })
    };

    saveActiveExam();
    startExamTimer();
    navigate("exam");
  }

  function stopExamTimer() {
    if (examTimerHandle) {
      window.clearInterval(examTimerHandle);
      examTimerHandle = null;
    }
  }

  function startExamTimer() {
    stopExamTimer();
    if (!state.activeExam || state.activeExam.submitted || !state.activeExam.endTime) {
      return;
    }
    examTimerHandle = window.setInterval(function () {
      if (!state.activeExam || state.activeExam.submitted) {
        stopExamTimer();
        return;
      }
      var remainingMs = state.activeExam.endTime - Date.now();
      var timerEl = document.getElementById("exam-timer-display");
      if (remainingMs <= 0) {
        stopExamTimer();
        showToast("انتهى وقت الامتحان — تم التسليم تلقائياً", "warning");
        submitExam(true);
        return;
      }
      if (timerEl) {
        var remSec = Math.ceil(remainingMs / 1000);
        timerEl.textContent = formatDurationMMSS(remSec);
        var wrap = timerEl.closest(".exam-timer");
        if (wrap) {
          wrap.classList.toggle("is-warning", remSec <= 300);
        }
      }
    }, 500);
  }

  function submitExam(autoSubmitted) {
    var exam = state.activeExam;
    if (!exam || exam.submitted) return;

    // Prevent duplicate recording of the same exam
    if (state.examHistory.some(function (h) { return h.examId === exam.examId; })) {
      exam.submitted = true;
      stopExamTimer();
      removeStorage(KEYS.ACTIVE_EXAM);
      return;
    }

    exam.submitted = true;
    stopExamTimer();

    var correctCount = 0;
    var wrongCount = 0;
    var unansweredCount = 0;
    var wrongIds = [];
    var sectionBreakdown = Object.create(null);

    var reviewedItems = exam.items.map(function (it) {
      var q = BANK_BY_ID[it.id];
      var sec = q.section;
      if (!sectionBreakdown[sec]) {
        sectionBreakdown[sec] = { section: sec, total: 0, correct: 0 };
      }
      sectionBreakdown[sec].total += 1;

      var status = "unanswered";
      if (it.selectedOriginalIndex !== null && it.selectedOriginalIndex !== undefined) {
        if (q.correctIndices.indexOf(it.selectedOriginalIndex) !== -1) {
          status = "correct";
          correctCount += 1;
          sectionBreakdown[sec].correct += 1;
        } else {
          status = "wrong";
          wrongCount += 1;
          wrongIds.push(q.id);
        }
      } else {
        unansweredCount += 1;
        wrongIds.push(q.id);
      }

      return {
        id: it.id,
        optionOrder: it.optionOrder,
        selectedOriginalIndex: it.selectedOriginalIndex,
        flagged: !!it.flagged,
        result: status
      };
    });

    var total = exam.items.length;
    var score = formatScore(correctCount, total);

    var resultRecord = {
      examId: exam.examId,
      completedAt: Date.now(),
      autoSubmitted: !!autoSubmitted,
      total: total,
      correct: correctCount,
      wrong: wrongCount,
      unanswered: unansweredCount,
      score: score,
      durationMinutes: exam.durationMinutes,
      sectionBreakdown: Object.keys(sectionBreakdown).map(function (k) {
        return sectionBreakdown[k];
      })
    };

    // Exam result is independent from practice accuracy/coverage stats
    state.examHistory.unshift(resultRecord);
    if (state.examHistory.length > 25) {
      state.examHistory = state.examHistory.slice(0, 25);
    }
    writeStorage(KEYS.EXAM_HISTORY, state.examHistory);

    state.progress.lastExamWrongIds = wrongIds;
    saveProgress();

    state.lastExamResult = Object.assign({}, resultRecord, {
      items: reviewedItems,
      wrongIds: wrongIds
    });
    state.examReviewFilter = "all";
    state.activeExam = null;
    removeStorage(KEYS.ACTIVE_EXAM);

    render();
  }

  /* ------------------------------------------------------------------------
     8. Navigation & Global UI Updates
     ------------------------------------------------------------------------ */
  function navigate(view) {
    state.view = view;
    updateActiveNav();
    render();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function updateActiveNav() {
    var btns = document.querySelectorAll("[data-nav]");
    btns.forEach(function (b) {
      var target = b.getAttribute("data-nav");
      if (b.classList.contains("nav-pill") || b.classList.contains("mobile-nav-btn")) {
        b.classList.toggle("is-active", target === state.view);
      }
    });
  }

  function updateNavBadges() {
    var badge = document.getElementById("nav-review-badge");
    if (!badge) return;
    var wrongCount = state.progress.wrongIds.length;
    if (wrongCount > 0) {
      badge.textContent = String(wrongCount);
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  }

  /* ------------------------------------------------------------------------
     9. Dashboard View
     ------------------------------------------------------------------------ */
  function renderDashboard() {
    var eligibleItems = BANK.filter(isScoredVerified);
    var eligibleSet = Object.create(null);
    eligibleItems.forEach(function (q) { eligibleSet[q.id] = true; });

    var solvedEligibleCount = state.progress.answeredIds.filter(function (id) {
      return !!eligibleSet[id];
    }).length;

    var coveragePct = formatPercent(solvedEligibleCount, eligibleItems.length);
    var accuracyPct =
      state.progress.totalAttempts > 0
        ? formatPercent(state.progress.correctAttempts, state.progress.totalAttempts)
        : null;

    var root = el("div", { className: "stack-lg" });

    // Resume Banner if active practice or active exam exists
    if (state.activeExam && !state.activeExam.submitted) {
      var answeredInExam = state.activeExam.items.filter(function (i) {
        return i.selectedOriginalIndex !== null;
      }).length;
      root.appendChild(
        el("div", { className: "resume-banner" }, [
          el("div", { className: "resume-banner-info" }, [
            el("span", { className: "resume-dot", "aria-hidden": "true" }),
            el("div", null, [
              el("h3", { text: "لديك امتحان محاكي قيد التقدم" }),
              el("p", {
                text:
                  "أجبت عن " +
                  answeredInExam +
                  " من أصل " +
                  state.activeExam.items.length +
                  " سؤالاً — يمكنك استكمال الامتحان من حيث توقفت."
              })
            ])
          ]),
          el("div", { className: "row-wrap" }, [
            el("button", {
              type: "button",
              className: "btn btn-primary btn-sm",
              text: "استكمال الامتحان",
              onClick: function () {
                startExamTimer();
                navigate("exam");
              }
            }),
            el("button", {
              type: "button",
              className: "btn btn-ghost btn-sm",
              text: "إلغاء الامتحان",
              onClick: function () {
                stopExamTimer();
                state.activeExam = null;
                saveActiveExam();
                showToast("تم إلغاء الامتحان غير المكتمل");
                render();
              }
            })
          ])
        ])
      );
    } else if (state.activePractice && !state.activePractice.completed) {
      var doneCount = state.activePractice.items.filter(function (i) {
        return i.answered || i.revealed || i.reviewStatus;
      }).length;
      root.appendChild(
        el("div", { className: "resume-banner" }, [
          el("div", { className: "resume-banner-info" }, [
            el("span", { className: "resume-dot", "aria-hidden": "true" }),
            el("div", null, [
              el("h3", { text: "استكمال الجلسة السابقة: " + state.activePractice.title }),
              el("p", {
                text:
                  "أنجزت " +
                  doneCount +
                  " من " +
                  state.activePractice.items.length +
                  " سؤالاً — أكمِل من السؤال رقم " +
                  (state.activePractice.currentIndex + 1) +
                  "."
              })
            ])
          ]),
          el("div", { className: "row-wrap" }, [
            el("button", {
              type: "button",
              className: "btn btn-primary btn-sm",
              text: "استكمال الجلسة",
              onClick: function () { navigate("practice"); }
            }),
            el("button", {
              type: "button",
              className: "btn btn-ghost btn-sm",
              text: "تجاهل",
              onClick: function () {
                state.activePractice = null;
                saveActivePractice();
                render();
              }
            })
          ])
        ])
      );
    }

    // Hero Card
    var hero = el("section", { className: "hero-card", "aria-label": "ملخص الدراسة" }, [
      el("div", { className: "hero-grid" }, [
        el("div", null, [
          el("div", {
            className: "hero-kicker",
            text: "مساق الثقافة الإسلامية · الطبعة الثانية عشرة (2025) · ص 71–139"
          }),
          el("h1", { className: "hero-title", text: "أهلاً بك في إتقان — استعد لامتحانك بثقة" }),
          el("p", {
            className: "hero-tagline",
            text: "تعلّم بذكاء. تدرّب بثقة. أتقن المعرفة. بنك أسئلة مدقق بالكامل مع تصحيح فوري دقيق وامتحانات محاكية."
          }),
          el("div", { className: "row-wrap" }, [
            el("button", {
              type: "button",
              className: "btn btn-primary btn-lg",
              onClick: function () { navigate("practice"); }
            }, [ICONS.play(), "ابدأ التدريب"]),
            el("button", {
              type: "button",
              className: "btn btn-secondary btn-lg",
              onClick: function () { navigate("exam"); }
            }, [ICONS.clock(), "امتحان محاكي"]),
            el("button", {
              type: "button",
              className: "btn btn-gold btn-lg",
              onClick: function () { navigate("traps"); }
            }, [ICONS.warn(), "مراجعة الفخاخ"])
          ])
        ]),

        el("div", { className: "hero-progress-box" }, [
          el("div", { className: "hero-metrics-pair" }, [
            el("div", { className: "metric-mini" }, [
              el("div", { className: "metric-mini-label", text: "نسبة التغطية" }),
              el("div", { className: "metric-mini-value", text: coveragePct + "%" }),
              el("div", {
                className: "metric-mini-sub",
                text: solvedEligibleCount + " من " + eligibleItems.length + " مؤهل"
              })
            ]),
            el("div", { className: "metric-mini" }, [
              el("div", { className: "metric-mini-label", text: "نسبة الدقة (الصحيح)" }),
              el("div", {
                className: "metric-mini-value",
                text: accuracyPct === null ? "—" : accuracyPct + "%"
              }),
              el("div", {
                className: "metric-mini-sub",
                text:
                  state.progress.totalAttempts > 0
                    ? state.progress.correctAttempts + " صحيح من " + state.progress.totalAttempts + " محاولة"
                    : "لم تُسجل محاولات بعد"
              })
            ])
          ]),
          el("div", { className: "progress-track", role: "progressbar", "aria-valuenow": coveragePct, "aria-valuemin": "0", "aria-valuemax": "100" }, [
            el("div", { className: "progress-fill", style: "width:" + coveragePct + "%" })
          ]),
          el("p", {
            className: "metrics-explainer",
            text:
              "التغطية تقيس نسبة الأسئلة المؤهلة التي حللتها مرة على الأقل، بينما الدقة تقيس نسبة الإجابات الصحيحة من محاولات التدريب المحتسبة (مستقلة عن نتائج الامتحانات)."
          })
        ])
      ])
    ]);
    root.appendChild(hero);

    // KPI Cards
    var ambCount = BANK.filter(function (q) { return q.status === "ambiguous"; }).length;
    var revCount = BANK.filter(function (q) { return q.status === "review"; }).length;
    var archCount = BANK.filter(function (q) { return q.status === "archived"; }).length;
    var kpis = el("section", { className: "kpi-grid", "aria-label": "إحصائيات البنك" }, [
      el("div", { className: "kpi-card" }, [
        el("span", { className: "kpi-label", text: "إجمالي عناصر البنك" }),
        el("span", { className: "kpi-value", text: String(BANK.length) }),
        el("span", { className: "kpi-sub", text: eligibleItems.length + " مؤهلاً للتقييم · " + ambCount + " ملتبسة · " + revCount + " مراجعة · " + archCount + " أرشيف" })
      ]),
      el("div", { className: "kpi-card" }, [
        el("span", { className: "kpi-label", text: "الأسئلة المحلولة" }),
        el("span", { className: "kpi-value", text: String(solvedEligibleCount) }),
        el("span", { className: "kpi-sub", text: "متبقٍ " + (eligibleItems.length - solvedEligibleCount) + " سؤالاً مؤهلاً" })
      ]),
      el("div", { className: "kpi-card" }, [
        el("span", { className: "kpi-label", text: "الأخطاء الحالية" }),
        el("span", { className: "kpi-value", text: String(state.progress.wrongIds.length) }),
        el("span", { className: "kpi-sub", text: "تُزال تلقائياً عند حلها صحيحاً" })
      ]),
      el("div", { className: "kpi-card" }, [
        el("span", { className: "kpi-label", text: "المحفوظات للمراجعة" }),
        el("span", { className: "kpi-value", text: String(state.progress.bookmarkedIds.length) }),
        el("span", { className: "kpi-sub", text: "أسئلة علّمتها للعودة إليها" })
      ])
    ]);
    root.appendChild(kpis);

    // 5 App Modes Quick Navigation
    var trapsCount = BANK.filter(isTrapOrAmbiguous).length;
    var modesSection = el("section", null, [
      el("div", { className: "section-heading" }, [
        el("h2", { text: "أوضاع الدراسة والتدريب" }),
        el("p", { text: "اختر الوضع الأنسب لمرحلة مراجعتك" })
      ]),
      el("div", { className: "modes-grid" }, [
        buildModeCard("التدريب الذكي", "تصحيح فوري وتفسيرات الكتاب وإدارة الأخطاء تلقائياً", ICONS.practice(), "", function () { navigate("practice"); }),
        buildModeCard("الامتحان المحاكي", "مؤقت تنازلي، خريطة أسئلة، ومنع تكرار صيغ السؤال", ICONS.clock(), "is-gold", function () { navigate("exam"); }),
        buildModeCard("الأخطاء والمحفوظات", "مركز مراجعة الأخطاء الحالية وغير المحلولة (" + state.progress.wrongIds.length + " خطأ)", ICONS.bookmark(false), "", function () { navigate("review"); }),
        buildModeCard("الفخاخ والملتبسات", "مراجعة " + trapsCount + " سؤالاً ملتبساً وفخاً امتحانياً قبل الاختبار", ICONS.warn(), "is-ambiguous", function () { navigate("traps"); }),
        buildModeCard("مستكشف البنك", "بحث عربي ذكي برقم الصفحة والنص مع الأرشيف", ICONS.search(), "", function () { navigate("explorer"); })
      ])
    ]);
    root.appendChild(modesSection);

    // 5 Study Sections Cards (Derived dynamically from BANK, excluding archived)
    var sectionsWrap = el("section", null, [
      el("div", { className: "section-heading" }, [
        el("h2", { text: "المحاور الدراسية الخمسة" }),
        el("p", { text: "انقر على أي محور لبدء جلسة تدريب مركزة عليه" })
      ]),
      el("div", { className: "sections-grid" }, STUDY_SECTIONS.map(function (secName, idx) {
        var secAll = BANK.filter(function (q) { return q.status !== "archived" && q.section === secName; });
        var secEligible = secAll.filter(isScoredVerified);
        var secSolved = secEligible.filter(function (q) {
          return state.progress.answeredIds.indexOf(q.id) !== -1;
        }).length;
        var pct = formatPercent(secSolved, secEligible.length);

        return el("article", { className: "section-card" }, [
          el("div", { className: "section-card-head" }, [
            el("span", { className: "section-num", text: String(idx + 1) }),
            el("h3", { className: "section-title", text: secName })
          ]),
          el("div", { className: "section-meta" }, [
            el("span", { text: secAll.length + " سؤالاً (" + secEligible.length + " مؤهل)" }),
            el("span", { text: pct + "% تغطية" })
          ]),
          el("div", { className: "progress-track" }, [
            el("div", { className: "progress-fill", style: "width:" + pct + "%" })
          ]),
          el("div", { className: "row-between" }, [
            el("span", {
              className: "badge badge-neutral",
              text: "محلول: " + secSolved + " / " + secEligible.length
            }),
            el("button", {
              type: "button",
              className: "btn btn-soft btn-sm",
              text: "تدرّب الآن",
              onClick: function () {
                var pool = BANK.filter(function (q) {
                  return q.status !== "archived" && q.includeInPractice && q.section === secName;
                });
                startPracticeSession(pool, {
                  title: "محور: " + secName,
                  shuffleQuestions: state.practicePrefs.shuffleQuestions,
                  shuffleOptions: state.practicePrefs.shuffleOptions
                });
              }
            })
          ])
        ]);
      }))
    ]);
    root.appendChild(sectionsWrap);

    // Last 5 Exam Results
    var recentExams = state.examHistory.slice(0, 5);
    var examsCard = el("section", { className: "card" }, [
      el("div", { className: "section-heading" }, [
        el("h2", { text: "آخر 5 نتائج امتحانية" }),
        el("p", { text: "سجل حقيقي لامتحاناتك المحاكية السابقة" })
      ])
    ]);

    if (recentExams.length === 0) {
      examsCard.appendChild(
        el("div", { className: "empty-state", style: "padding: 28px 16px;" }, [
          el("p", {
            style: "margin-bottom: 12px;",
            text: "لم تُجرِ أي امتحان محاكي بعد. جرّب اختبار جاهزيتك قبل الامتحان الحقيقي!"
          }),
          el("button", {
            type: "button",
            className: "btn btn-primary btn-sm",
            text: "ابدأ أول امتحان محاكي",
            onClick: function () { navigate("exam"); }
          })
        ])
      );
    } else {
      var list = el("div", { className: "exam-history-list" });
      recentExams.forEach(function (ex) {
        var pillClass = ex.score >= 80 ? "is-high" : ex.score >= 60 ? "is-mid" : "is-low";
        list.appendChild(
          el("div", { className: "exam-history-item" }, [
            el("div", null, [
              el("strong", {
                text: "امتحان من " + ex.total + " سؤالاً" + (ex.autoSubmitted ? " (تسليم تلقائي)" : "")
              }),
              el("div", {
                style: "font-size:0.82rem;color:var(--text-muted);margin-top:2px;",
                text:
                  formatDateArabic(ex.completedAt) +
                  " · صحيح: " + ex.correct +
                  " · خطأ: " + ex.wrong +
                  " · غير مجاب: " + ex.unanswered
              })
            ]),
            el("span", { className: "score-pill " + pillClass, text: ex.score + " / 100" })
          ])
        );
      });
      examsCard.appendChild(list);
    }
    root.appendChild(examsCard);

    return root;
  }

  function buildModeCard(title, desc, iconEl, iconMod, onClick) {
    return el("button", { type: "button", className: "mode-card", onClick: onClick }, [
      el("span", { className: "mode-card-icon" + (iconMod ? " " + iconMod : "") }, [iconEl]),
      el("h3", { text: title }),
      el("p", { text: desc })
    ]);
  }

  /* ------------------------------------------------------------------------
     10. Mode 1: Smart Practice (Setup, Active Question, Summary)
     ------------------------------------------------------------------------ */
  function renderPracticeView() {
    if (state.activePractice) {
      if (state.activePractice.completed) {
        return renderPracticeSummary(state.activePractice);
      }
      return renderActivePracticeSession(state.activePractice);
    }
    return renderPracticeSetup();
  }

  function renderPracticeSetup() {
    var prefs = state.practicePrefs;
    var matching = getPracticeMatchingQuestions(prefs);

    var card = el("section", { className: "card setup-card stack-lg" }, [
      el("div", null, [
        el("h1", { style: "margin:0 0 6px;font-size:1.35rem;", text: "إعداد جلسة التدريب الذكي" }),
        el("p", {
          style: "margin:0;color:var(--text-muted);font-size:0.92rem;",
          text: "خصّص المحاور والفلاتر، ثم ابدأ التدريب بتصحيح فوري وتفسيرات الكتاب."
        })
      ]),

      // Section Multi-Select
      el("div", { className: "setup-group" }, [
        el("div", { className: "setup-label" }, [
          el("span", { text: "المحاور الدراسية" }),
          el("button", {
            type: "button",
            className: "btn btn-ghost btn-sm",
            text: prefs.sections.length === 0 ? "الكل محدد" : "تحديد جميع المحاور",
            onClick: function () {
              prefs.sections = [];
              savePracticePrefs();
              render();
            }
          })
        ]),
        el("div", { className: "chip-grid" }, [
          el("button", {
            type: "button",
            className: "chip-toggle" + (prefs.sections.length === 0 ? " is-selected" : ""),
            text: "جميع المحاور (5)",
            onClick: function () {
              prefs.sections = [];
              savePracticePrefs();
              render();
            }
          })
        ].concat(
          STUDY_SECTIONS.map(function (sec) {
            var selected = prefs.sections.indexOf(sec) !== -1;
            return el("button", {
              type: "button",
              className: "chip-toggle" + (selected ? " is-selected" : ""),
              text: sec,
              onClick: function () {
                var idx = prefs.sections.indexOf(sec);
                if (idx === -1) {
                  prefs.sections.push(sec);
                } else {
                  prefs.sections.splice(idx, 1);
                }
                if (prefs.sections.length === STUDY_SECTIONS.length) {
                  prefs.sections = [];
                }
                savePracticePrefs();
                render();
              }
            });
          })
        ))
      ]),

      // Toggles
      el("div", { className: "setup-group" }, [
        el("div", { className: "setup-label", text: "خيارات المحتوى والترتيب" }),
        el("div", { className: "switches-grid" }, [
          buildSwitch(
            "تضمين الأسئلة المحوّلة",
            "المحوّلة من صح/خطأ وإكمال فراغ ومقالي",
            prefs.includeConverted,
            function (v) { prefs.includeConverted = v; savePracticePrefs(); render(); }
          ),
          buildSwitch(
            "تضمين الأسئلة الملتبسة",
            "تُعرض للتحليل دون احتسابها في الدقة أو الأخطاء",
            prefs.includeAmbiguous,
            function (v) { prefs.includeAmbiguous = v; savePracticePrefs(); render(); }
          ),
          buildSwitch(
            "تضمين بطاقات المراجعة",
            "بطاقة المراجعة Q064 للكتب السماوية",
            prefs.includeReview,
            function (v) { prefs.includeReview = v; savePracticePrefs(); render(); }
          ),
          buildSwitch(
            "الأسئلة غير المحلولة فقط",
            "استبعاد الأسئلة التي سبق لك الإجابة عنها",
            prefs.unsolvedOnly,
            function (v) { prefs.unsolvedOnly = v; savePracticePrefs(); render(); }
          ),
          buildSwitch(
            "خلط ترتيب الأسئلة",
            "عرض الأسئلة بترتيب عشوائي جديد",
            prefs.shuffleQuestions,
            function (v) { prefs.shuffleQuestions = v; savePracticePrefs(); render(); }
          ),
          buildSwitch(
            "خلط ترتيب الخيارات (عند السماح)",
            "يحترم تلقائياً الأسئلة ذات الخيارات المركبة كـ «أ + ب» و«جميع ما ذكر»",
            prefs.shuffleOptions,
            function (v) { prefs.shuffleOptions = v; savePracticePrefs(); render(); }
          )
        ])
      ]),

      // Match Preview & Launch
      el("div", { className: "match-summary-bar" }, [
        el("div", { className: "match-count" }, [
          "العدد الفعلي للأسئلة المطابقة: ",
          el("strong", { text: String(matching.length) }),
          " سؤالاً"
        ]),
        el("button", {
          type: "button",
          className: "btn btn-primary btn-lg",
          disabled: matching.length === 0,
          onClick: function () {
            startPracticeSession(matching, {
              title:
                prefs.sections.length === 1
                  ? "تدريب: " + prefs.sections[0]
                  : "جلسة تدريب ذكي",
              shuffleQuestions: prefs.shuffleQuestions,
              shuffleOptions: prefs.shuffleOptions
            });
          }
        }, [ICONS.play(), "ابدأ الجلسة الآن"])
      ])
    ]);

    return card;
  }

  function buildSwitch(title, desc, checked, onChange) {
    var input = el("input", {
      type: "checkbox",
      checked: checked,
      onChange: function (e) { onChange(!!e.target.checked); }
    });
    return el("label", { className: "switch-item" }, [
      el("span", { className: "switch-text" }, [
        el("span", { className: "switch-title", text: title }),
        el("span", { className: "switch-desc", text: desc })
      ]),
      input
    ]);
  }

  function renderActivePracticeSession(session) {
    var item = session.items[session.currentIndex];
    var q = BANK_BY_ID[item.id];
    var total = session.items.length;
    var pct = formatPercent(session.currentIndex + 1, total);

    var shell = el("div", { className: "session-shell" });

    // Top Progress Bar
    shell.appendChild(
      el("div", { className: "session-topbar" }, [
        el("div", { className: "row-wrap" }, [
          el("strong", { text: session.title }),
          el("span", {
            className: "badge badge-primary",
            text: "السؤال " + (session.currentIndex + 1) + " من " + total
          })
        ]),
        el("div", { className: "row-wrap" }, [
          el("button", {
            type: "button",
            className: "btn btn-ghost btn-sm",
            text: "إنهاء وعرض الملخص",
            onClick: function () {
              session.completed = true;
              saveActivePractice();
              render();
            }
          }),
          el("button", {
            type: "button",
            className: "btn btn-secondary btn-sm",
            text: "جلسة جديدة",
            onClick: function () {
              state.activePractice = null;
              saveActivePractice();
              render();
            }
          })
        ])
      ])
    );

    shell.appendChild(
      el("div", { className: "progress-track" }, [
        el("div", { className: "progress-fill", style: "width:" + pct + "%" })
      ])
    );

    // Main Question Card
    shell.appendChild(
      buildInteractiveQuestionCard(q, item, {
        mode: "practice",
        onSelectOption: function (origIdx) {
          if (q.status === "ambiguous") {
            if (item.revealed) return;
            item.selectedOriginalIndex = origIdx;
            saveActivePractice();
            render();
            return;
          }
          // Verified single_choice — lock after first click to prevent double recording
          if (item.answered) return;
          item.selectedOriginalIndex = origIdx;
          item.answered = true;
          item.isCorrect = q.correctIndices.indexOf(origIdx) !== -1;
          recordPracticeScoredAnswer(q, item.isCorrect);
          saveActivePractice();
          render();
        },
        onRevealAmbiguous: function () {
          item.revealed = true;
          saveActivePractice();
          render();
        },
        onRevealReviewCard: function () {
          item.revealed = true;
          saveActivePractice();
          render();
        },
        onRateReviewCard: function (statusVal) {
          item.reviewStatus = statusVal;
          item.revealed = true;
          state.progress.reviewCards[q.id] = statusVal;
          saveProgress();
          saveActivePractice();
          showToast(
            statusVal === "understood"
              ? "رائع! تم تعليم البطاقة بـ «فهمتها»"
              : "تم تعليم البطاقة بـ «أحتاج مراجعتها»"
          );
          render();
        }
      })
    );

    // Bottom Navigation
    var isFirst = session.currentIndex === 0;
    var isLast = session.currentIndex === total - 1;

    shell.appendChild(
      el("div", { className: "session-footer-nav" }, [
        el("button", {
          type: "button",
          className: "btn btn-secondary",
          disabled: isFirst,
          onClick: function () {
            if (session.currentIndex > 0) {
              session.currentIndex -= 1;
              saveActivePractice();
              render();
            }
          }
        }, [ICONS.arrowRight(), "السابق"]),

        el("span", { className: "kbd-hint" }, [
          "اختصارات: ",
          el("span", { className: "kbd", text: "1-4" }),
          " للاختيار · ",
          el("span", { className: "kbd", text: "←" }),
          " أو ",
          el("span", { className: "kbd", text: "Enter" }),
          " للتالي · ",
          el("span", { className: "kbd", text: "→" }),
          " للسابق"
        ]),

        el("button", {
          type: "button",
          className: "btn btn-primary",
          onClick: function () {
            if (!isLast) {
              session.currentIndex += 1;
            } else {
              session.completed = true;
            }
            saveActivePractice();
            render();
          }
        }, [isLast ? "عرض ملخص الجلسة" : "التالي", ICONS.arrowLeft()])
      ])
    );

    return shell;
  }

  function renderPracticeSummary(session) {
    var correct = 0;
    var wrong = 0;
    var unscored = 0;
    var wrongQuestions = [];

    session.items.forEach(function (it) {
      var q = BANK_BY_ID[it.id];
      if (!isScoredVerified(q)) {
        unscored += 1;
      } else if (it.answered) {
        if (it.isCorrect) {
          correct += 1;
        } else {
          wrong += 1;
          wrongQuestions.push(q);
        }
      } else {
        unscored += 1;
      }
    });

    var answeredScored = correct + wrong;
    var acc = answeredScored > 0 ? formatPercent(correct, answeredScored) : 0;
    var circleMod = answeredScored === 0 ? "" : acc >= 80 ? " is-high" : acc >= 60 ? " is-mid" : " is-low";

    var wrap = el("div", { className: "session-shell" }, [
      el("section", { className: "score-hero" }, [
        el("div", { className: "score-circle" + circleMod }, [
          el("span", { className: "score-number", text: answeredScored > 0 ? acc + "%" : "—" }),
          el("span", { className: "score-outof", text: "دقة الجلسة" })
        ]),
        el("h1", { style: "margin:0 0 6px;font-size:1.4rem;", text: "أحسنت! انتهت جلسة التدريب" }),
        el("p", {
          style: "margin:0;color:var(--text-muted);",
          text: session.title + " · إجمالي العناصر: " + session.items.length
        }),
        el("div", { className: "result-stats-row" }, [
          el("div", { className: "result-stat" }, [
            el("strong", { style: "color:var(--correct);", text: String(correct) }),
            el("span", { text: "إجابات صحيحة" })
          ]),
          el("div", { className: "result-stat" }, [
            el("strong", { style: "color:var(--wrong);", text: String(wrong) }),
            el("span", { text: "إجابات خاطئة" })
          ]),
          el("div", { className: "result-stat" }, [
            el("strong", { style: "color:var(--ambiguous);", text: String(unscored) }),
            el("span", { text: "عناصر غير محتسبة / متروكة" })
          ])
        ]),
        el("div", { className: "row-wrap", style: "justify-content:center;margin-top:22px;" }, [
          wrongQuestions.length > 0
            ? el("button", {
                type: "button",
                className: "btn btn-primary",
                text: "مراجعة أخطاء هذه الجلسة (" + wrongQuestions.length + ")",
                onClick: function () {
                  startPracticeSession(wrongQuestions, {
                    title: "مراجعة أخطاء الجلسة السابقة",
                    shuffleQuestions: false,
                    shuffleOptions: state.practicePrefs.shuffleOptions
                  });
                }
              })
            : null,
          el("button", {
            type: "button",
            className: "btn btn-secondary",
            text: "إعداد جلسة تدريب جديدة",
            onClick: function () {
              state.activePractice = null;
              saveActivePractice();
              render();
            }
          }),
          el("button", {
            type: "button",
            className: "btn btn-ghost",
            text: "العودة إلى الرئيسية",
            onClick: function () {
              state.activePractice = null;
              saveActivePractice();
              navigate("dashboard");
            }
          })
        ])
      ])
    ]);

    return wrap;
  }

  /* ------------------------------------------------------------------------
     Shared Interactive Question Card (Practice + Traps)
     ------------------------------------------------------------------------ */
  function buildInteractiveQuestionCard(q, item, handlers) {
    var card = el("article", { className: "question-card" });

    // Metadata Row
    var badges = [
      el("span", { className: "badge badge-primary", text: q.section }),
      el("span", { className: "q-id-tag", text: q.id })
    ];

    if (q.variant !== null && q.variant !== undefined) {
      badges.push(el("span", { className: "badge badge-gold", text: "صيغة امتحانية " + q.variant }));
    }
    if (isConvertedQuestion(q)) {
      badges.push(el("span", { className: "badge badge-neutral", text: q.category }));
    }
    if (q.status === "ambiguous") {
      badges.push(el("span", { className: "badge badge-ambiguous", text: "⚠ سؤال ملتبس — غير محسوب في العلامة" }));
    } else if (q.type === "review_card") {
      badges.push(el("span", { className: "badge badge-gold", text: "بطاقة مراجعة — غير محسوبة" }));
    } else if (isTrapOrAmbiguous(q)) {
      badges.push(el("span", { className: "badge badge-ambiguous", text: "⚡ فخ امتحاني شائع" }));
    }

    var bookmarked = isBookmarked(q.id);
    card.appendChild(
      el("div", { className: "q-meta-row" }, [
        el("div", { className: "q-badges" }, badges),
        el("button", {
          type: "button",
          className: "bookmark-btn" + (bookmarked ? " is-active" : ""),
          "aria-pressed": bookmarked ? "true" : "false",
          onClick: function () {
            toggleBookmark(q.id);
            render();
          }
        }, [ICONS.bookmark(bookmarked), bookmarked ? "محفوظ" : "حفظ"])
      ])
    );

    // Question Stem (Verbatim from QUIZ_DATA)
    card.appendChild(el("h2", { className: "question-text", text: q.question }));

    // Case A: Review Card (Q064)
    if (q.type === "review_card") {
      var revBox = el("div", { className: "review-card-box" });
      if (!item.revealed) {
        revBox.appendChild(
          el("p", {
            style: "margin:0;color:var(--text-secondary);font-size:0.94rem;",
            text: "هذه بطاقة مراجعة تعليمية سريعة بدون خيارات ولا تدخل في حساب العلامة. حاول استحضار الإجابة ثم اكشفها."
          })
        );
        revBox.appendChild(
          el("div", null, [
            el("button", {
              type: "button",
              className: "btn btn-primary",
              onClick: handlers.onRevealReviewCard
            }, [ICONS.eye(), "إظهار الإجابة (Space)"])
          ])
        );
      } else {
        revBox.appendChild(
          el("div", { className: "review-answer-panel", text: q.explanation || q.answerSummary })
        );
        var metaBits = [];
        if (q.page && q.page.trim()) {
          metaBits.push(el("span", { className: "badge badge-neutral", text: "المرجع: " + q.page }));
        }
        if (item.reviewStatus) {
          metaBits.push(
            el("span", {
              className: "badge " + (item.reviewStatus === "understood" ? "badge-correct" : "badge-ambiguous"),
              text: item.reviewStatus === "understood" ? "✓ تم تعليمها: فهمتها" : "↺ تحتاج مراجعة"
            })
          );
        }
        if (metaBits.length > 0) {
          revBox.appendChild(el("div", { className: "row-wrap" }, metaBits));
        }
        revBox.appendChild(
          el("div", { className: "row-wrap" }, [
            el("button", {
              type: "button",
              className: "btn btn-primary btn-sm",
              text: "✓ فهمتها",
              onClick: function () { handlers.onRateReviewCard("understood"); }
            }),
            el("button", {
              type: "button",
              className: "btn btn-gold btn-sm",
              text: "↺ أحتاج مراجعتها",
              onClick: function () { handlers.onRateReviewCard("needs_review"); }
            })
          ])
        );
      }
      card.appendChild(revBox);
      return card;
    }

    // Case B & C: Single Choice (Verified or Ambiguous)
    var order = item.optionOrder || buildOptionOrder(q, false);
    var shuffled = isOrderShuffled(order);
    var optsList = el("div", { className: "options-list", role: "group", "aria-label": "خيارات الإجابة" });

    order.forEach(function (origIdx, displayPos) {
      var optText = q.options[origIdx];
      var cls = "option-btn";
      var statusTagText = "";
      var disabled = false;

      if (q.status === "ambiguous") {
        disabled = !!item.revealed;
        if (item.revealed) {
          if (q.expectedIndices.indexOf(origIdx) !== -1) {
            cls += " is-expected";
            statusTagText = "الإجابة المرجحة";
          } else if (item.selectedOriginalIndex === origIdx) {
            cls += " is-selected";
            statusTagText = "اختيارك";
          }
        } else if (item.selectedOriginalIndex === origIdx) {
          cls += " is-selected";
        }
      } else {
        // Verified question
        disabled = !!item.answered;
        if (item.answered) {
          var isRightOpt = q.correctIndices.indexOf(origIdx) !== -1;
          var isUserPick = item.selectedOriginalIndex === origIdx;
          if (isRightOpt) {
            cls += " is-correct";
            statusTagText = isUserPick ? "✓ إجابتك الصحيحة" : "✓ الإجابة الصحيحة";
          } else if (isUserPick) {
            cls += " is-wrong";
            statusTagText = "✗ اختيارك";
          }
        }
      }

      optsList.appendChild(
        el("button", {
          type: "button",
          className: cls,
          disabled: disabled,
          onClick: function () { handlers.onSelectOption(origIdx); }
        }, [
          el("span", { className: "option-letter", text: ARABIC_LETTERS[displayPos] || String(displayPos + 1) }),
          el("span", { className: "option-text", text: optText }),
          statusTagText ? el("span", { className: "option-status-tag", text: statusTagText }) : null
        ])
      );
    });
    card.appendChild(optsList);

    // Ambiguous reveal button before revealing
    if (q.status === "ambiguous" && !item.revealed) {
      card.appendChild(
        el("div", { className: "row-between" }, [
          el("span", {
            style: "font-size:0.86rem;color:var(--text-muted);",
            text: "اختر إجابة للتفكير (اختياري)، ثم اكشف التحليل الأكاديمي والإجابة المرجحة."
          }),
          el("button", {
            type: "button",
            className: "btn btn-gold",
            onClick: handlers.onRevealAmbiguous
          }, [ICONS.eye(), "كشف التحليل والإجابة المرجحة"])
        ])
      );
    }

    // Feedback Box (Verified answered OR Ambiguous revealed)
    if (q.status !== "ambiguous" && item.answered) {
      card.appendChild(buildVerifiedFeedbackBox(q, order, item.isCorrect, shuffled));
    } else if (q.status === "ambiguous" && item.revealed) {
      card.appendChild(buildAmbiguousFeedbackBox(q, order, shuffled));
    }

    return card;
  }

  function buildVerifiedFeedbackBox(q, optionOrder, isCorrect, wasShuffled) {
    var box = el("div", { className: "feedback-box " + (isCorrect ? "is-correct" : "is-wrong") });

    box.appendChild(
      el("div", { className: "feedback-headline" }, [
        el("span", { text: isCorrect ? "✓ إجابة صحيحة — أحسنت!" : "✗ إجابة غير صحيحة — أُضيف إلى قائمة الأخطاء للمراجعة" }),
        q.page && q.page.trim()
          ? el("span", { className: "badge badge-neutral", text: "مرجع الكتاب: " + q.page })
          : null
      ])
    );

    // Display the correct option text clearly with its current displayed letter
    var correctLines = q.correctIndices.map(function (ci) {
      var displayPos = optionOrder.indexOf(ci);
      var dispLetter = displayPos !== -1 ? (ARABIC_LETTERS[displayPos] || "") + ". " : "";
      return dispLetter + q.options[ci];
    });
    box.appendChild(
      el("div", { className: "feedback-answer-line" }, [
        el("strong", { text: "الإجابة الصحيحة: " }),
        correctLines.join(" / ")
      ])
    );

    if (wasShuffled) {
      box.appendChild(
        el("p", {
          className: "shuffle-note",
          text: "تنبيه: تم خلط ترتيب الخيارات في هذه الجلسة؛ أي حروف (أ، ب، ج، د) واردة داخل ملاحظات المصدر أدناه تشير إلى الترتيب الأصلي في البنك."
        })
      );
    }

    if (q.explanation && q.explanation.trim()) {
      box.appendChild(el("p", { className: "feedback-explanation", text: q.explanation }));
    }

    // Audit status
    if (q.auditStatus && q.auditStatus.trim()) {
      box.appendChild(
        el("div", { className: "feedback-meta-row" }, [
          el("span", { className: "badge badge-neutral", text: "حالة التدقيق: " + q.auditStatus })
        ])
      );
    }

    // Expandable auditNote
    if (q.auditNote && q.auditNote.trim()) {
      box.appendChild(buildAuditNoteDetails(q.auditNote));
    }

    return box;
  }

  function buildAmbiguousFeedbackBox(q, optionOrder, wasShuffled) {
    var box = el("div", { className: "feedback-box is-ambiguous" });

    box.appendChild(
      el("div", { className: "feedback-headline" }, [
        el("span", { text: "⚠ تحليل سؤال ملتبس — غير محسوب في العلامة ولا يُضاف للأخطاء" }),
        q.page && q.page.trim()
          ? el("span", { className: "badge badge-neutral", text: "مرجع الكتاب: " + q.page })
          : null
      ])
    );

    if (Array.isArray(q.expectedIndices) && q.expectedIndices.length > 0) {
      var expLines = q.expectedIndices.map(function (ei) {
        var displayPos = optionOrder.indexOf(ei);
        var dispLetter = displayPos !== -1 ? (ARABIC_LETTERS[displayPos] || "") + ". " : "";
        return dispLetter + q.options[ei];
      });
      box.appendChild(
        el("div", { className: "feedback-answer-line" }, [
          el("strong", { text: "الإجابة المرجحة امتحانيًا (وليست قطعية): " }),
          expLines.join(" / ")
        ])
      );
    }

    if (wasShuffled) {
      box.appendChild(
        el("p", {
          className: "shuffle-note",
          text: "تنبيه: الحروف الواردة داخل التفسير وملاحظات التدقيق تشير إلى الترتيب الأصلي للخيارات في المصدر."
        })
      );
    }

    if (q.explanation && q.explanation.trim()) {
      box.appendChild(el("p", { className: "feedback-explanation", text: q.explanation }));
    }

    if (q.auditStatus && q.auditStatus.trim()) {
      box.appendChild(
        el("div", { className: "feedback-meta-row" }, [
          el("span", { className: "badge badge-ambiguous", text: "حالة التدقيق: " + q.auditStatus })
        ])
      );
    }

    if (q.auditNote && q.auditNote.trim()) {
      box.appendChild(buildAuditNoteDetails(q.auditNote, true));
    }

    return box;
  }

  function buildAuditNoteDetails(noteText, openByDefault) {
    var details = el("details", { className: "audit-details", open: !!openByDefault }, [
      el("summary", { text: "ملاحظات سجل التدقيق الأكاديمي" }),
      el("div", { className: "audit-details-body", text: noteText })
    ]);
    return details;
  }

  /* ------------------------------------------------------------------------
     11. Mode 2: Mock Exam (Setup, Active Exam, Results & Review)
     ------------------------------------------------------------------------ */
  function renderExamView() {
    if (state.activeExam && !state.activeExam.submitted) {
      return renderActiveExam(state.activeExam);
    }
    if (state.lastExamResult) {
      return renderExamResults(state.lastExamResult);
    }
    return renderExamSetup();
  }

  function renderExamSetup() {
    var prefs = state.examPrefs;
    var availablePool = getExamEligibleUniquePool(prefs);
    var actualCount =
      prefs.count === "all"
        ? availablePool.length
        : Math.min(Number(prefs.count) || availablePool.length, availablePool.length);

    var counts = [
      { value: 20, label: "20 سؤالاً" },
      { value: 40, label: "40 سؤالاً" },
      { value: 60, label: "60 سؤالاً" },
      { value: "all", label: "الكل (" + availablePool.length + ")" }
    ];

    var durations = [
      { value: 20, label: "20 دقيقة" },
      { value: 40, label: "40 دقيقة" },
      { value: 60, label: "60 دقيقة" },
      { value: 90, label: "90 دقيقة" },
      { value: 0, label: "دون مؤقت" }
    ];

    return el("section", { className: "card setup-card stack-lg" }, [
      el("div", null, [
        el("h1", { style: "margin:0 0 6px;font-size:1.35rem;", text: "إعداد الامتحان المحاكي" }),
        el("p", {
          style: "margin:0;color:var(--text-muted);font-size:0.92rem;",
          text:
            "يدخل الامتحان فقط الأسئلة المؤهلة والمعتمدة (verified · scored)، مع اختيار صيغة واحدة عشوائياً لكل سؤال مصدري لمنع أي تكرار."
        })
      ]),

      // Sections
      el("div", { className: "setup-group" }, [
        el("div", { className: "setup-label" }, [
          el("span", { text: "المحاور المشمولة في الامتحان" }),
          el("button", {
            type: "button",
            className: "btn btn-ghost btn-sm",
            text: prefs.sections.length === 0 ? "الكل محدد" : "تحديد الكل",
            onClick: function () { prefs.sections = []; saveExamPrefs(); render(); }
          })
        ]),
        el("div", { className: "chip-grid" }, [
          el("button", {
            type: "button",
            className: "chip-toggle" + (prefs.sections.length === 0 ? " is-selected" : ""),
            text: "جميع المحاور",
            onClick: function () { prefs.sections = []; saveExamPrefs(); render(); }
          })
        ].concat(
          STUDY_SECTIONS.map(function (sec) {
            var sel = prefs.sections.indexOf(sec) !== -1;
            return el("button", {
              type: "button",
              className: "chip-toggle" + (sel ? " is-selected" : ""),
              text: sec,
              onClick: function () {
                var idx = prefs.sections.indexOf(sec);
                if (idx === -1) prefs.sections.push(sec);
                else prefs.sections.splice(idx, 1);
                if (prefs.sections.length === STUDY_SECTIONS.length) prefs.sections = [];
                saveExamPrefs();
                render();
              }
            });
          })
        ))
      ]),

      // Question Count
      el("div", { className: "setup-group" }, [
        el("div", { className: "setup-label", text: "عدد أسئلة الامتحان" }),
        el("div", { className: "chip-grid" }, counts.map(function (c) {
          return el("button", {
            type: "button",
            className: "chip-toggle" + (prefs.count === c.value ? " is-selected" : ""),
            text: c.label,
            onClick: function () { prefs.count = c.value; saveExamPrefs(); render(); }
          });
        }))
      ]),

      // Duration
      el("div", { className: "setup-group" }, [
        el("div", { className: "setup-label", text: "مدة الامتحان" }),
        el("div", { className: "chip-grid" }, durations.map(function (d) {
          return el("button", {
            type: "button",
            className: "chip-toggle" + (prefs.durationMinutes === d.value ? " is-selected" : ""),
            text: d.label,
            onClick: function () { prefs.durationMinutes = d.value; saveExamPrefs(); render(); }
          });
        }))
      ]),

      // Options switches
      el("div", { className: "switches-grid" }, [
        buildSwitch(
          "تضمين الأسئلة المحوّلة",
          "إدخال أسئلة الصح/الخطأ والفراغ والمقالي المحوّلة المؤهلة",
          prefs.includeConverted,
          function (v) { prefs.includeConverted = v; saveExamPrefs(); render(); }
        ),
        buildSwitch(
          "خلط ترتيب الأسئلة",
          "توزيع الأسئلة عشوائياً في كل امتحان",
          prefs.shuffleQuestions,
          function (v) { prefs.shuffleQuestions = v; saveExamPrefs(); render(); }
        ),
        buildSwitch(
          "خلط ترتيب الخيارات (عند السماح)",
          "يحافظ تلقائياً على ترتيب الخيارات المركبة",
          prefs.shuffleOptions,
          function (v) { prefs.shuffleOptions = v; saveExamPrefs(); render(); }
        )
      ]),

      // Summary & Start
      el("div", { className: "match-summary-bar" }, [
        el("div", { className: "match-count" }, [
          "سيبدأ الامتحان بـ ",
          el("strong", { text: String(actualCount) }),
          " سؤالاً مؤهلاً (المتاح الفريد دون تكرار الصيغ: " + availablePool.length + ")"
        ]),
        el("button", {
          type: "button",
          className: "btn btn-primary btn-lg",
          disabled: actualCount === 0,
          onClick: startMockExam
        }, [ICONS.clock(), "بدء الامتحان المحاكي"])
      ])
    ]);
  }

  function renderActiveExam(exam) {
    var item = exam.items[exam.currentIndex];
    var q = BANK_BY_ID[item.id];
    var total = exam.items.length;
    var answeredCount = exam.items.filter(function (i) { return i.selectedOriginalIndex !== null; }).length;
    var flaggedCount = exam.items.filter(function (i) { return i.flagged; }).length;

    var remSec = exam.endTime ? Math.max(0, Math.ceil((exam.endTime - Date.now()) / 1000)) : null;

    var container = el("div", { className: "stack-md" });

    // Top Exam Bar
    container.appendChild(
      el("div", { className: "session-topbar" }, [
        el("div", { className: "row-wrap" }, [
          exam.endTime
            ? el("span", {
                className: "exam-timer" + (remSec <= 300 ? " is-warning" : "")
              }, [
                ICONS.clock(),
                el("span", { id: "exam-timer-display", text: formatDurationMMSS(remSec) })
              ])
            : el("span", { className: "badge badge-neutral", text: "امتحان دون مؤقت" }),
          el("span", {
            className: "badge badge-primary",
            text: "المجاب عنها: " + answeredCount + " / " + total
          }),
          flaggedCount > 0
            ? el("span", { className: "badge badge-ambiguous", text: "للمراجعة: " + flaggedCount })
            : null
        ]),
        el("button", {
          type: "button",
          className: "btn btn-danger btn-sm",
          text: "إنهاء وتسليم الامتحان",
          onClick: function () { confirmSubmitExam(exam); }
        })
      ])
    );

    // Main Split Layout: Question Card + Question Navigator
    var questionPanel = el("div", { className: "stack-md" });

    var badges = [
      el("span", { className: "badge badge-primary", text: q.section }),
      el("span", { className: "badge badge-neutral", text: "سؤال " + (exam.currentIndex + 1) + " من " + total }),
      el("span", { className: "q-id-tag", text: q.id })
    ];
    if (q.variant !== null && q.variant !== undefined) {
      badges.push(el("span", { className: "badge badge-gold", text: "صيغة " + q.variant }));
    }

    var qCard = el("article", { className: "question-card" }, [
      el("div", { className: "q-meta-row" }, [
        el("div", { className: "q-badges" }, badges),
        el("button", {
          type: "button",
          className: "flag-btn" + (item.flagged ? " is-active" : ""),
          "aria-pressed": item.flagged ? "true" : "false",
          onClick: function () {
            item.flagged = !item.flagged;
            saveActiveExam();
            render();
          }
        }, [ICONS.flag(item.flagged), item.flagged ? "معلّم للمراجعة" : "تعليم للمراجعة"])
      ]),
      el("h2", { className: "question-text", text: q.question })
    ]);

    // Options (no feedback revealed until submit!)
    var optsList = el("div", { className: "options-list", role: "radiogroup", "aria-label": "خيارات السؤال" });
    item.optionOrder.forEach(function (origIdx, pos) {
      var selected = item.selectedOriginalIndex === origIdx;
      optsList.appendChild(
        el("button", {
          type: "button",
          className: "option-btn" + (selected ? " is-selected" : ""),
          role: "radio",
          "aria-checked": selected ? "true" : "false",
          onClick: function () {
            item.selectedOriginalIndex = origIdx;
            saveActiveExam();
            render();
          }
        }, [
          el("span", { className: "option-letter", text: ARABIC_LETTERS[pos] || String(pos + 1) }),
          el("span", { className: "option-text", text: q.options[origIdx] }),
          selected ? el("span", { className: "option-status-tag", style: "background:var(--primary);color:var(--on-primary);", text: "مُختار" }) : null
        ])
      );
    });
    qCard.appendChild(optsList);
    questionPanel.appendChild(qCard);

    // Exam Prev / Next Bar
    var isFirst = exam.currentIndex === 0;
    var isLast = exam.currentIndex === total - 1;
    questionPanel.appendChild(
      el("div", { className: "session-footer-nav" }, [
        el("button", {
          type: "button",
          className: "btn btn-secondary",
          disabled: isFirst,
          onClick: function () {
            if (exam.currentIndex > 0) {
              exam.currentIndex -= 1;
              saveActiveExam();
              render();
            }
          }
        }, [ICONS.arrowRight(), "السابق"]),

        el("button", {
          type: "button",
          className: isLast ? "btn btn-danger" : "btn btn-primary",
          onClick: function () {
            if (!isLast) {
              exam.currentIndex += 1;
              saveActiveExam();
              render();
            } else {
              confirmSubmitExam(exam);
            }
          }
        }, [isLast ? "تسليم الامتحان" : "التالي", isLast ? null : ICONS.arrowLeft()])
      ])
    );

    // Question Navigator Panel
    var navPanel = el("aside", { className: "navigator-panel", "aria-label": "خريطة تنقل الأسئلة" }, [
      el("div", { className: "row-between", style: "margin-bottom:12px;" }, [
        el("strong", { text: "خريطة الأسئلة" }),
        el("span", { style: "font-size:0.8rem;color:var(--text-muted);", text: answeredCount + "/" + total })
      ]),
      el("div", { className: "navigator-grid" }, exam.items.map(function (it, idx) {
        var cls = "nav-cell";
        if (idx === exam.currentIndex) cls += " is-current";
        else if (it.selectedOriginalIndex !== null) cls += " is-answered";
        if (it.flagged) cls += " is-flagged";
        return el("button", {
          type: "button",
          className: cls,
          text: String(idx + 1),
          "aria-label":
            "السؤال " + (idx + 1) +
            (it.selectedOriginalIndex !== null ? " (مجاب)" : " (غير مجاب)") +
            (it.flagged ? " (معلّم للمراجعة)" : ""),
          onClick: function () {
            exam.currentIndex = idx;
            saveActiveExam();
            render();
          }
        });
      })),
      el("div", { className: "nav-legend" }, [
        el("span", null, [el("span", { className: "legend-dot", style: "background:var(--primary);" }), "الحالي"]),
        el("span", null, [el("span", { className: "legend-dot", style: "background:var(--primary-soft-strong);border:1px solid var(--primary);" }), "مجاب"]),
        el("span", null, [el("span", { className: "legend-dot", style: "background:var(--bg);border:1px solid var(--border-strong);" }), "غير مجاب"]),
        el("span", null, [el("span", { className: "legend-dot", style: "background:var(--ambiguous);border-radius:50%;" }), "للمراجعة"])
      ])
    ]);

    container.appendChild(el("div", { className: "exam-layout" }, [questionPanel, navPanel]));
    return container;
  }

  function confirmSubmitExam(exam) {
    var unanswered = exam.items.filter(function (i) { return i.selectedOriginalIndex === null; }).length;
    var flagged = exam.items.filter(function (i) { return i.flagged; }).length;

    var msgParts = [
      el("p", { style: "margin:0;", text: "هل أنت متأكد من إنهاء الامتحان وتسليم إجاباتك الآن؟" })
    ];

    if (unanswered > 0) {
      msgParts.push(
        el("div", { className: "feedback-box is-wrong", style: "padding:12px 14px;" }, [
          el("strong", {
            style: "color:var(--wrong);",
            text: "تنبيه: لديك " + unanswered + " سؤالاً غير مجاب عنه (تُحسب ضمن المقام الكلي للعلامة)."
          })
        ])
      );
    } else {
      msgParts.push(
        el("div", { className: "feedback-box is-correct", style: "padding:12px 14px;" }, [
          el("strong", { style: "color:var(--correct);", text: "✓ لقد أجبت عن جميع أسئلة الامتحان (" + exam.items.length + " سؤالاً)." })
        ])
      );
    }

    if (flagged > 0) {
      msgParts.push(
        el("p", {
          style: "margin:0;color:var(--ambiguous);font-size:0.88rem;font-weight:600;",
          text: "ملاحظة: لديك " + flagged + " سؤالاً معلّماً للمراجعة."
        })
      );
    }

    openModal("تأكيد تسليم الامتحان", msgParts, [
      el("button", {
        type: "button",
        className: "btn btn-secondary",
        text: "العودة للامتحان",
        onClick: closeModal
      }),
      el("button", {
        type: "button",
        className: "btn btn-danger",
        text: "تسليم الامتحان الآن",
        onClick: function () {
          closeModal();
          submitExam(false);
        }
      })
    ]);
  }

  function renderExamResults(res) {
    var circleMod = res.score >= 80 ? " is-high" : res.score >= 60 ? " is-mid" : " is-low";

    var wrap = el("div", { className: "stack-lg" });

    // Score Hero
    wrap.appendChild(
      el("section", { className: "score-hero" }, [
        el("div", { className: "score-circle" + circleMod }, [
          el("span", { className: "score-number", text: String(res.score) }),
          el("span", { className: "score-outof", text: "من 100" })
        ]),
        el("h1", {
          style: "margin:0 0 6px;font-size:1.45rem;",
          text: res.score >= 85 ? "ممتاز! جاهزية عالية للامتحان" : res.score >= 65 ? "أداء جيد جداً — راجع أخطاءك للتميّز" : "تحتاج لمراجعة إضافية قبل الامتحان"
        }),
        el("p", {
          style: "margin:0;color:var(--text-muted);font-size:0.9rem;",
          text:
            "المعادلة: (" + res.correct + " صحيح ÷ " + res.total + " إجمالي الأسئلة المؤهلة) × 100" +
            (res.autoSubmitted ? " · تم التسليم تلقائياً لانتهاء الوقت" : "")
        }),
        el("div", { className: "result-stats-row" }, [
          el("div", { className: "result-stat" }, [
            el("strong", { style: "color:var(--correct);", text: String(res.correct) }),
            el("span", { text: "صحيح" })
          ]),
          el("div", { className: "result-stat" }, [
            el("strong", { style: "color:var(--wrong);", text: String(res.wrong) }),
            el("span", { text: "خطأ" })
          ]),
          el("div", { className: "result-stat" }, [
            el("strong", { style: "color:var(--ambiguous);", text: String(res.unanswered) }),
            el("span", { text: "غير مجاب عنه" })
          ])
        ]),
        el("div", { className: "row-wrap", style: "justify-content:center;margin-top:22px;" }, [
          res.wrongIds.length > 0
            ? el("button", {
                type: "button",
                className: "btn btn-primary",
                text: "راجع أخطاء هذا الامتحان (" + res.wrongIds.length + ")",
                onClick: function () {
                  var qs = res.wrongIds.map(function (id) { return BANK_BY_ID[id]; }).filter(Boolean);
                  startPracticeSession(qs, {
                    title: "مراجعة أخطاء الامتحان المحاكي",
                    shuffleQuestions: false,
                    shuffleOptions: state.practicePrefs.shuffleOptions
                  });
                }
              })
            : null,
          el("button", {
            type: "button",
            className: "btn btn-secondary",
            text: "بدء امتحان جديد",
            onClick: function () {
              state.lastExamResult = null;
              render();
            }
          }),
          el("button", {
            type: "button",
            className: "btn btn-ghost",
            text: "العودة للرئيسية",
            onClick: function () {
              state.lastExamResult = null;
              navigate("dashboard");
            }
          })
        ])
      ])
    );

    // Per-Section Success Breakdown
    wrap.appendChild(
      el("section", { className: "card stack-md" }, [
        el("div", { className: "section-heading", style: "margin-bottom:4px;" }, [
          el("h2", { text: "نسبة النجاح لكل محور" }),
          el("p", { text: "تساعدك على تحديد المحاور التي تحتاج تركيزاً إضافياً" })
        ]),
        el("div", { className: "stack-sm" }, res.sectionBreakdown.map(function (sb) {
          var pct = formatPercent(sb.correct, sb.total);
          return el("div", { className: "stack-sm", style: "gap:6px;" }, [
            el("div", { className: "row-between" }, [
              el("strong", { style: "font-size:0.94rem;", text: sb.section }),
              el("span", {
                className: "badge " + (pct >= 80 ? "badge-correct" : pct >= 60 ? "badge-ambiguous" : "badge-wrong"),
                text: pct + "% (" + sb.correct + " / " + sb.total + ")"
              })
            ]),
            el("div", { className: "progress-track" }, [
              el("div", { className: "progress-fill", style: "width:" + pct + "%" })
            ])
          ]);
        }))
      ])
    );

    // Detailed Question Review
    var filters = [
      { id: "all", label: "الكل (" + res.items.length + ")" },
      { id: "wrong", label: "الخاطئة (" + res.wrong + ")" },
      { id: "unanswered", label: "غير المجاب عنها (" + res.unanswered + ")" },
      { id: "flagged", label: "المعلّمة للمراجعة (" + res.items.filter(function (i) { return i.flagged; }).length + ")" }
    ];

    var filteredReview = res.items.filter(function (it) {
      if (state.examReviewFilter === "wrong") return it.result === "wrong";
      if (state.examReviewFilter === "unanswered") return it.result === "unanswered";
      if (state.examReviewFilter === "flagged") return it.flagged;
      return true;
    });

    var reviewSection = el("section", { className: "stack-md" }, [
      el("div", { className: "row-between" }, [
        el("h2", { style: "margin:0;font-size:1.15rem;", text: "مراجعة الإجابات والتفسيرات" }),
        el("div", { className: "chip-grid" }, filters.map(function (f) {
          return el("button", {
            type: "button",
            className: "chip-toggle" + (state.examReviewFilter === f.id ? " is-selected" : ""),
            text: f.label,
            onClick: function () { state.examReviewFilter = f.id; render(); }
          });
        }))
      ])
    ]);

    if (filteredReview.length === 0) {
      reviewSection.appendChild(
        el("div", { className: "empty-state", style: "padding:24px;" }, [
          el("p", { style: "margin:0;", text: "لا توجد أسئلة ضمن هذا الفلتر." })
        ])
      );
    } else {
      var list = el("div", { className: "explorer-list" });
      filteredReview.forEach(function (it) {
        var q = BANK_BY_ID[it.id];
        var wasShuffled = isOrderShuffled(it.optionOrder);
        var statusBadge =
          it.result === "correct"
            ? el("span", { className: "badge badge-correct", text: "✓ صحيح" })
            : it.result === "wrong"
              ? el("span", { className: "badge badge-wrong", text: "✗ خطأ" })
              : el("span", { className: "badge badge-ambiguous", text: "○ غير مجاب عنه" });

        var card = el("article", { className: "explorer-card" }, [
          el("div", { className: "q-meta-row" }, [
            el("div", { className: "q-badges" }, [
              statusBadge,
              el("span", { className: "badge badge-primary", text: q.section }),
              el("span", { className: "q-id-tag", text: q.id }),
              q.page && q.page.trim() ? el("span", { className: "badge badge-neutral", text: q.page }) : null,
              it.flagged ? el("span", { className: "badge badge-gold", text: "معلّم للمراجعة" }) : null
            ])
          ]),
          el("p", { className: "explorer-q-text", text: q.question }),
          el("ul", { className: "explorer-options" }, it.optionOrder.map(function (origIdx, pos) {
            var isRight = q.correctIndices.indexOf(origIdx) !== -1;
            var isUser = it.selectedOriginalIndex === origIdx;
            var cls = "explorer-opt";
            if (isRight) cls += " is-correct";
            else if (isUser) cls += " is-wrong";
            var suffix = isRight ? " ✓" : isUser ? " (اختيارك ✗)" : "";
            return el("li", { className: cls }, [
              el("strong", { text: (ARABIC_LETTERS[pos] || pos + 1) + "." }),
              el("span", { text: q.options[origIdx] + suffix })
            ]);
          })),
          wasShuffled
            ? el("p", { className: "shuffle-note", text: "ملاحظة: خُلِطت الخيارات أثناء الامتحان؛ الحروف في التفسير تشير للترتيب الأصلي." })
            : null,
          q.explanation && q.explanation.trim()
            ? el("p", { className: "feedback-explanation", style: "font-size:0.9rem;", text: "التفسير: " + q.explanation })
            : null,
          q.auditNote && q.auditNote.trim() ? buildAuditNoteDetails(q.auditNote) : null
        ]);
        list.appendChild(card);
      });
      reviewSection.appendChild(list);
    }

    wrap.appendChild(reviewSection);
    return wrap;
  }

  /* ------------------------------------------------------------------------
     12. Mode 3: Mistakes & Bookmarks (Review Center)
     ------------------------------------------------------------------------ */
  function renderReviewView() {
    var wrongList = state.progress.wrongIds
      .map(function (id) { return BANK_BY_ID[id]; })
      .filter(function (q) { return q && q.status !== "archived"; });

    var bookmarkedList = state.progress.bookmarkedIds
      .map(function (id) { return BANK_BY_ID[id]; })
      .filter(function (q) { return q && q.status !== "archived"; });

    var unsolvedList = BANK.filter(function (q) {
      return isScoredVerified(q) && state.progress.answeredIds.indexOf(q.id) === -1;
    });

    var lastExamWrongList = state.progress.lastExamWrongIds
      .map(function (id) { return BANK_BY_ID[id]; })
      .filter(function (q) { return q && q.status !== "archived"; });

    var tabs = [
      { id: "wrong", label: "الأخطاء الحالية", items: wrongList, emptyTitle: "لا توجد أخطاء حالية!", emptyDesc: "رائع! إما أنك أتقنت جميع الأسئلة التي أجبت عنها أو لم تقع في أخطاء بعد." },
      { id: "bookmarked", label: "المحفوظات", items: bookmarkedList, emptyTitle: "قائمة المحفوظات فارغة", emptyDesc: "استخدم زر «حفظ» على أي سؤال مهم للعودة إليه بسرعة قبل الامتحان." },
      { id: "unsolved", label: "الأسئلة غير المحلولة", items: unsolvedList, emptyTitle: "أتممت جميع الأسئلة المؤهلة!", emptyDesc: "أنجزت 100% من تغطية الأسئلة المؤهلة في البنك. يمكنك الآن إجراء امتحان محاكي." },
      { id: "lastExam", label: "أخطاء آخر امتحان", items: lastExamWrongList, emptyTitle: "لا توجد أخطاء مسجلة من آخر امتحان", emptyDesc: "عندما تنهي امتحاناً محاكياً وتوجد به أخطاء أو أسئلة متروكة ستظهر هنا فوراً." }
    ];

    var currentTab = tabs.filter(function (t) { return t.id === state.reviewTab; })[0] || tabs[0];
    var filtered = currentTab.items.filter(function (q) {
      return state.reviewSectionFilter === "all" || q.section === state.reviewSectionFilter;
    });

    var wrap = el("div", { className: "stack-lg" }, [
      el("div", null, [
        el("h1", { style: "margin:0 0 6px;font-size:1.35rem;", text: "مركز الأخطاء والمحفوظات" }),
        el("p", {
          style: "margin:0;color:var(--text-muted);font-size:0.92rem;",
          text: "راجع نقاط الضعف والأسئلة التي حفظتها أو لم تحلها بعد، وابدأ جلسة تدريب مركزة بنقرة واحدة."
        })
      ]),

      // Tabs
      el("div", { className: "tabs-bar", role: "tablist" }, tabs.map(function (t) {
        return el("button", {
          type: "button",
          role: "tab",
          "aria-selected": t.id === currentTab.id ? "true" : "false",
          className: "tab-btn" + (t.id === currentTab.id ? " is-active" : ""),
          onClick: function () { state.reviewTab = t.id; render(); }
        }, [
          t.label,
          el("span", { className: "tab-count", text: String(t.items.length) })
        ]);
      })),

      // Filter + Launch Action
      el("div", { className: "row-between" }, [
        el("div", { className: "row-wrap" }, [
          el("label", { htmlFor: "review-sec-select", style: "font-size:0.88rem;font-weight:600;", text: "المحور:" }),
          el("select", {
            id: "review-sec-select",
            className: "select-field",
            style: "width:auto;min-width:220px;",
            onChange: function (e) { state.reviewSectionFilter = e.target.value; render(); }
          }, [
            el("option", { value: "all", text: "جميع المحاور (" + currentTab.items.length + ")", selected: state.reviewSectionFilter === "all" })
          ].concat(
            STUDY_SECTIONS.map(function (s) {
              var c = currentTab.items.filter(function (q) { return q.section === s; }).length;
              return el("option", { value: s, text: s + " (" + c + ")", selected: state.reviewSectionFilter === s });
            })
          ))
        ]),
        filtered.length > 0
          ? el("button", {
              type: "button",
              className: "btn btn-primary",
              onClick: function () {
                startPracticeSession(filtered, {
                  title: "مراجعة: " + currentTab.label,
                  shuffleQuestions: false,
                  shuffleOptions: state.practicePrefs.shuffleOptions
                });
              }
            }, [ICONS.play(), "ابدأ جلسة تدريب (" + filtered.length + ")"])
          : null
      ])
    ]);

    if (filtered.length === 0) {
      wrap.appendChild(
        el("div", { className: "empty-state" }, [
          el("div", { className: "empty-state-icon" }, [ICONS.check()]),
          el("h3", { text: currentTab.items.length === 0 ? currentTab.emptyTitle : "لا توجد عناصر في هذا المحور" }),
          el("p", {
            text:
              currentTab.items.length === 0
                ? currentTab.emptyDesc
                : "جرّب اختيار «جميع المحاور» لعرض بقية العناصر في هذه القائمة."
          }),
          el("button", {
            type: "button",
            className: "btn btn-primary",
            text: "الانتقال إلى التدريب الذكي",
            onClick: function () { navigate("practice"); }
          })
        ])
      );
    } else {
      var list = el("div", { className: "explorer-list" });
      filtered.forEach(function (q) {
        var bm = isBookmarked(q.id);
        list.appendChild(
          el("article", { className: "explorer-card" }, [
            el("div", { className: "q-meta-row" }, [
              el("div", { className: "q-badges" }, [
                el("span", { className: "badge badge-primary", text: q.section }),
                el("span", { className: "q-id-tag", text: q.id }),
                q.variant ? el("span", { className: "badge badge-gold", text: "صيغة " + q.variant }) : null,
                q.page && q.page.trim() ? el("span", { className: "badge badge-neutral", text: q.page }) : null
              ]),
              el("div", { className: "row-wrap" }, [
                el("button", {
                  type: "button",
                  className: "bookmark-btn" + (bm ? " is-active" : ""),
                  onClick: function () { toggleBookmark(q.id); render(); }
                }, [ICONS.bookmark(bm), bm ? "محفوظ" : "حفظ"]),
                el("button", {
                  type: "button",
                  className: "btn btn-soft btn-sm",
                  text: "تدرّب عليه",
                  onClick: function () {
                    startPracticeSession([q], {
                      title: "تدريب سريع: " + q.id,
                      shuffleQuestions: false,
                      shuffleOptions: state.practicePrefs.shuffleOptions
                    });
                  }
                })
              ])
            ]),
            el("p", { className: "explorer-q-text", text: q.question })
          ])
        );
      });
      wrap.appendChild(list);
    }

    return wrap;
  }

  /* ------------------------------------------------------------------------
     13. Mode 4: Traps & Ambiguous Questions
     ------------------------------------------------------------------------ */
  function renderTrapsView() {
    var allTraps = BANK.filter(isTrapOrAmbiguous);
    var ambiguousOnly = allTraps.filter(function (q) { return q.status === "ambiguous"; });
    var verifiedTrapsOnly = allTraps.filter(function (q) { return q.status !== "ambiguous"; });

    // Interactive Traps Mode if active
    if (state.trapsInteractive) {
      return renderTrapsInteractiveSession(state.trapsInteractive);
    }

    var filtered = allTraps.filter(function (q) {
      if (state.trapsFilter === "ambiguous" && q.status !== "ambiguous") return false;
      if (state.trapsFilter === "trap" && q.status === "ambiguous") return false;
      if (state.trapsSectionFilter !== "all" && q.section !== state.trapsSectionFilter) return false;
      return true;
    });

    var wrap = el("div", { className: "stack-lg" }, [
      el("div", { className: "card", style: "border-color:var(--ambiguous-border);background:var(--ambiguous-bg);" }, [
        el("h1", { style: "margin:0 0 6px;font-size:1.35rem;color:var(--ambiguous);", text: "الفخاخ الامتحانية والأسئلة الملتبسة" }),
        el("p", {
          style: "margin:0;color:var(--text);font-size:0.93rem;line-height:1.75;",
          text:
            "تجمع هذه الصفحة الأسئلة الملتبسة (" + ambiguousOnly.length + " أسئلة غير محسوبة في العلامة ولا تُضاف للأخطاء) بالإضافة إلى الأسئلة التي تتضمن تنبيهاً صريحاً لفخ امتحاني (" + verifiedTrapsOnly.length + " سؤالان مؤكدان). مراجعتها قبل الامتحان تحميك من الوقوع في الفخاخ الشائعة."
        })
      ]),

      el("div", { className: "row-between" }, [
        el("div", { className: "chip-grid" }, [
          el("button", {
            type: "button",
            className: "chip-toggle" + (state.trapsFilter === "all" ? " is-selected" : ""),
            text: "الكل (" + allTraps.length + ")",
            onClick: function () { state.trapsFilter = "all"; render(); }
          }),
          el("button", {
            type: "button",
            className: "chip-toggle" + (state.trapsFilter === "ambiguous" ? " is-selected" : ""),
            text: "ملتبس غير محسوب (" + ambiguousOnly.length + ")",
            onClick: function () { state.trapsFilter = "ambiguous"; render(); }
          }),
          el("button", {
            type: "button",
            className: "chip-toggle" + (state.trapsFilter === "trap" ? " is-selected" : ""),
            text: "فخ امتحاني مؤكد (" + verifiedTrapsOnly.length + ")",
            onClick: function () { state.trapsFilter = "trap"; render(); }
          })
        ]),

        filtered.length > 0
          ? el("button", {
              type: "button",
              className: "btn btn-primary",
              onClick: function () {
                state.trapsInteractive = {
                  currentIndex: 0,
                  items: filtered.map(function (q) {
                    return {
                      id: q.id,
                      optionOrder: buildOptionOrder(q, false),
                      selectedOriginalIndex: null,
                      answered: false,
                      isCorrect: null,
                      revealed: false
                    };
                  })
                };
                render();
              }
            }, [ICONS.play(), "ابدأ المراجعة التفاعلية (" + filtered.length + ")"])
          : null
      ])
    ]);

    // Section filter
    wrap.appendChild(
      el("div", { className: "row-wrap" }, [
        el("label", { htmlFor: "traps-sec-select", style: "font-size:0.88rem;font-weight:600;", text: "تصفية حسب المحور:" }),
        el("select", {
          id: "traps-sec-select",
          className: "select-field",
          style: "width:auto;min-width:220px;",
          onChange: function (e) { state.trapsSectionFilter = e.target.value; render(); }
        }, [
          el("option", { value: "all", text: "جميع المحاور", selected: state.trapsSectionFilter === "all" })
        ].concat(
          STUDY_SECTIONS.map(function (s) {
            return el("option", { value: s, text: s, selected: state.trapsSectionFilter === s });
          })
        ))
      ])
    );

    if (filtered.length === 0) {
      wrap.appendChild(
        el("div", { className: "empty-state" }, [
          el("h3", { text: "لا توجد أسئلة مطابقة لهذا الفلتر" }),
          el("p", { text: "جرّب تحديد «الكل» أو اختيار محور آخر." })
        ])
      );
      return wrap;
    }

    // Cards list (with direct interactive review button per card)
    var list = el("div", { className: "explorer-list" });
    filtered.forEach(function (q, idx) {
      var isAmb = q.status === "ambiguous";
      var bm = isBookmarked(q.id);
      list.appendChild(
        el("article", { className: "explorer-card" }, [
          el("div", { className: "q-meta-row" }, [
            el("div", { className: "q-badges" }, [
              el("span", {
                className: "badge " + (isAmb ? "badge-ambiguous" : "badge-gold"),
                text: isAmb ? "⚠ سؤال ملتبس — غير محسوب في العلامة" : "⚡ فخ امتحاني — مؤكد من الكتاب"
              }),
              el("span", { className: "badge badge-primary", text: q.section }),
              el("span", { className: "q-id-tag", text: q.id }),
              q.variant ? el("span", { className: "badge badge-gold", text: "صيغة " + q.variant }) : null,
              q.page && q.page.trim() ? el("span", { className: "badge badge-neutral", text: q.page }) : null
            ]),
            el("div", { className: "row-wrap" }, [
              el("button", {
                type: "button",
                className: "bookmark-btn" + (bm ? " is-active" : ""),
                onClick: function () { toggleBookmark(q.id); render(); }
              }, [ICONS.bookmark(bm), bm ? "محفوظ" : "حفظ"]),
              el("button", {
                type: "button",
                className: "btn btn-gold btn-sm",
                text: "مراجعة تفاعلية",
                onClick: function () {
                  state.trapsInteractive = {
                    currentIndex: idx,
                    items: filtered.map(function (fq) {
                      return {
                        id: fq.id,
                        optionOrder: buildOptionOrder(fq, false),
                        selectedOriginalIndex: null,
                        answered: false,
                        isCorrect: null,
                        revealed: false
                      };
                    })
                  };
                  render();
                }
              })
            ])
          ]),
          el("p", { className: "explorer-q-text", text: q.question }),
          el("details", { className: "audit-details" }, [
            el("summary", { text: isAmb ? "عرض الإجابة المرجحة والتحليل الكامل" : "عرض الإجابة وتنبيه الفخ" }),
            el("div", { className: "audit-details-body" }, [
              el("div", { style: "margin-bottom:8px;font-weight:700;color:var(--text);" }, [
                isAmb
                  ? "الإجابة المرجحة (غير قطعية): " + (q.expectedIndices.map(function (i) { return q.options[i]; }).join(" / ") || q.answerSummary)
                  : "الإجابة الصحيحة: " + q.correctIndices.map(function (i) { return q.options[i]; }).join(" / ")
              ]),
              q.explanation ? el("div", { style: "margin-bottom:8px;", text: q.explanation }) : null,
              q.auditStatus ? el("div", { style: "font-size:0.82rem;color:var(--text-muted);margin-bottom:6px;", text: "حالة التدقيق: " + q.auditStatus }) : null,
              q.auditNote ? el("div", { style: "border-top:1px solid var(--border);padding-top:8px;", text: q.auditNote }) : null
            ])
          ])
        ])
      );
    });
    wrap.appendChild(list);

    return wrap;
  }

  function renderTrapsInteractiveSession(session) {
    var item = session.items[session.currentIndex];
    var q = BANK_BY_ID[item.id];
    var total = session.items.length;

    var shell = el("div", { className: "session-shell" }, [
      el("div", { className: "session-topbar" }, [
        el("div", { className: "row-wrap" }, [
          el("strong", { text: "مراجعة الفخاخ والملتبسات" }),
          el("span", { className: "badge badge-ambiguous", text: (session.currentIndex + 1) + " من " + total })
        ]),
        el("button", {
          type: "button",
          className: "btn btn-secondary btn-sm",
          text: "العودة لقائمة الفخاخ",
          onClick: function () { state.trapsInteractive = null; render(); }
        })
      ]),

      buildInteractiveQuestionCard(q, item, {
        mode: "traps",
        onSelectOption: function (origIdx) {
          if (q.status === "ambiguous") {
            if (item.revealed) return;
            item.selectedOriginalIndex = origIdx;
            render();
            return;
          }
          if (item.answered) return;
          item.selectedOriginalIndex = origIdx;
          item.answered = true;
          item.isCorrect = q.correctIndices.indexOf(origIdx) !== -1;
          recordPracticeScoredAnswer(q, item.isCorrect);
          render();
        },
        onRevealAmbiguous: function () {
          item.revealed = true;
          render();
        },
        onRevealReviewCard: function () {},
        onRateReviewCard: function () {}
      }),

      el("div", { className: "session-footer-nav" }, [
        el("button", {
          type: "button",
          className: "btn btn-secondary",
          disabled: session.currentIndex === 0,
          onClick: function () {
            if (session.currentIndex > 0) {
              session.currentIndex -= 1;
              render();
            }
          }
        }, [ICONS.arrowRight(), "السابق"]),
        el("button", {
          type: "button",
          className: "btn btn-primary",
          onClick: function () {
            if (session.currentIndex < total - 1) {
              session.currentIndex += 1;
              render();
            } else {
              state.trapsInteractive = null;
              showToast("أتممت مراجعة جميع عناصر القائمة!", "success");
              render();
            }
          }
        }, [session.currentIndex < total - 1 ? "التالي" : "إنهاء المراجعة", ICONS.arrowLeft()])
      ])
    ]);

    return shell;
  }

  /* ------------------------------------------------------------------------
     14. Mode 5: Bank Explorer & Previous Editions Archive (Q072)
     ------------------------------------------------------------------------ */
  function matchesExplorerSearch(q, rawQuery) {
    if (!rawQuery || !rawQuery.trim()) return true;
    var normQ = normalizeArabic(rawQuery);
    if (!normQ) return true;

    // Check exact page match via bookPages (supports searching "74", "٧٤", "ص 74")
    var pageNumMatch = normQ.match(/^(?:ص\s*)?(\d{2,3})$/);
    if (pageNumMatch) {
      var targetPage = parseInt(pageNumMatch[1], 10);
      if (Array.isArray(q.bookPages) && q.bookPages.indexOf(targetPage) !== -1) {
        return true;
      }
    }

    // Check normalized ID, sourceId, page, question, options
    if (normalizeArabic(q.id).indexOf(normQ) !== -1) return true;
    if (normalizeArabic(q.sourceId).indexOf(normQ) !== -1) return true;
    if (normalizeArabic(q.page).indexOf(normQ) !== -1) return true;
    if (normalizeArabic(q.question).indexOf(normQ) !== -1) return true;
    if (Array.isArray(q.options)) {
      for (var i = 0; i < q.options.length; i++) {
        if (normalizeArabic(q.options[i]).indexOf(normQ) !== -1) return true;
      }
    }
    // Also support searching a number inside bookPages when embedded
    if (/^\d+$/.test(normQ) && Array.isArray(q.bookPages)) {
      if (q.bookPages.indexOf(parseInt(normQ, 10)) !== -1) return true;
    }

    return false;
  }

  function renderExplorerView() {
    var activeBank = BANK.filter(function (q) { return q.status !== "archived"; });
    var archivedBank = BANK.filter(function (q) { return q.status === "archived"; });

    var wrap = el("div", { className: "stack-lg" }, [
      el("div", null, [
        el("h1", { style: "margin:0 0 6px;font-size:1.35rem;", text: "مستكشف بنك الأسئلة" }),
        el("p", {
          style: "margin:0;color:var(--text-muted);font-size:0.92rem;",
          text: "تصفّح سريع وبحث عربي ذكي يتجاهل التشكيل وأشكال الألف ويدعم البحث الدقيق بأرقام الصفحات (مثل 74 أو ٧٤)."
        })
      ]),

      // Tabs: Main Bank vs Previous Editions Archive (Q072)
      el("div", { className: "tabs-bar", role: "tablist" }, [
        el("button", {
          type: "button",
          role: "tab",
          "aria-selected": state.explorerTab === "bank" ? "true" : "false",
          className: "tab-btn" + (state.explorerTab === "bank" ? " is-active" : ""),
          onClick: function () { state.explorerTab = "bank"; render(); }
        }, ["بنك الأسئلة", el("span", { className: "tab-count", text: String(activeBank.length) })]),
        el("button", {
          type: "button",
          role: "tab",
          "aria-selected": state.explorerTab === "archive" ? "true" : "false",
          className: "tab-btn" + (state.explorerTab === "archive" ? " is-active" : ""),
          onClick: function () { state.explorerTab = "archive"; render(); }
        }, ["أرشيف الطبعات السابقة", el("span", { className: "tab-count", text: String(archivedBank.length) })])
      ])
    ]);

    if (state.explorerTab === "archive") {
      wrap.appendChild(
        el("div", { className: "card", style: "border-color:var(--border-strong);background:var(--bg-subtle);" }, [
          el("strong", { text: "ملاحظة حول أرشيف الطبعات السابقة" }),
          el("p", {
            style: "margin:6px 0 0;color:var(--text-secondary);font-size:0.9rem;",
            text:
              "تحتوي هذه المساحة على الأسئلة غير المدعومة بالطبعة الثانية عشرة (2025م). هذه العناصر مستبعدة تماماً من التدريب والامتحان والإحصائيات وتُعرض هنا للتوثيق الأكاديمي فقط."
          })
        ])
      );
      var archList = el("div", { className: "explorer-list" });
      archivedBank.forEach(function (q) {
        archList.appendChild(buildExplorerCard(q, true, true));
      });
      wrap.appendChild(archList);
      return wrap;
    }

    // Search & Filters Bar
    var searchInput = el("input", {
      type: "search",
      id: "explorer-search-input",
      className: "input-field",
      placeholder: "ابحث في النص أو الخيارات أو المعرف (Q030) أو رقم الصفحة (74)...",
      value: state.explorerQuery,
      "aria-label": "بحث في بنك الأسئلة",
      onInput: function (e) {
        state.explorerQuery = e.target.value;
        updateExplorerResultsOnly();
      }
    });

    var filtersBar = el("div", { className: "filters-bar" }, [
      searchInput,
      el("select", {
        className: "select-field",
        "aria-label": "فلترة حسب المحور",
        onChange: function (e) { state.explorerSection = e.target.value; updateExplorerResultsOnly(); }
      }, [
        el("option", { value: "all", text: "جميع المحاور", selected: state.explorerSection === "all" })
      ].concat(STUDY_SECTIONS.map(function (s) {
        return el("option", { value: s, text: s, selected: state.explorerSection === s });
      }))),

      el("select", {
        className: "select-field",
        "aria-label": "فلترة حسب التصنيف",
        onChange: function (e) { state.explorerStatus = e.target.value; updateExplorerResultsOnly(); }
      }, [
        el("option", { value: "all", text: "جميع التصنيفات", selected: state.explorerStatus === "all" }),
        el("option", { value: "verified", text: "صالح للتقييم (verified)", selected: state.explorerStatus === "verified" }),
        el("option", { value: "ambiguous", text: "ملتبس (ambiguous)", selected: state.explorerStatus === "ambiguous" }),
        el("option", { value: "review", text: "بطاقة مراجعة (review)", selected: state.explorerStatus === "review" })
      ]),

      el("select", {
        className: "select-field",
        "aria-label": "فلترة حسب نوع المصدر",
        onChange: function (e) { state.explorerCategory = e.target.value; updateExplorerResultsOnly(); }
      }, [
        el("option", { value: "all", text: "جميع أنواع المصدر", selected: state.explorerCategory === "all" })
      ].concat(CATEGORIES.map(function (c) {
        return el("option", { value: c, text: c, selected: state.explorerCategory === c });
      })))
    ]);

    wrap.appendChild(filtersBar);

    var countLabelEl = el("span", { id: "explorer-count-label", style: "font-size:0.9rem;color:var(--text-secondary);font-weight:600;" });
    wrap.appendChild(
      el("div", { className: "row-between" }, [
        countLabelEl,
        el("div", { className: "row-wrap" }, [
          el("button", {
            type: "button",
            className: "btn btn-secondary btn-sm",
            onClick: function () {
              state.explorerShowAllAnswers = !state.explorerShowAllAnswers;
              render();
            }
          }, [
            ICONS.eye(),
            state.explorerShowAllAnswers ? "إخفاء جميع الإجابات" : "إظهار جميع الإجابات"
          ]),
          state.explorerQuery || state.explorerSection !== "all" || state.explorerStatus !== "all" || state.explorerCategory !== "all"
            ? el("button", {
                type: "button",
                className: "btn btn-ghost btn-sm",
                text: "مسح الفلاتر",
                onClick: function () {
                  state.explorerQuery = "";
                  state.explorerSection = "all";
                  state.explorerStatus = "all";
                  state.explorerCategory = "all";
                  render();
                }
              })
            : null
        ])
      ])
    );

    var resultsContainer = el("div", { id: "explorer-results-container", className: "explorer-list" });
    wrap.appendChild(resultsContainer);

    // Populate initial results synchronously
    populateExplorerResults(resultsContainer, countLabelEl);

    return wrap;
  }

  function updateExplorerResultsOnly() {
    var box = document.getElementById("explorer-results-container");
    var lbl = document.getElementById("explorer-count-label");
    if (box) {
      populateExplorerResults(box, lbl);
    }
  }

  function populateExplorerResults(container, countLabel) {
    var filtered = BANK.filter(function (q) {
      if (q.status === "archived") return false;
      if (state.explorerSection !== "all" && q.section !== state.explorerSection) return false;
      if (state.explorerStatus !== "all" && q.status !== state.explorerStatus) return false;
      if (state.explorerCategory !== "all" && q.category !== state.explorerCategory) return false;
      return matchesExplorerSearch(q, state.explorerQuery);
    });

    var activeTotal = BANK.filter(function (q) { return q.status !== "archived"; }).length;
    if (countLabel) {
      countLabel.textContent = "عرض " + filtered.length + " من أصل " + activeTotal + " عنصراً غير مؤرشف";
    }

    clearNode(container);

    if (filtered.length === 0) {
      container.appendChild(
        el("div", { className: "empty-state" }, [
          el("h3", { text: "لا توجد نتائج مطابقة لبحثك" }),
          el("p", { text: "جرّب كلمة بحث أخرى أو رقم صفحة بين 71 و139، أو أزل بعض الفلاتر." })
        ])
      );
      return;
    }

    var frag = document.createDocumentFragment();
    filtered.forEach(function (q) {
      frag.appendChild(buildExplorerCard(q, state.explorerShowAllAnswers, false));
    });
    container.appendChild(frag);
  }

  function buildExplorerCard(q, showAnswer, isArchive) {
    var bm = isBookmarked(q.id);
    var statusBadge =
      q.status === "verified"
        ? el("span", { className: "badge badge-correct", text: "صالح للتقييم" })
        : q.status === "ambiguous"
          ? el("span", { className: "badge badge-ambiguous", text: "ملتبس — غير محسوب" })
          : q.status === "review"
            ? el("span", { className: "badge badge-gold", text: "بطاقة مراجعة" })
            : el("span", { className: "badge badge-neutral", text: "مؤرشف — غير مدعوم بالطّبعة 12" });

    var badges = [
      statusBadge,
      el("span", { className: "badge badge-primary", text: q.section }),
      el("span", { className: "q-id-tag", text: q.id })
    ];
    if (q.variant !== null && q.variant !== undefined) {
      badges.push(el("span", { className: "badge badge-gold", text: "صيغة " + q.variant }));
    }
    if (isConvertedQuestion(q)) {
      badges.push(el("span", { className: "badge badge-neutral", text: q.category }));
    }
    if (q.page && q.page.trim()) {
      badges.push(el("span", { className: "badge badge-neutral", text: q.page }));
    }

    var card = el("article", { className: "explorer-card" }, [
      el("div", { className: "q-meta-row" }, [
        el("div", { className: "q-badges" }, badges),
        !isArchive
          ? el("button", {
              type: "button",
              className: "bookmark-btn" + (bm ? " is-active" : ""),
              onClick: function () {
                toggleBookmark(q.id);
                updateExplorerResultsOnly();
              }
            }, [ICONS.bookmark(bm), bm ? "محفوظ" : "حفظ"])
          : null
      ]),
      el("p", { className: "explorer-q-text", text: q.question })
    ]);

    // Options (if single_choice)
    if (Array.isArray(q.options) && q.options.length > 0) {
      card.appendChild(
        el("ul", { className: "explorer-options" }, q.options.map(function (opt, idx) {
          var cls = "explorer-opt";
          var tag = "";
          if (showAnswer) {
            if (q.correctIndices.indexOf(idx) !== -1) {
              cls += " is-correct";
              tag = " ✓";
            } else if (q.expectedIndices.indexOf(idx) !== -1) {
              cls += " is-expected";
              tag = isArchive ? " (من السنوات)" : " (مرجحة)";
            }
          }
          return el("li", { className: cls }, [
            el("strong", { text: (ARABIC_LETTERS[idx] || idx + 1) + "." }),
            el("span", { text: opt + tag })
          ]);
        }))
      );
    }

    // Expandable Explanation & Audit Details
    var detailsBody = el("div", { className: "audit-details-body stack-sm" });

    if (q.answerSummary) {
      detailsBody.appendChild(
        el("div", { style: "font-weight:600;color:var(--text);" }, [
          q.status === "ambiguous"
            ? "الإجابة المرجحة (غير قطعية): "
            : q.status === "review"
              ? "محتوى البطاقة: "
              : q.status === "archived"
                ? "المنقول في السنوات: "
                : "الإجابة المعتمدة: ",
          q.answerSummary
        ])
      );
    }

    if (q.explanation && q.explanation.trim()) {
      detailsBody.appendChild(el("div", { text: "التفسير: " + q.explanation }));
    }

    if (q.auditStatus && q.auditStatus.trim()) {
      detailsBody.appendChild(
        el("div", { style: "font-size:0.82rem;color:var(--text-muted);", text: "حالة التدقيق في المصدر: " + q.auditStatus })
      );
    }

    if (q.auditNote && q.auditNote.trim()) {
      detailsBody.appendChild(
        el("div", {
          style: "padding:10px;border-radius:8px;background:var(--bg);border:1px solid var(--border);",
          text: q.auditNote
        })
      );
    }

    // On-demand sourceRaw toggle
    if (q.sourceRaw && q.sourceRaw.trim()) {
      var rawVisible = !!state.explorerExpandedRaw[q.id];
      var rawPre = el("pre", {
        className: "source-raw-pre",
        text: q.sourceRaw,
        hidden: !rawVisible
      });
      var rawBtn = el("button", {
        type: "button",
        className: "btn btn-ghost btn-sm",
        style: "align-self:flex-start;",
        text: rawVisible ? "إخفاء النص الأصلي (sourceRaw)" : "عرض النص الأصلي (sourceRaw)",
        onClick: function () {
          state.explorerExpandedRaw[q.id] = !state.explorerExpandedRaw[q.id];
          rawPre.hidden = !state.explorerExpandedRaw[q.id];
          rawBtn.textContent = state.explorerExpandedRaw[q.id]
            ? "إخفاء النص الأصلي (sourceRaw)"
            : "عرض النص الأصلي (sourceRaw)";
        }
      });
      detailsBody.appendChild(rawBtn);
      detailsBody.appendChild(rawPre);
    }

    card.appendChild(
      el("details", { className: "audit-details", open: showAnswer || isArchive }, [
        el("summary", { text: "التفسير وملاحظات التدقيق والنص الأصلي" }),
        detailsBody
      ])
    );

    return card;
  }

  /* ------------------------------------------------------------------------
     15. Settings & Keyboard Shortcuts Modal
     ------------------------------------------------------------------------ */
  function openSettingsModal() {
    var body = [
      el("div", { className: "row-between", style: "padding:12px;border-radius:12px;background:var(--bg);border:1px solid var(--border);" }, [
        el("div", null, [
          el("strong", { style: "color:var(--text);", text: "المظهر (الوضع النهاري / الليلي)" }),
          el("div", { style: "font-size:0.82rem;color:var(--text-muted);", text: "يُحفظ تفضيلك تلقائياً على هذا المتصفح" })
        ]),
        el("button", {
          type: "button",
          className: "btn btn-secondary btn-sm",
          text: state.theme === "dark" ? "التبديل إلى النهاري" : "التبديل إلى الليلي",
          onClick: function () {
            applyTheme(state.theme === "dark" ? "light" : "dark", true);
            openSettingsModal();
          }
        })
      ]),

      el("div", null, [
        el("strong", { style: "display:block;margin-bottom:8px;color:var(--text);", text: "اختصارات لوحة المفاتيح" }),
        el("div", { className: "shortcuts-list" }, [
          shortcutRow("1 – 4", "اختيار الإجابة في التدريب والامتحان"),
          shortcutRow("Enter أو ←", "الانتقال للسؤال التالي"),
          shortcutRow("→", "الرجوع للسؤال السابق"),
          shortcutRow("Space", "إظهار إجابة بطاقة المراجعة أو كشف الملتبس"),
          shortcutRow("Escape", "إغلاق النافذة المنبثقة")
        ])
      ]),

      el("div", { style: "padding:12px 14px;border-radius:12px;background:var(--bg);border:1px solid var(--border);font-size:0.84rem;line-height:1.7;" }, [
        el("strong", { style: "display:block;margin-bottom:4px;color:var(--text);", text: "تنبيه مهم حول التخزين والمحتوى" }),
        "يُحفظ تقدمك وإحصائياتك محلياً على هذا الجهاز والمتصفح فقط (باستخدام مفاتيح مخصصة للتطبيق). هذا التطبيق أداة مساعدة للتدريب والمراجعة، وليس بديلاً عن الكتاب المقرر (الثقافة الإسلامية، الطبعة الثانية عشرة 2025م، ص 71–139)."
      ]),

      el("div", { style: "padding:14px;border-radius:12px;background:var(--wrong-bg);border:1px solid var(--wrong-border);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;" }, [
        el("div", null, [
          el("strong", { style: "color:var(--wrong);display:block;", text: "تصفير التقدم بالكامل" }),
          el("span", { style: "font-size:0.82rem;color:var(--text-secondary);", text: "يحذف إحصائيات وأخطاء ومحفوظات ونتائج هذا التطبيق فقط." })
        ]),
        el("button", {
          type: "button",
          className: "btn btn-danger btn-sm",
          text: "تصفير التقدم",
          onClick: confirmResetProgress
        })
      ])
    ];

    openModal("الإعدادات واختصارات لوحة المفاتيح", body, [
      el("button", { type: "button", className: "btn btn-primary", text: "إغلاق", onClick: closeModal })
    ]);
  }

  function shortcutRow(keyText, desc) {
    return el("div", { className: "shortcut-row" }, [
      el("span", { text: desc }),
      el("span", { className: "kbd", dir: "ltr", text: keyText })
    ]);
  }

  function confirmResetProgress() {
    openModal(
      "تأكيد تصفير التقدم",
      [
        el("p", {
          style: "margin:0;line-height:1.75;",
          text: "هل أنت متأكد من رغبتك في حذف جميع تقدمك الدراسي، الأخطاء الحالية، المحفوظات، نتائج الامتحانات السابقة، والجلسات النشطة؟ لا يمكن التراجع عن هذا الإجراء."
        }),
        el("p", {
          style: "margin:0;font-size:0.84rem;color:var(--text-muted);",
          text: "سيتم حذف مفاتيح تطبيق إتقان فقط دون المساس بأي بيانات أخرى في متصفحك."
        })
      ],
      [
        el("button", { type: "button", className: "btn btn-secondary", text: "إلغاء", onClick: closeModal }),
        el("button", {
          type: "button",
          className: "btn btn-danger",
          text: "نعم، صفّر التقدم",
          onClick: function () {
            stopExamTimer();
            clearAppProgressStorage();
            state.progress = {
              answeredIds: [],
              correctAttempts: 0,
              totalAttempts: 0,
              wrongIds: [],
              bookmarkedIds: [],
              reviewCards: {},
              lastExamWrongIds: []
            };
            state.examHistory = [];
            state.activePractice = null;
            state.activeExam = null;
            state.lastExamResult = null;
            state.trapsInteractive = null;
            closeModal();
            updateNavBadges();
            showToast("تم تصفير تقدمك بنجاح", "success");
            navigate("dashboard");
          }
        })
      ]
    );
  }

  /* ------------------------------------------------------------------------
     16. Keyboard Shortcuts Handler
     ------------------------------------------------------------------------ */
  function handleKeyDown(e) {
    if (e.key === "Escape") {
      if (modalOpen) {
        e.preventDefault();
        closeModal();
      }
      return;
    }

    if (modalOpen) return;

    // Never fire shortcuts while typing in inputs, textareas, or selects
    var tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target && e.target.isContentEditable)) {
      return;
    }

    // Determine active question context
    var ctx = null;
    if (state.view === "practice" && state.activePractice && !state.activePractice.completed) {
      ctx = { type: "practice", session: state.activePractice };
    } else if (state.view === "exam" && state.activeExam && !state.activeExam.submitted) {
      ctx = { type: "exam", session: state.activeExam };
    } else if (state.view === "traps" && state.trapsInteractive) {
      ctx = { type: "traps", session: state.trapsInteractive };
    }

    if (!ctx) return;

    var session = ctx.session;
    var item = session.items[session.currentIndex];
    var q = BANK_BY_ID[item.id];

    // Numbers 1-4 (and Arabic-Indic ١-٤)
    var digitMap = { "1": 0, "2": 1, "3": 2, "4": 3, "١": 0, "٢": 1, "٣": 2, "٤": 3 };
    if (Object.prototype.hasOwnProperty.call(digitMap, e.key)) {
      var pos = digitMap[e.key];
      if (q.type === "single_choice" && item.optionOrder && pos < item.optionOrder.length) {
        e.preventDefault();
        var origIdx = item.optionOrder[pos];
        if (ctx.type === "exam") {
          item.selectedOriginalIndex = origIdx;
          saveActiveExam();
          render();
        } else if (q.status === "ambiguous") {
          if (!item.revealed) {
            item.selectedOriginalIndex = origIdx;
            if (ctx.type === "practice") saveActivePractice();
            render();
          }
        } else if (!item.answered) {
          item.selectedOriginalIndex = origIdx;
          item.answered = true;
          item.isCorrect = q.correctIndices.indexOf(origIdx) !== -1;
          recordPracticeScoredAnswer(q, item.isCorrect);
          if (ctx.type === "practice") saveActivePractice();
          render();
        }
      }
      return;
    }

    // Space: reveal review card (Q064) or ambiguous analysis
    if (e.code === "Space" || e.key === " ") {
      if (ctx.type !== "exam" && (q.type === "review_card" || q.status === "ambiguous") && !item.revealed) {
        e.preventDefault();
        item.revealed = true;
        if (ctx.type === "practice") saveActivePractice();
        render();
      }
      return;
    }

    // Enter or ArrowLeft (RTL next)
    if (e.key === "Enter" || e.key === "ArrowLeft") {
      // Avoid interfering if a button itself is focused and user pressed Enter
      if (e.key === "Enter" && tag === "BUTTON") return;
      e.preventDefault();
      if (session.currentIndex < session.items.length - 1) {
        session.currentIndex += 1;
        if (ctx.type === "practice") saveActivePractice();
        if (ctx.type === "exam") saveActiveExam();
        render();
      } else if (ctx.type === "practice") {
        session.completed = true;
        saveActivePractice();
        render();
      }
      return;
    }

    // ArrowRight (RTL previous)
    if (e.key === "ArrowRight") {
      e.preventDefault();
      if (session.currentIndex > 0) {
        session.currentIndex -= 1;
        if (ctx.type === "practice") saveActivePractice();
        if (ctx.type === "exam") saveActiveExam();
        render();
      }
    }
  }

  /* ------------------------------------------------------------------------
     17. Main Render & Bootstrapping
     ------------------------------------------------------------------------ */
  function render() {
    var root = document.getElementById("app-root");
    if (!root) return;
    clearNode(root);

    var viewEl;
    switch (state.view) {
      case "practice":
        viewEl = renderPracticeView();
        break;
      case "exam":
        viewEl = renderExamView();
        break;
      case "review":
        viewEl = renderReviewView();
        break;
      case "traps":
        viewEl = renderTrapsView();
        break;
      case "explorer":
        viewEl = renderExplorerView();
        break;
      case "dashboard":
      default:
        viewEl = renderDashboard();
        break;
    }
    root.appendChild(viewEl);
  }

  function renderFatalError(message) {
    var root = document.getElementById("app-root");
    if (!root) return;
    clearNode(root);
    root.appendChild(
      el("div", { className: "fatal-card" }, [
        el("h1", { style: "color:var(--wrong);margin:0 0 10px;font-size:1.35rem;", text: "تعذر تحميل بنك الأسئلة" }),
        el("p", { style: "margin:0 0 16px;color:var(--text-secondary);", text: message }),
        el("p", {
          style: "margin:0;font-size:0.86rem;color:var(--text-muted);",
          text: "تأكد من وجود ملف questions.js في نفس المجلد بجانب index.html وأن المتصفح يسمح بقراءة الملفات المحلية."
        })
      ])
    );
  }

  function init() {
    testStorage();
    if (storageWarningMsg) {
      showStorageBanner(storageWarningMsg);
    }

    // Validate window.QUIZ_DATA strictly as Read-Only Source of Truth
    if (!Array.isArray(window.QUIZ_DATA) || window.QUIZ_DATA.length === 0) {
      renderFatalError("لم يتم العثور على بيانات بنك الأسئلة (window.QUIZ_DATA) أو أن الملف فارغ.");
      return;
    }

    // Build read-only derived indexes without modifying window.QUIZ_DATA
    BANK = window.QUIZ_DATA.slice();
    var sectionSeen = Object.create(null);
    var catSeen = Object.create(null);

    BANK.forEach(function (q) {
      BANK_BY_ID[q.id] = q;
      if (q.status !== "archived" && q.section && !sectionSeen[q.section]) {
        sectionSeen[q.section] = true;
        STUDY_SECTIONS.push(q.section);
      }
      if (q.category && !catSeen[q.category]) {
        catSeen[q.category] = true;
        CATEGORIES.push(q.category);
      }
    });

    loadState();

    // Wire Global Header & Nav Buttons
    document.querySelectorAll("[data-nav]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = btn.getAttribute("data-nav");
        if (target) {
          state.trapsInteractive = null;
          navigate(target);
        }
      });
    });

    var themeBtn = document.getElementById("btn-theme-toggle");
    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        applyTheme(state.theme === "dark" ? "light" : "dark", true);
        showToast(state.theme === "dark" ? "تم تفعيل الوضع الليلي" : "تم تفعيل الوضع النهاري");
      });
    }

    var settingsBtn = document.getElementById("btn-settings");
    if (settingsBtn) {
      settingsBtn.addEventListener("click", openSettingsModal);
    }

    var modalClose = document.getElementById("modal-close");
    if (modalClose) {
      modalClose.addEventListener("click", closeModal);
    }

    var modalBackdrop = document.getElementById("modal-root");
    if (modalBackdrop) {
      modalBackdrop.addEventListener("click", function (e) {
        if (e.target === modalBackdrop) closeModal();
      });
    }

    document.addEventListener("keydown", handleKeyDown);

    updateNavBadges();
    updateActiveNav();
    if (state.activeExam && !state.activeExam.submitted) {
      startExamTimer();
    }
    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

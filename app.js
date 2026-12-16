(() => {
  const STORAGE_KEY = "gatsby_vocab_progress_v1";

  // State
  const state = {
    mode: "flashcards", // flashcards | quiz | match | errors | list
    chapterFilter: "all", // "all" | "errors" | "review" | 1..9
    mastered: new Set(),
    starred: new Set(),
    errorBank: {}, // { [id]: { misses: number, lastMissedAt: number, lastWrongAnswer: string } }
    autoClearErrors: true,
    bestMatchTime: null,

    // Flashcard state
    fcDeck: [],
    fcIndex: 0,
    fcFlipped: false,
    fcShuffled: false,
    fcDirection: "word-to-def", // word-to-def | def-to-word

    // Quiz state
    quizType: "word-to-def", // word-to-def | def-to-word | context
    quizLength: "all", // "all" | "10" | "20"
    quizQuestions: [],
    quizIndex: 0,
    quizScore: 0,
    quizStreak: 0,
    quizAnswered: false,
    quizMissed: [],

    // Match state
    matchTiles: [],
    matchSelected: null,
    matchMatchedCount: 0,
    matchTotalPairs: 0,
    matchTimerId: null,
    matchStartTime: null,
    matchLocked: false,

    // List state
    listSearch: "",
    listHideDefs: false
  };

  // Persistence
  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.mastered)) {
        state.mastered = new Set(parsed.mastered);
      }
      if (Array.isArray(parsed.starred)) {
        state.starred = new Set(parsed.starred);
      }
      if (parsed.errorBank && typeof parsed.errorBank === "object" && !Array.isArray(parsed.errorBank)) {
        state.errorBank = parsed.errorBank;
      }
      if (typeof parsed.autoClearErrors === "boolean") {
        state.autoClearErrors = parsed.autoClearErrors;
      }
      if (typeof parsed.bestMatchTime === "number") {
        state.bestMatchTime = parsed.bestMatchTime;
      }
    } catch (_) {
      // Ignore storage errors
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          mastered: Array.from(state.mastered),
          starred: Array.from(state.starred),
          errorBank: state.errorBank,
          autoClearErrors: state.autoClearErrors,
          bestMatchTime: state.bestMatchTime
        })
      );
    } catch (_) {
      // Ignore storage errors
    }
  }

  // Helpers
  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function highlightSentence(sentence, highlight) {
    if (!sentence) return "";
    const safe = escapeHtml(sentence);
    if (!highlight) return safe;
    const escapedHl = highlight.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b(${escapedHl})\\b`, "gi");
    return safe.replace(regex, '<mark class="vocab-hl">$1</mark>');
  }

  function blankSentence(sentence, highlight) {
    if (!sentence || !highlight) return escapeHtml(sentence || "");
    const safe = escapeHtml(sentence);
    const escapedHl = highlight.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b(${escapedHl})\\b`, "gi");
    return safe.replace(regex, '<span class="blank-slot">________</span>');
  }

  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function speakWord(word) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(word);
    utter.lang = "en-US";
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
  }

  function getErrorBankEntries() {
    const byId = new Map(VOCAB_DATA.map((w) => [String(w.id), w]));
    return Object.entries(state.errorBank)
      .filter(([id, entry]) => byId.has(id) && entry && entry.misses > 0)
      .map(([id, entry]) => ({ wordObj: byId.get(id), entry }))
      .sort((a, b) => {
        if (b.entry.misses !== a.entry.misses) return b.entry.misses - a.entry.misses;
        return (b.entry.lastMissedAt || 0) - (a.entry.lastMissedAt || 0);
      });
  }

  function updateErrorBankBadge() {
    const count = getErrorBankEntries().length;
    const badge = document.getElementById("error-bank-tab-badge");
    if (!badge) return;
    badge.textContent = String(count);
    badge.classList.toggle("hidden", count === 0);
  }

  function recordError(wordId, wrongAnswerNote = "") {
    const key = String(wordId);
    const prev = state.errorBank[key];
    state.errorBank[key] = {
      misses: (prev && prev.misses ? prev.misses : 0) + 1,
      lastMissedAt: Date.now(),
      lastWrongAnswer: wrongAnswerNote || (prev && prev.lastWrongAnswer) || ""
    };
    state.mastered.delete(wordId);
    saveProgress();
    renderProgress();
    renderChapterPills();
    updateErrorBankBadge();
  }

  function removeError(wordId) {
    const key = String(wordId);
    if (!state.errorBank[key]) return;
    delete state.errorBank[key];
    saveProgress();
    renderChapterPills();
    updateErrorBankBadge();
  }

  function getFilteredWords() {
    if (state.chapterFilter === "all") return [...VOCAB_DATA];
    if (state.chapterFilter === "errors") {
      return getErrorBankEntries().map((item) => item.wordObj);
    }
    if (state.chapterFilter === "review") {
      return VOCAB_DATA.filter((w) => state.starred.has(w.id));
    }
    const ch = Number(state.chapterFilter);
    return VOCAB_DATA.filter((w) => w.chapter === ch);
  }

  // UI Updates: Progress & Chapter Pills
  function renderProgress() {
    const total = VOCAB_DATA.length;
    const count = state.mastered.size;
    const pct = Math.round((count / total) * 100);
    document.getElementById("mastery-count").textContent = `${count} / ${total}`;
    document.getElementById("mastery-fill").style.width = `${pct}%`;
  }

  function renderChapterPills() {
    const container = document.getElementById("chapter-pills");
    const chapters = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    const errorCount = getErrorBankEntries().length;
    const reviewCount = state.starred.size;

    const pills = [
      { key: "all", label: "All Chapters", count: VOCAB_DATA.length, cls: "" },
      { key: "errors", label: "⚠️ Error Bank", count: errorCount, cls: "error-pill" },
      { key: "review", label: "★ Needs Review", count: reviewCount, cls: "review-pill" },
      ...chapters.map((ch) => ({
        key: String(ch),
        label: `Ch. ${ch}`,
        count: VOCAB_DATA.filter((w) => w.chapter === ch).length,
        cls: ""
      }))
    ];

    container.innerHTML = pills
      .map(
        (p) => `
      <button class="chapter-pill ${p.cls} ${String(state.chapterFilter) === p.key ? "active" : ""}" data-filter="${p.key}">
        ${p.label}<span class="pill-count">(${p.count})</span>
      </button>
    `
      )
      .join("");

    container.querySelectorAll(".chapter-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.filter;
        state.chapterFilter =
          key === "all" || key === "errors" || key === "review" ? key : Number(key);
        renderChapterPills();
        refreshCurrentMode();
      });
    });
  }

  function toggleStar(id) {
    if (state.starred.has(id)) {
      state.starred.delete(id);
    } else {
      state.starred.add(id);
    }
    saveProgress();
    renderChapterPills();
  }

  function setMastered(id, isMastered) {
    if (isMastered) {
      state.mastered.add(id);
    } else {
      state.mastered.delete(id);
    }
    saveProgress();
    renderProgress();
  }

  // Mode Switching
  function switchMode(mode) {
    stopMatchTimer();
    state.mode = mode;

    document.querySelectorAll(".mode-tab").forEach((tab) => {
      const active = tab.dataset.mode === mode;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });

    refreshCurrentMode();
  }

  function refreshCurrentMode() {
    stopMatchTimer();
    const emptyState = document.getElementById("empty-state");

    ["flashcards", "quiz", "match", "errors", "list"].forEach((m) => {
      document.getElementById(`panel-${m}`).classList.add("hidden");
    });

    if (state.mode === "errors") {
      emptyState.classList.add("hidden");
      document.getElementById("panel-errors").classList.remove("hidden");
      renderErrorBank();
      return;
    }

    const words = getFilteredWords();

    if (words.length === 0) {
      const titleEl = document.getElementById("empty-title");
      const descEl = document.getElementById("empty-desc");
      if (state.chapterFilter === "errors") {
        titleEl.textContent = "Error Bank is empty!";
        descEl.textContent = "No missed words right now. Take a Quiz or play Match Game and any missed words will show up here.";
      } else {
        titleEl.textContent = "No words in Needs Review";
        descEl.textContent = "Click the ☆ star on any flashcard or word list item to save it to Needs Review.";
      }
      emptyState.classList.remove("hidden");
      return;
    }

    emptyState.classList.add("hidden");
    document.getElementById(`panel-${state.mode}`).classList.remove("hidden");

    if (state.mode === "flashcards") initFlashcards(words);
    if (state.mode === "quiz") initQuiz(words);
    if (state.mode === "match") initMatch(words);
    if (state.mode === "list") renderWordList(words);
  }

  // ==================== FLASHCARDS ====================
  function initFlashcards(words) {
    state.fcDeck = state.fcShuffled ? shuffleArray(words) : [...words];
    state.fcIndex = 0;
    state.fcFlipped = false;
    renderFlashcard();
  }

  function renderFlashcard() {
    if (state.fcDeck.length === 0) return;
    const item = state.fcDeck[state.fcIndex];
    const cardEl = document.getElementById("flashcard");
    cardEl.classList.toggle("flipped", state.fcFlipped);

    document.getElementById("fc-counter").textContent = `${state.fcIndex + 1} / ${state.fcDeck.length}`;
    const badgeText = `Chapter ${item.chapter} • #${item.id}`;
    document.getElementById("fc-front-badge").textContent = badgeText;
    document.getElementById("fc-back-badge").textContent = badgeText;

    const frontText = document.getElementById("fc-front-text");
    const backTitle = document.getElementById("fc-back-title");
    const backDef = document.getElementById("fc-back-def");
    const backQuote = document.getElementById("fc-back-quote");
    const speakFront = document.getElementById("fc-speak-front");

    if (state.fcDirection === "word-to-def") {
      frontText.textContent = item.word;
      frontText.classList.remove("is-def");
      speakFront.classList.remove("hidden");
      backTitle.textContent = item.word;
      backDef.textContent = item.definition;
    } else {
      frontText.textContent = item.definition;
      frontText.classList.add("is-def");
      speakFront.classList.add("hidden");
      backTitle.textContent = item.word;
      backDef.textContent = item.definition;
    }

    if (item.sentence) {
      backQuote.innerHTML = highlightSentence(item.sentence, item.highlight);
      backQuote.classList.remove("hidden");
    } else {
      backQuote.classList.add("hidden");
    }

    const isStarred = state.starred.has(item.id);
    [document.getElementById("fc-star-front"), document.getElementById("fc-star-back")].forEach((btn) => {
      btn.textContent = isStarred ? "★" : "☆";
      btn.classList.toggle("starred", isStarred);
    });

    const isMastered = state.mastered.has(item.id);
    document.getElementById("fc-mastered-btn").classList.toggle("is-active", isMastered);
    document.getElementById("fc-learning-btn").classList.toggle("is-active", !isMastered && isStarred);
  }

  function nextFlashcard() {
    if (state.fcDeck.length === 0) return;
    state.fcFlipped = false;
    state.fcIndex = (state.fcIndex + 1) % state.fcDeck.length;
    renderFlashcard();
  }

  function prevFlashcard() {
    if (state.fcDeck.length === 0) return;
    state.fcFlipped = false;
    state.fcIndex = (state.fcIndex - 1 + state.fcDeck.length) % state.fcDeck.length;
    renderFlashcard();
  }

  // ==================== QUIZ ====================
  function initQuiz(words, customList = null) {
    let pool = customList || words;
    if (state.quizType === "context") {
      const withQuotes = pool.filter((w) => Boolean(w.sentence && w.highlight));
      pool = withQuotes.length > 0 ? withQuotes : VOCAB_DATA.filter((w) => Boolean(w.sentence && w.highlight));
    }

    const shuffled = shuffleArray(pool);
    const count =
      customList || state.quizLength === "all"
        ? shuffled.length
        : Math.min(shuffled.length, Number(state.quizLength));
    state.quizQuestions = shuffled.slice(0, count);
    state.quizIndex = 0;
    state.quizScore = 0;
    state.quizStreak = 0;
    state.quizAnswered = false;
    state.quizMissed = [];

    document.getElementById("quiz-card").classList.remove("hidden");
    document.getElementById("quiz-summary").classList.add("hidden");
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    const q = state.quizQuestions[state.quizIndex];
    state.quizAnswered = false;

    document.getElementById("quiz-progress").textContent = `Question ${state.quizIndex + 1} / ${state.quizQuestions.length}`;
    document.getElementById("quiz-score").textContent = `✓ ${state.quizScore}`;
    document.getElementById("quiz-streak").textContent = `🔥 ${state.quizStreak}`;
    document.getElementById("quiz-badge").textContent = `Chapter ${q.chapter}`;
    const pct = Math.round((state.quizIndex / state.quizQuestions.length) * 100);
    document.getElementById("quiz-progress-fill").style.width = `${pct}%`;

    const promptEl = document.getElementById("quiz-prompt");
    const speakBtn = document.getElementById("quiz-speak-btn");

    if (state.quizType === "word-to-def") {
      promptEl.textContent = q.word;
      promptEl.classList.remove("is-sentence");
      speakBtn.classList.remove("hidden");
    } else if (state.quizType === "def-to-word") {
      promptEl.textContent = q.definition;
      promptEl.classList.add("is-sentence");
      speakBtn.classList.add("hidden");
    } else {
      promptEl.innerHTML = blankSentence(q.sentence, q.highlight);
      promptEl.classList.add("is-sentence");
      speakBtn.classList.add("hidden");
    }

    // Build 4 options (1 correct + 3 distractors from full VOCAB_DATA so small chapters still have 4 choices)
    const distractors = shuffleArray(VOCAB_DATA.filter((w) => w.id !== q.id)).slice(0, 3);
    const options = shuffleArray([q, ...distractors]);

    const optionsEl = document.getElementById("quiz-options");
    optionsEl.innerHTML = options
      .map((opt, idx) => {
        const label = state.quizType === "word-to-def" ? opt.definition : opt.word;
        return `
        <button class="quiz-option" data-id="${opt.id}" data-key="${idx + 1}">
          <span class="option-key">${idx + 1}</span>
          <span>${escapeHtml(label)}</span>
        </button>
      `;
      })
      .join("");

    optionsEl.querySelectorAll(".quiz-option").forEach((btn) => {
      btn.addEventListener("click", () => handleQuizAnswer(Number(btn.dataset.id)));
    });

    document.getElementById("quiz-feedback").classList.add("hidden");
  }

  function handleQuizAnswer(selectedId) {
    if (state.quizAnswered) return;
    state.quizAnswered = true;

    const q = state.quizQuestions[state.quizIndex];
    const isCorrect = selectedId === q.id;
    let clearedFromBank = false;

    if (isCorrect) {
      state.quizScore += 1;
      state.quizStreak += 1;
      if (state.autoClearErrors && state.errorBank[String(q.id)]) {
        removeError(q.id);
        clearedFromBank = true;
      }
    } else {
      state.quizStreak = 0;
      state.quizMissed.push(q);
      const wrongObj = VOCAB_DATA.find((w) => w.id === selectedId);
      const note = wrongObj ? `Confused with “${wrongObj.word}”` : "";
      recordError(q.id, note);
    }

    document.getElementById("quiz-score").textContent = `✓ ${state.quizScore}`;
    document.getElementById("quiz-streak").textContent = `🔥 ${state.quizStreak}`;
    const pct = Math.round(((state.quizIndex + 1) / state.quizQuestions.length) * 100);
    document.getElementById("quiz-progress-fill").style.width = `${pct}%`;

    document.querySelectorAll(".quiz-option").forEach((btn) => {
      const id = Number(btn.dataset.id);
      btn.disabled = true;
      if (id === q.id) btn.classList.add("correct");
      else if (id === selectedId) btn.classList.add("wrong");
    });

    const fb = document.getElementById("quiz-feedback");
    const fbText = document.getElementById("quiz-feedback-text");
    const fbQuote = document.getElementById("quiz-feedback-quote");

    if (isCorrect) {
      fbText.textContent = clearedFromBank
        ? `Correct! “${q.word}” — ${q.definition} (Cleared from Error Bank ✓)`
        : `Correct! “${q.word}” — ${q.definition}`;
      fbText.className = "feedback-text is-correct";
    } else {
      fbText.textContent = `Not quite — “${q.word}” means: ${q.definition} (Saved to Error Bank ⚠️)`;
      fbText.className = "feedback-text is-wrong";
    }

    if (q.sentence) {
      fbQuote.innerHTML = highlightSentence(q.sentence, q.highlight);
      fbQuote.classList.remove("hidden");
    } else {
      fbQuote.classList.add("hidden");
    }

    const nextBtn = document.getElementById("quiz-next-btn");
    nextBtn.textContent =
      state.quizIndex === state.quizQuestions.length - 1 ? "See Results →" : "Next Question →";

    fb.classList.remove("hidden");
  }

  function nextQuizQuestion() {
    if (state.quizIndex < state.quizQuestions.length - 1) {
      state.quizIndex += 1;
      renderQuizQuestion();
    } else {
      showQuizSummary();
    }
  }

  function showQuizSummary() {
    document.getElementById("quiz-card").classList.add("hidden");
    const summaryEl = document.getElementById("quiz-summary");
    summaryEl.classList.remove("hidden");

    const total = state.quizQuestions.length;
    const pct = Math.round((state.quizScore / total) * 100);
    document.getElementById("summary-score").textContent = `${state.quizScore} / ${total}`;

    let headline = "Keep practicing!";
    if (pct === 100) headline = "Perfect score! Old sport!";
    else if (pct >= 80) headline = "Great job!";
    else if (pct >= 60) headline = "Good progress!";

    document.getElementById("summary-headline").textContent = headline;
    document.getElementById("summary-subtext").textContent = `You scored ${pct}% on this round.`;

    const missedEl = document.getElementById("summary-missed");
    const reviewMissedBtn = document.getElementById("summary-review-missed-btn");
    const openErrorsBtn = document.getElementById("summary-open-errors-btn");

    if (state.quizMissed.length > 0) {
      missedEl.innerHTML = `
        <h3>Saved to Error Bank (${state.quizMissed.length}):</h3>
        <ul>
          ${state.quizMissed
            .map((w) => `<li><strong>${escapeHtml(w.word)}</strong>: ${escapeHtml(w.definition)}</li>`)
            .join("")}
        </ul>
      `;
      missedEl.classList.remove("hidden");
      reviewMissedBtn.classList.remove("hidden");
    } else {
      missedEl.classList.add("hidden");
      reviewMissedBtn.classList.add("hidden");
    }

    openErrorsBtn.classList.toggle("hidden", getErrorBankEntries().length === 0);
  }

  // ==================== MATCH GAME ====================
  function stopMatchTimer() {
    if (state.matchTimerId) {
      clearInterval(state.matchTimerId);
      state.matchTimerId = null;
    }
  }

  function initMatch(words) {
    stopMatchTimer();
    const pairCount = Math.min(6, words.length);
    const chosen = shuffleArray(words).slice(0, pairCount);

    state.matchTotalPairs = pairCount;
    state.matchMatchedCount = 0;
    state.matchSelected = null;
    state.matchLocked = false;
    state.matchStartTime = null;

    const tiles = [];
    chosen.forEach((w) => {
      tiles.push({ key: `w-${w.id}`, id: w.id, type: "word", text: w.word, matched: false });
      tiles.push({ key: `d-${w.id}`, id: w.id, type: "def", text: w.definition, matched: false });
    });
    state.matchTiles = shuffleArray(tiles);

    document.getElementById("match-win").classList.add("hidden");
    document.getElementById("match-grid").classList.remove("hidden");
    document.getElementById("match-timer").textContent = "⏱️ 0.0s";
    document.getElementById("match-pairs").textContent = `0 / ${pairCount} matched`;
    updateBestTimeDisplay();
    renderMatchGrid();
  }

  function updateBestTimeDisplay() {
    const el = document.getElementById("match-best");
    if (state.bestMatchTime !== null) {
      el.textContent = `Best: ${state.bestMatchTime.toFixed(1)}s`;
    } else {
      el.textContent = "";
    }
  }

  function renderMatchGrid() {
    const grid = document.getElementById("match-grid");
    grid.innerHTML = state.matchTiles
      .map(
        (t, idx) => `
      <button class="match-tile ${t.type === "word" ? "is-word" : ""} ${t.matched ? "matched" : ""}" data-idx="${idx}" ${t.matched ? "disabled" : ""}>
        ${escapeHtml(t.text)}
      </button>
    `
      )
      .join("");

    grid.querySelectorAll(".match-tile").forEach((btn) => {
      btn.addEventListener("click", () => handleMatchClick(Number(btn.dataset.idx)));
    });
  }

  function handleMatchClick(idx) {
    if (state.matchLocked) return;
    const tile = state.matchTiles[idx];
    if (tile.matched) return;

    if (!state.matchStartTime) {
      state.matchStartTime = performance.now();
      state.matchTimerId = setInterval(() => {
        const elapsed = (performance.now() - state.matchStartTime) / 1000;
        document.getElementById("match-timer").textContent = `⏱️ ${elapsed.toFixed(1)}s`;
      }, 100);
    }

    const tileEls = document.querySelectorAll(".match-tile");

    if (state.matchSelected === null) {
      state.matchSelected = idx;
      tileEls[idx].classList.add("selected");
      return;
    }

    if (state.matchSelected === idx) {
      tileEls[idx].classList.remove("selected");
      state.matchSelected = null;
      return;
    }

    const firstIdx = state.matchSelected;
    const firstTile = state.matchTiles[firstIdx];

    if (firstTile.id === tile.id && firstTile.type !== tile.type) {
      // Match!
      firstTile.matched = true;
      tile.matched = true;
      tileEls[firstIdx].classList.remove("selected");
      tileEls[firstIdx].classList.add("matched");
      tileEls[firstIdx].disabled = true;
      tileEls[idx].classList.add("matched");
      tileEls[idx].disabled = true;

      state.matchSelected = null;
      state.matchMatchedCount += 1;
      document.getElementById("match-pairs").textContent = `${state.matchMatchedCount} / ${state.matchTotalPairs} matched`;

      if (state.matchMatchedCount === state.matchTotalPairs) {
        stopMatchTimer();
        const elapsed = (performance.now() - state.matchStartTime) / 1000;
        document.getElementById("match-timer").textContent = `⏱️ ${elapsed.toFixed(1)}s`;

        if (state.matchTotalPairs === 6 && (state.bestMatchTime === null || elapsed < state.bestMatchTime)) {
          state.bestMatchTime = elapsed;
          saveProgress();
          updateBestTimeDisplay();
        }

        document.getElementById("match-win-text").textContent = `You matched all ${state.matchTotalPairs} pairs in ${elapsed.toFixed(1)} seconds!`;
        setTimeout(() => {
          document.getElementById("match-grid").classList.add("hidden");
          document.getElementById("match-win").classList.remove("hidden");
        }, 350);
      }
    } else {
      // Mismatch — if one tile is a word and the other is a definition, log it in Error Bank
      if (firstTile.type !== tile.type) {
        const wordTile = firstTile.type === "word" ? firstTile : tile;
        const defTile = firstTile.type === "def" ? firstTile : tile;
        const otherWord = VOCAB_DATA.find((w) => w.id === defTile.id);
        const note = otherWord ? `Confused with “${otherWord.word}” (Match)` : "Missed in Match Game";
        recordError(wordTile.id, note);
      }

      state.matchLocked = true;
      tileEls[firstIdx].classList.remove("selected");
      tileEls[firstIdx].classList.add("wrong-flash");
      tileEls[idx].classList.add("wrong-flash");
      state.matchSelected = null;

      setTimeout(() => {
        tileEls[firstIdx].classList.remove("wrong-flash");
        tileEls[idx].classList.remove("wrong-flash");
        state.matchLocked = false;
      }, 420);
    }
  }

  // ==================== ERROR BANK ====================
  function renderErrorBank() {
    const entries = getErrorBankEntries();
    const emptyEl = document.getElementById("error-bank-empty");
    const contentEl = document.getElementById("error-bank-content");

    document.getElementById("eb-auto-clear").checked = state.autoClearErrors;

    if (entries.length === 0) {
      emptyEl.classList.remove("hidden");
      contentEl.classList.add("hidden");
      return;
    }

    emptyEl.classList.add("hidden");
    contentEl.classList.remove("hidden");

    const totalMisses = entries.reduce((sum, item) => sum + item.entry.misses, 0);
    document.getElementById("eb-stats-text").textContent =
      `${entries.length} ${entries.length === 1 ? "word" : "words"} • ${totalMisses} total ${totalMisses === 1 ? "miss" : "misses"}`;

    const matchBtn = document.getElementById("eb-match-btn");
    matchBtn.disabled = entries.length < 2;
    matchBtn.title = entries.length < 2 ? "Need at least 2 words in Error Bank to play Match" : "";

    const listEl = document.getElementById("error-bank-list");
    listEl.innerHTML = entries
      .map(({ wordObj: w, entry }) => {
        const isStarred = state.starred.has(w.id);
        return `
        <article class="word-row is-error" data-id="${w.id}">
          <div class="word-row-header">
            <div class="word-row-title">
              <span class="badge">Ch. ${w.chapter} &bull; #${w.id}</span>
              <h3>${escapeHtml(w.word)}</h3>
              <span class="miss-badge">Missed ${entry.misses}&times;</span>
            </div>
            <div class="word-row-actions">
              <button class="icon-btn eb-speak-btn" data-word="${escapeHtml(w.word)}" title="Pronounce" aria-label="Pronounce ${escapeHtml(w.word)}">🔊</button>
              <button class="icon-btn star-btn eb-star-btn ${isStarred ? "starred" : ""}" data-id="${w.id}" title="Star for review" aria-label="Star ${escapeHtml(w.word)}">${isStarred ? "★" : "☆"}</button>
              <button class="btn btn-sm btn-success eb-remove-btn" data-id="${w.id}" title="Remove from Error Bank">Got It ✓</button>
            </div>
          </div>
          ${entry.lastWrongAnswer ? `<div class="error-note">Last mistake: ${escapeHtml(entry.lastWrongAnswer)}</div>` : ""}
          <p class="word-row-def">${escapeHtml(w.definition)}</p>
          ${w.sentence ? `<p class="word-row-quote">${highlightSentence(w.sentence, w.highlight)}</p>` : ""}
        </article>
      `;
      })
      .join("");

    listEl.querySelectorAll(".eb-speak-btn").forEach((btn) => {
      btn.addEventListener("click", () => speakWord(btn.dataset.word));
    });

    listEl.querySelectorAll(".eb-star-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        toggleStar(Number(btn.dataset.id));
        renderErrorBank();
      });
    });

    listEl.querySelectorAll(".eb-remove-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        removeError(Number(btn.dataset.id));
        renderErrorBank();
      });
    });
  }

  // ==================== WORD LIST ====================
  function renderWordList(words) {
    const query = state.listSearch.trim().toLowerCase();
    const filtered = words.filter((w) => {
      if (!query) return true;
      return (
        w.word.toLowerCase().includes(query) ||
        w.definition.toLowerCase().includes(query) ||
        (w.sentence && w.sentence.toLowerCase().includes(query))
      );
    });

    const listEl = document.getElementById("word-list");
    listEl.classList.toggle("hide-defs", state.listHideDefs);

    if (filtered.length === 0) {
      listEl.innerHTML = `<p style="text-align:center;color:var(--text-muted);padding:2rem;">No matching words found.</p>`;
      return;
    }

    listEl.innerHTML = filtered
      .map((w) => {
        const isMastered = state.mastered.has(w.id);
        const isStarred = state.starred.has(w.id);
        return `
        <article class="word-row ${isMastered ? "is-mastered" : ""}" data-id="${w.id}">
          <div class="word-row-header">
            <div class="word-row-title">
              <span class="badge">Ch. ${w.chapter} &bull; #${w.id}</span>
              <h3>${escapeHtml(w.word)}</h3>
            </div>
            <div class="word-row-actions">
              <button class="icon-btn list-speak-btn" data-word="${escapeHtml(w.word)}" title="Pronounce" aria-label="Pronounce ${escapeHtml(w.word)}">🔊</button>
              <button class="icon-btn star-btn list-star-btn ${isStarred ? "starred" : ""}" data-id="${w.id}" title="Star for review" aria-label="Star ${escapeHtml(w.word)}">${isStarred ? "★" : "☆"}</button>
              <button class="btn btn-sm ${isMastered ? "btn-success is-active" : "btn-outline"} list-master-btn" data-id="${w.id}">${isMastered ? "Mastered ✓" : "Mark Mastered"}</button>
            </div>
          </div>
          <p class="word-row-def" title="${state.listHideDefs ? "Click to peek" : ""}">${escapeHtml(w.definition)}</p>
          ${w.sentence ? `<p class="word-row-quote">${highlightSentence(w.sentence, w.highlight)}</p>` : ""}
        </article>
      `;
      })
      .join("");

    listEl.querySelectorAll(".list-speak-btn").forEach((btn) => {
      btn.addEventListener("click", () => speakWord(btn.dataset.word));
    });

    listEl.querySelectorAll(".list-star-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        toggleStar(Number(btn.dataset.id));
        renderWordList(getFilteredWords());
      });
    });

    listEl.querySelectorAll(".list-master-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.id);
        setMastered(id, !state.mastered.has(id));
        renderWordList(getFilteredWords());
      });
    });

    listEl.querySelectorAll(".word-row-def").forEach((p) => {
      p.addEventListener("click", () => {
        if (state.listHideDefs) p.classList.toggle("revealed");
      });
    });
  }

  // ==================== EVENT LISTENERS ====================
  function bindEvents() {
    // Mode tabs
    document.querySelectorAll(".mode-tab").forEach((tab) => {
      tab.addEventListener("click", () => switchMode(tab.dataset.mode));
    });

    // Reset progress
    document.getElementById("reset-progress-btn").addEventListener("click", () => {
      if (!confirm("Reset all mastered words, stars, Error Bank, and best match time?")) return;
      state.mastered.clear();
      state.starred.clear();
      state.errorBank = {};
      state.bestMatchTime = null;
      saveProgress();
      renderProgress();
      renderChapterPills();
      updateErrorBankBadge();
      refreshCurrentMode();
    });

    // Empty state reset
    document.getElementById("empty-reset-btn").addEventListener("click", () => {
      state.chapterFilter = "all";
      renderChapterPills();
      refreshCurrentMode();
    });

    // Flashcard interactions
    const cardEl = document.getElementById("flashcard");
    cardEl.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      state.fcFlipped = !state.fcFlipped;
      cardEl.classList.toggle("flipped", state.fcFlipped);
    });

    document.getElementById("fc-prev-btn").addEventListener("click", prevFlashcard);
    document.getElementById("fc-next-btn").addEventListener("click", nextFlashcard);

    document.getElementById("fc-direction-btn").addEventListener("click", (e) => {
      state.fcDirection = state.fcDirection === "word-to-def" ? "def-to-word" : "word-to-def";
      e.target.textContent =
        state.fcDirection === "word-to-def" ? "Word → Definition" : "Definition → Word";
      state.fcFlipped = false;
      renderFlashcard();
    });

    document.getElementById("fc-shuffle-btn").addEventListener("click", (e) => {
      state.fcShuffled = !state.fcShuffled;
      e.target.classList.toggle("active-toggle", state.fcShuffled);
      e.target.textContent = state.fcShuffled ? "Shuffled 🔀" : "Shuffle";
      initFlashcards(getFilteredWords());
    });

    ["fc-speak-front", "fc-speak-back"].forEach((id) => {
      document.getElementById(id).addEventListener("click", (e) => {
        e.stopPropagation();
        const item = state.fcDeck[state.fcIndex];
        if (item) speakWord(item.word);
      });
    });

    ["fc-star-front", "fc-star-back"].forEach((id) => {
      document.getElementById(id).addEventListener("click", (e) => {
        e.stopPropagation();
        const item = state.fcDeck[state.fcIndex];
        if (!item) return;
        toggleStar(item.id);
        renderFlashcard();
      });
    });

    document.getElementById("fc-mastered-btn").addEventListener("click", () => {
      const item = state.fcDeck[state.fcIndex];
      if (!item) return;
      setMastered(item.id, true);
      state.starred.delete(item.id);
      saveProgress();
      renderChapterPills();
      nextFlashcard();
    });

    document.getElementById("fc-learning-btn").addEventListener("click", () => {
      const item = state.fcDeck[state.fcIndex];
      if (!item) return;
      setMastered(item.id, false);
      state.starred.add(item.id);
      saveProgress();
      renderChapterPills();
      nextFlashcard();
    });

    // Quiz events
    document.getElementById("quiz-type-select").addEventListener("change", (e) => {
      state.quizType = e.target.value;
      initQuiz(getFilteredWords());
    });

    document.getElementById("quiz-length-select").addEventListener("change", (e) => {
      state.quizLength = e.target.value;
      initQuiz(getFilteredWords());
    });

    document.getElementById("quiz-restart-btn").addEventListener("click", () => {
      initQuiz(getFilteredWords());
    });

    document.getElementById("quiz-speak-btn").addEventListener("click", () => {
      const q = state.quizQuestions[state.quizIndex];
      if (q) speakWord(q.word);
    });

    document.getElementById("quiz-next-btn").addEventListener("click", nextQuizQuestion);

    document.getElementById("summary-retry-btn").addEventListener("click", () => {
      initQuiz(getFilteredWords());
    });

    document.getElementById("summary-review-missed-btn").addEventListener("click", () => {
      initQuiz(getFilteredWords(), [...state.quizMissed]);
    });

    document.getElementById("summary-open-errors-btn").addEventListener("click", () => {
      switchMode("errors");
    });

    // Error Bank events
    document.getElementById("eb-start-quiz-btn").addEventListener("click", () => {
      state.chapterFilter = "all";
      renderChapterPills();
      switchMode("quiz");
    });

    document.getElementById("eb-quiz-btn").addEventListener("click", () => {
      state.chapterFilter = "errors";
      renderChapterPills();
      switchMode("quiz");
    });

    document.getElementById("eb-flashcards-btn").addEventListener("click", () => {
      state.chapterFilter = "errors";
      renderChapterPills();
      switchMode("flashcards");
    });

    document.getElementById("eb-match-btn").addEventListener("click", () => {
      if (getErrorBankEntries().length < 2) return;
      state.chapterFilter = "errors";
      renderChapterPills();
      switchMode("match");
    });

    document.getElementById("eb-clear-btn").addEventListener("click", () => {
      if (!confirm("Clear all words from the Error Bank?")) return;
      state.errorBank = {};
      saveProgress();
      renderChapterPills();
      updateErrorBankBadge();
      renderErrorBank();
    });

    document.getElementById("eb-auto-clear").addEventListener("change", (e) => {
      state.autoClearErrors = e.target.checked;
      saveProgress();
    });

    // Match events
    document.getElementById("match-new-btn").addEventListener("click", () => {
      initMatch(getFilteredWords());
    });
    document.getElementById("match-play-again-btn").addEventListener("click", () => {
      initMatch(getFilteredWords());
    });

    // Word List events
    document.getElementById("list-search").addEventListener("input", (e) => {
      state.listSearch = e.target.value;
      renderWordList(getFilteredWords());
    });

    document.getElementById("list-hide-defs").addEventListener("change", (e) => {
      state.listHideDefs = e.target.checked;
      renderWordList(getFilteredWords());
    });

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT" || e.target.tagName === "TEXTAREA") {
        return;
      }

      if (state.mode === "flashcards" && state.fcDeck.length > 0) {
        if (e.code === "Space") {
          e.preventDefault();
          state.fcFlipped = !state.fcFlipped;
          cardEl.classList.toggle("flipped", state.fcFlipped);
        } else if (e.key === "ArrowRight") {
          nextFlashcard();
        } else if (e.key === "ArrowLeft") {
          prevFlashcard();
        } else if (e.key.toLowerCase() === "m") {
          document.getElementById("fc-mastered-btn").click();
        } else if (e.key.toLowerCase() === "s") {
          const item = state.fcDeck[state.fcIndex];
          if (item) {
            toggleStar(item.id);
            renderFlashcard();
          }
        }
      } else if (state.mode === "quiz") {
        if (!state.quizAnswered && ["1", "2", "3", "4"].includes(e.key)) {
          const btn = document.querySelector(`.quiz-option[data-key="${e.key}"]`);
          if (btn) btn.click();
        } else if (state.quizAnswered && e.key === "Enter") {
          nextQuizQuestion();
        }
      }
    });
  }

  // Init
  loadProgress();
  bindEvents();
  renderProgress();
  renderChapterPills();
  updateErrorBankBadge();
  refreshCurrentMode();
})();

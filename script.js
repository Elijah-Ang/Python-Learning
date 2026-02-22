(() => {
  const chapters = (window.P4DA_CHAPTERS || []).slice();
  const concepts = (window.P4DA_CONCEPTS || []).slice();
  const chapterById = new Map(chapters.map((c) => [c.id, c]));
  const conceptById = new Map(concepts.map((c) => [c.id, c]));

  const els = {
    searchInput: document.getElementById('searchInput'),
    chapterFilters: document.getElementById('chapterFilters'),
    tagFilters: document.getElementById('tagFilters'),
    overviewMap: document.getElementById('overviewMap'),
    chapterBoard: document.getElementById('chapterBoard'),
    emptyState: document.getElementById('emptyState'),
    heroStats: document.getElementById('heroStats'),
    visibleCountPill: document.getElementById('visibleCountPill'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    denseModeBtn: document.getElementById('denseModeBtn'),
    expandAllBtn: document.getElementById('expandAllBtn'),
    collapseAllBtn: document.getElementById('collapseAllBtn'),
    toggleAllChaptersBtn: document.getElementById('toggleAllChaptersBtn'),
    clearTagsBtn: document.getElementById('clearTagsBtn'),
    focusPanel: document.getElementById('focusPanel'),
    closeFocusBtn: document.getElementById('closeFocusBtn'),
    focusChapter: document.getElementById('focusChapter'),
    focusTitle: document.getElementById('focusTitle'),
    focusContent: document.getElementById('focusContent')
  };

  const allTags = Array.from(new Set(concepts.flatMap((c) => c.tags))).sort();
  const state = {
    query: '',
    selectedChapters: new Set(chapters.map((c) => c.id)),
    selectedTags: new Set(),
    expandedConceptIds: new Set(),
    denseMode: localStorage.getItem('p4da_dense_mode') === '1',
    selectedConceptId: null
  };

  function init() {
    document.body.classList.toggle('dense', state.denseMode);
    els.denseModeBtn.setAttribute('aria-pressed', String(state.denseMode));

    renderFilterChips();
    renderTagChips();
    renderAll();
    bindEvents();
    hydrateFromHash();
  }

  function bindEvents() {
    els.searchInput.addEventListener('input', (e) => {
      state.query = e.target.value.trim().toLowerCase();
      renderAll();
    });

    els.resetFiltersBtn.addEventListener('click', () => {
      state.query = '';
      els.searchInput.value = '';
      state.selectedChapters = new Set(chapters.map((c) => c.id));
      state.selectedTags.clear();
      renderAll();
    });

    els.denseModeBtn.addEventListener('click', () => {
      state.denseMode = !state.denseMode;
      document.body.classList.toggle('dense', state.denseMode);
      els.denseModeBtn.setAttribute('aria-pressed', String(state.denseMode));
      localStorage.setItem('p4da_dense_mode', state.denseMode ? '1' : '0');
    });

    els.expandAllBtn.addEventListener('click', () => {
      getVisibleConcepts().forEach((c) => state.expandedConceptIds.add(c.id));
      renderBoard();
    });

    els.collapseAllBtn.addEventListener('click', () => {
      getVisibleConcepts().forEach((c) => state.expandedConceptIds.delete(c.id));
      renderBoard();
    });

    els.toggleAllChaptersBtn.addEventListener('click', () => {
      if (state.selectedChapters.size === chapters.length) {
        state.selectedChapters.clear();
      } else {
        state.selectedChapters = new Set(chapters.map((c) => c.id));
      }
      renderAll();
    });

    els.clearTagsBtn.addEventListener('click', () => {
      state.selectedTags.clear();
      renderAll();
    });

    els.chapterFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-chapter-chip]');
      if (!btn) return;
      const id = Number(btn.dataset.chapterChip);
      if (state.selectedChapters.has(id)) state.selectedChapters.delete(id);
      else state.selectedChapters.add(id);
      renderAll();
    });

    els.tagFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tag-chip]');
      if (!btn) return;
      const tag = btn.dataset.tagChip;
      if (state.selectedTags.has(tag)) state.selectedTags.delete(tag);
      else state.selectedTags.add(tag);
      renderAll();
    });

    els.overviewMap.addEventListener('click', (e) => {
      const tile = e.target.closest('[data-overview-chapter]');
      if (!tile) return;
      const chapterId = Number(tile.dataset.overviewChapter);
      const onlyThis = state.selectedChapters.size === 1 && state.selectedChapters.has(chapterId);
      state.selectedChapters = onlyThis
        ? new Set(chapters.map((c) => c.id))
        : new Set([chapterId]);
      renderAll();
      document.querySelector(`[data-chapter-section="${chapterId}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    els.chapterBoard.addEventListener('click', (e) => {
      const openBtn = e.target.closest('[data-open-concept]');
      if (openBtn) {
        openFocus(openBtn.dataset.openConcept);
        return;
      }

      const copyBtn = e.target.closest('[data-copy-syntax]');
      if (copyBtn) {
        copyConceptSyntax(copyBtn.dataset.copySyntax, copyBtn);
        return;
      }

      const cardShell = e.target.closest('[data-concept-card]');
      const clickedInteractive = e.target.closest('summary, button, a, input');
      if (cardShell && !clickedInteractive) {
        openFocus(cardShell.dataset.conceptCard);
      }
    });

    els.chapterBoard.addEventListener('toggle', (e) => {
      const details = e.target;
      if (!(details instanceof HTMLDetailsElement)) return;
      if (!details.matches('[data-concept-details]')) return;
      const id = details.dataset.conceptDetails;
      if (!id) return;
      if (details.open) state.expandedConceptIds.add(id);
      else state.expandedConceptIds.delete(id);
    }, true);

    els.focusPanel.addEventListener('click', (e) => {
      if (e.target.closest('[data-close-focus]')) {
        closeFocus();
        return;
      }
      const rel = e.target.closest('[data-related-open]');
      if (rel) {
        openFocus(rel.dataset.relatedOpen);
        scrollToConcept(rel.dataset.relatedOpen);
      }
    });

    els.closeFocusBtn.addEventListener('click', closeFocus);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeFocus();
    });

    window.addEventListener('hashchange', hydrateFromHash);
  }

  function hydrateFromHash() {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    const [kind, id] = hash.split('/');
    if (kind === 'concept' && conceptById.has(id)) {
      openFocus(id, { updateHash: false });
      scrollToConcept(id);
    }
  }

  function getVisibleConcepts() {
    return concepts.filter(matchesFilters);
  }

  function matchesFilters(concept) {
    if (!state.selectedChapters.has(concept.chapter)) return false;

    if (state.selectedTags.size) {
      for (const tag of state.selectedTags) {
        if (!concept.tags.includes(tag)) return false;
      }
    }

    if (!state.query) return true;
    const haystack = [
      concept.title,
      concept.syntax,
      concept.summary,
      concept.purpose,
      concept.tags.join(' '),
      concept.steps.join(' '),
      concept.example,
      concept.pitfalls.join(' ')
    ].join(' ').toLowerCase();

    return haystack.includes(state.query);
  }

  function renderAll() {
    renderFilterChips();
    renderTagChips();
    renderOverview();
    renderBoard();
    renderStats();
  }

  function renderFilterChips() {
    els.chapterFilters.innerHTML = chapters.map((chapter) => {
      const active = state.selectedChapters.has(chapter.id);
      return `
        <button
          type="button"
          class="chip chapter-accent-${chapter.color}"
          data-kind="chapter"
          data-active="${active}"
          data-chapter-chip="${chapter.id}"
          aria-pressed="${active}"
        >
          Ch ${chapter.id}
        </button>`;
    }).join('');
  }

  function renderTagChips() {
    els.tagFilters.innerHTML = allTags.map((tag) => {
      const active = state.selectedTags.has(tag);
      return `
        <button type="button" class="chip" data-active="${active}" data-tag-chip="${escapeHtml(tag)}" aria-pressed="${active}">
          ${escapeHtml(tag)}
        </button>`;
    }).join('');
  }

  function renderOverview() {
    const visible = getVisibleConcepts();
    const visibleByChapter = groupBy(visible, (c) => c.chapter);

    els.overviewMap.innerHTML = chapters.map((chapter) => {
      const chapterConcepts = concepts.filter((c) => c.chapter === chapter.id);
      const chapterVisible = visibleByChapter.get(chapter.id) || [];
      const active = state.selectedChapters.has(chapter.id);
      const syntaxPreview = (chapterVisible[0] || chapterConcepts[0])?.syntax || 'No syntax';

      return `
        <button type="button" class="overview-tile" data-overview-chapter="${chapter.id}" data-active="${active}">
          <div class="overview-tile__meta">
            <span class="pill chapter-accent-${chapter.color}">Chapter ${chapter.id}</span>
            <span>${chapterVisible.length}/${chapterConcepts.length}</span>
          </div>
          <h3>${escapeHtml(chapter.title)}</h3>
          <code>${escapeHtml(oneLine(syntaxPreview))}</code>
        </button>`;
    }).join('');
  }

  function renderBoard() {
    const visible = getVisibleConcepts();
    const visibleIds = new Set(visible.map((c) => c.id));
    // Drop expanded state for currently hidden cards to keep UI predictable.
    state.expandedConceptIds.forEach((id) => {
      if (!visibleIds.has(id)) state.expandedConceptIds.delete(id);
    });

    const visibleByChapter = groupBy(visible, (c) => c.chapter);

    els.chapterBoard.innerHTML = chapters.map((chapter) => {
      const chapterConcepts = visibleByChapter.get(chapter.id) || [];
      const hidden = chapterConcepts.length === 0;
      return `
        <section class="chapter-section" data-chapter-section="${chapter.id}" ${hidden ? 'hidden' : ''}>
          <header class="chapter-section__head">
            <div class="chapter-section__title">
              <span class="chapter-dot" style="background: var(--${chapter.color})"></span>
              <div>
                <h3>Chapter ${chapter.id}</h3>
                <p>${escapeHtml(chapter.title)}</p>
              </div>
            </div>
            <span class="pill">${chapterConcepts.length} concept${chapterConcepts.length === 1 ? '' : 's'}</span>
          </header>
          <div class="chapter-section__grid">
            ${chapterConcepts.map(renderConceptCard).join('')}
          </div>
        </section>`;
    }).join('');

    els.emptyState.hidden = visible.length !== 0;

    // Keep focus card selection style in sync after rerender.
    if (state.selectedConceptId) {
      const selectedCard = els.chapterBoard.querySelector(`[data-concept-card="${cssEscape(state.selectedConceptId)}"]`);
      if (selectedCard) selectedCard.dataset.selected = 'true';
    }
  }

  function renderConceptCard(concept) {
    const chapter = chapterById.get(concept.chapter);
    const isExpanded = state.expandedConceptIds.has(concept.id);
    const isSelected = state.selectedConceptId === concept.id;

    return `
      <article class="concept-card" data-concept-card="${concept.id}" data-selected="${isSelected}">
        <div class="concept-card__head">
          <div class="concept-card__titlewrap">
            <div class="pill chapter-accent-${chapter.color}">Ch ${chapter.id}</div>
            <h4>${escapeHtml(concept.title)}</h4>
            <p class="concept-card__summary">${escapeHtml(concept.summary)}</p>
          </div>
          <div class="concept-card__actions">
            <button type="button" class="copy-btn" data-copy-syntax="${concept.id}">Copy</button>
            <button type="button" class="concept-card__open" data-open-concept="${concept.id}">Open Guide</button>
          </div>
        </div>

        <div class="syntax-block" aria-label="Quick syntax">
          <pre>${escapeHtml(concept.syntax)}</pre>
        </div>

        <div class="concept-card__tags">
          ${concept.tags.slice(0, 4).map((tag) => `<span class="tag-badge">${escapeHtml(tag)}</span>`).join('')}
        </div>

        <details data-concept-details="${concept.id}" ${isExpanded ? 'open' : ''}>
          <summary>Expand inline explanation</summary>
          <div class="card-details__body">
            <p><strong>What it does:</strong> ${escapeHtml(concept.purpose)}</p>
            <div>
              <strong>How to write it:</strong>
              <ul>${concept.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ul>
            </div>
            <div>
              <strong>Watch for:</strong>
              <ul>${concept.pitfalls.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
            </div>
          </div>
        </details>
      </article>`;
  }

  function renderStats() {
    const visible = getVisibleConcepts();
    const syntaxCount = visible.length;
    const selectedChCount = state.selectedChapters.size;
    const stats = [
      `${concepts.length} concept cards total`,
      `${syntaxCount} visible`,
      `${chapters.length} chapters mapped`,
      state.selectedTags.size ? `${state.selectedTags.size} tag filter${state.selectedTags.size === 1 ? '' : 's'} active` : 'No tag filter',
      state.query ? `Search: “${state.query}”` : 'Search off'
    ];

    els.heroStats.innerHTML = stats.map((s) => `<span class="pill">${escapeHtml(s)}</span>`).join('');
    els.visibleCountPill.textContent = `${syntaxCount} visible / ${concepts.length} total · ${selectedChCount} chapter${selectedChCount === 1 ? '' : 's'} selected`;
  }

  function openFocus(id, options = {}) {
    const concept = conceptById.get(id);
    if (!concept) return;
    state.selectedConceptId = id;

    const chapter = chapterById.get(concept.chapter);
    els.focusChapter.textContent = `Chapter ${chapter.id} · ${chapter.title}`;
    els.focusTitle.textContent = concept.title;
    els.focusContent.innerHTML = `
      <section class="focus-section">
        <h3>Quick Syntax</h3>
        <div class="code-block"><pre>${escapeHtml(concept.syntax)}</pre></div>
      </section>
      <section class="focus-section">
        <h3>What It Is For</h3>
        <p>${escapeHtml(concept.summary)}</p>
        <p style="margin-top:0.45rem;">${escapeHtml(concept.purpose)}</p>
      </section>
      <section class="focus-section">
        <h3>How It Is Written (Step-by-Step)</h3>
        <ul>${concept.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ul>
      </section>
      <section class="focus-section">
        <h3>Example</h3>
        <div class="code-block"><pre>${escapeHtml(concept.example)}</pre></div>
      </section>
      <section class="focus-section">
        <h3>Common Mistakes / Gotchas</h3>
        <ul>${concept.pitfalls.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
      </section>
      <section class="focus-section">
        <h3>Tags</h3>
        <div class="link-row">${concept.tags.map((tag) => `<button class="link-pill" type="button" data-tag-chip="${escapeHtml(tag)}">#${escapeHtml(tag)}</button>`).join('')}</div>
      </section>
      <section class="focus-section">
        <h3>Related Concepts</h3>
        <div class="link-row">
          ${concept.related.map((relId) => {
            const rel = conceptById.get(relId);
            if (!rel) return '';
            return `<button class="link-pill" type="button" data-related-open="${rel.id}">${escapeHtml(rel.title)}</button>`;
          }).join('') || '<p class="muted">No linked concepts yet.</p>'}
        </div>
      </section>`;

    els.focusPanel.dataset.open = 'true';
    els.focusPanel.setAttribute('aria-hidden', 'false');

    if (options.updateHash !== false) {
      window.history.replaceState(null, '', `#concept/${id}`);
    }

    renderBoard();
  }

  function closeFocus() {
    if (els.focusPanel.dataset.open !== 'true') return;
    els.focusPanel.dataset.open = 'false';
    els.focusPanel.setAttribute('aria-hidden', 'true');
    state.selectedConceptId = null;
    if (window.location.hash.startsWith('#concept/')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    renderBoard();
  }

  async function copyConceptSyntax(id, button) {
    const concept = conceptById.get(id);
    if (!concept) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(concept.syntax);
      } else {
        fallbackCopy(concept.syntax);
      }
      button.dataset.copied = 'true';
      button.textContent = 'Copied';
      window.setTimeout(() => {
        button.dataset.copied = 'false';
        button.textContent = 'Copy';
      }, 1000);
    } catch {
      button.textContent = 'Copy failed';
      window.setTimeout(() => { button.textContent = 'Copy'; }, 1200);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'absolute';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }

  function scrollToConcept(id) {
    const card = els.chapterBoard.querySelector(`[data-concept-card="${cssEscape(id)}"]`);
    if (!card) return;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.dataset.selected = 'true';
  }

  function groupBy(items, keyFn) {
    const out = new Map();
    for (const item of items) {
      const key = keyFn(item);
      const arr = out.get(key);
      if (arr) arr.push(item);
      else out.set(key, [item]);
    }
    return out;
  }

  function oneLine(text) {
    return String(text).replace(/\s+/g, ' ').trim();
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(value);
    return String(value).replace(/([ #;?%&,.+*~\\':"!^$\[\]()=>|/@])/g, '\\$1');
  }

  // Delegate tag-click behavior in the focus panel to reuse main filter state.
  document.addEventListener('click', (e) => {
    const tagBtn = e.target.closest('#focusContent [data-tag-chip]');
    if (!tagBtn) return;
    const tag = tagBtn.dataset.tagChip;
    if (state.selectedTags.has(tag)) state.selectedTags.delete(tag);
    else state.selectedTags.add(tag);
    renderAll();
  });

  init();
})();

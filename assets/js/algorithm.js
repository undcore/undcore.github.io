/*
 * algorithm.js — 알고리즘 도감 페이지 컨트롤러
 * 인덱스 그리드 렌더링 + 해시 라우팅(#항목id)으로 상세 뷰 전환
 */
(function () {
  'use strict';

  var grid = document.getElementById('fg-grid');
  var indexView = document.getElementById('fg-index');
  var detailView = document.getElementById('fg-detail');
  var miniControllers = [];
  var detailController = null;
  var extraControllers = [];
  var currentEntry = null;
  var currentLang = 'cpp';

  /* ---------- 구문 하이라이팅 (외부 라이브러리 없이 경량 토크나이저) ---------- */

  function renderCode(lang) {
    if (!currentEntry) return;
    currentLang = lang;
    document.getElementById('fg-detail-code').innerHTML = highlightCode(
      currentEntry.code[lang].join('\n'),
      lang
    );
    document.querySelectorAll('.fg-code-tabs button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.lang === lang));
    });
  }

  function entryById(id) {
    for (var k = 0; k < VIZ_CATALOG.length; k++) {
      if (VIZ_CATALOG[k].id === id) return VIZ_CATALOG[k];
    }
    return null;
  }

  /* ---------- 인덱스 뷰 ---------- */

  var cardRefs = [];

  function buildTabs() {
    var tabs = document.getElementById('fg-tabs');
    var preferredOrder = ['Searching', 'Sorting', 'Graph'];
    var categories = [];
    VIZ_CATALOG.forEach(function (entry) {
      if (categories.indexOf(entry.category) === -1) categories.push(entry.category);
    });
    categories.sort(function (a, b) {
      var ia = preferredOrder.indexOf(a);
      var ib = preferredOrder.indexOf(b);
      if (ia === -1) ia = preferredOrder.length;
      if (ib === -1) ib = preferredOrder.length;
      return ia - ib;
    });

    function filter(category) {
      cardRefs.forEach(function (ref) {
        ref.el.style.display = category === 'all' || ref.category === category ? '' : 'none';
      });
      tabs.querySelectorAll('button').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.category === category));
      });
    }

    ['all'].concat(categories).forEach(function (category) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toggle';
      btn.dataset.category = category;
      btn.textContent = category === 'all' ? 'All' : category;
      btn.addEventListener('click', function () {
        filter(category);
      });
      tabs.appendChild(btn);
    });

    filter('all');
  }

  function complexityText(entry) {
    if (entry.best && entry.worst) {
      if (entry.best === entry.worst) {
        return '최적·최악 ' + entry.best;
      }
      return '최적 ' + entry.best + ' · 최악 ' + entry.worst;
    }
    return entry.complexity;
  }

  function buildCards() {
    VIZ_CATALOG.forEach(function (entry) {
      var card = document.createElement('a');
      card.className = 'fg-card';
      card.href = '#' + entry.id;
      card.innerHTML =
        '<div class="fg-card-canvas"><canvas aria-hidden="true"></canvas></div>' +
        '<h2>' + entry.title + '</h2>' +
        '<p class="fg-ko">' + entry.ko + '</p>' +
        '<p class="fg-cost">' + complexityText(entry) + '</p>';

      grid.appendChild(card);
      cardRefs.push({ el: card, category: entry.category });
      var ctrl = VizEngine.mount(card.querySelector('canvas'), entry.id, { forceAutoplay: true });
      if (ctrl) miniControllers.push(ctrl);
    });
  }

  /* ---------- 상세 뷰 ---------- */

  function openDetail(entry) {
    document.getElementById('fg-detail-cat').textContent = entry.category;
    document.getElementById('fg-detail-title').textContent = entry.title;
    document.getElementById('fg-detail-ko').textContent = entry.ko;
    document.getElementById('fg-detail-note').textContent = entry.note;
    document.title = entry.title + ' | undcore';

    var facts = [['최적', entry.best || entry.complexity], ['최악', entry.worst || entry.complexity]];
    if (entry.tags.length) facts.push(['성질', entry.tags.join(', ')]);
    document.getElementById('fg-detail-facts').innerHTML = facts
      .map(function (fact) {
        return '<div><dt>' + fact[0] + '</dt><dd>' + fact[1] + '</dd></div>';
      })
      .join('');

    currentEntry = entry;
    renderCode(currentLang);

    indexView.hidden = true;
    detailView.hidden = false;
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.getElementById('fg-detail-title').focus({ preventScroll: true });

    var canvas = document.getElementById('fg-detail-canvas');
    detailController = VizEngine.mount(canvas, entry.id);
    speedButtons.forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.speed === '1'));
    });
    syncPlayButton();

    // 보조 캔버스 (extras)
    var extrasBox = document.getElementById('fg-extras');
    extrasBox.innerHTML = '';
    extraControllers = [];
    (entry.extras || []).forEach(function (extra) {
      var card = document.createElement('div');
      card.className = 'fg-extra';
      card.innerHTML =
        '<h2 class="fg-extra-title">' + extra.title + '</h2>' +
        '<div class="fg-extra-canvas"><canvas></canvas></div>' +
        '<p class="fg-extra-cap">' + extra.caption + '</p>';
      extrasBox.appendChild(card);
      var ctrl = VizEngine.mount(card.querySelector('canvas'), extra.module, { forceAutoplay: true });
      if (ctrl) extraControllers.push(ctrl);
    });
  }

  function closeDetail() {
    var closing = currentEntry;
    currentEntry = null;
    document.title = 'Algorithm | undcore';
    if (detailController) {
      detailController.destroy();
      detailController = null;
    }
    extraControllers.forEach(function (ctrl) {
      ctrl.destroy();
    });
    extraControllers = [];
    detailView.hidden = true;
    indexView.hidden = false;
    // 보고 있던 표본의 자리로 돌아간다
    if (closing) {
      var card = grid.querySelector('a[href="#' + closing.id + '"]');
      card.scrollIntoView({ block: 'center', behavior: 'instant' });
      card.focus({ preventScroll: true });
    }
  }

  /* ---------- 컨트롤 ---------- */

  document.querySelectorAll('.fg-code-tabs button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      renderCode(btn.dataset.lang);
    });
  });

  var playButton = document.getElementById('fg-play');
  var restartButton = document.getElementById('fg-restart');
  var speedButtons = document.querySelectorAll('.fg-speed button');

  function syncPlayButton() {
    if (!detailController) return;
    playButton.textContent = detailController.isPlaying() ? '일시정지' : '재생';
  }

  playButton.addEventListener('click', function () {
    if (!detailController) return;
    detailController.toggle();
    syncPlayButton();
  });

  restartButton.addEventListener('click', function () {
    if (!detailController) return;
    detailController.restart();
    detailController.play();
    syncPlayButton();
  });

  speedButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!detailController) return;
      detailController.setSpeed(parseFloat(btn.dataset.speed));
      speedButtons.forEach(function (b) {
        b.setAttribute('aria-pressed', String(b === btn));
      });
    });
  });

  /* ---------- 라우팅 ---------- */

  function route() {
    var id = location.hash.replace(/^#/, '');
    var entry = id && entryById(id);
    if (entry) {
      if (detailController) detailController.destroy();
      extraControllers.forEach(function (ctrl) {
        ctrl.destroy();
      });
      openDetail(entry);
    } else {
      closeDetail();
    }
  }

  buildCards();
  buildTabs();
  window.addEventListener('hashchange', route);
  route();
})();

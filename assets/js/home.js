/*
 * home.js — 스크롤 없는 첫 화면
 * 세 판(Study, Build, Write)을 누르면 그 별자리가 화면 전체로 열린다.
 * 넓은 화면에서는 목록이 별 옆 이름표가 되고, 좁은 화면에서는 글 아래 목록으로 남는다.
 * 주소: #study, #build, #write, 그리고 프로젝트 id(#tllgo 등)
 */
(function () {
  'use strict';

  // HTML이 붙인 버전(?v=)을 나중에 불러오는 파일에도 그대로 쓴다
  var version = new URL(document.currentScript.src).search;
  var shelf = document.querySelector('.shelf');
  var panels = Array.from(shelf.querySelectorAll('.panel'));
  var profile = shelf.querySelector('.profile');
  var works = Array.from(document.querySelectorAll('.works li'));
  var picks = Array.from(document.querySelectorAll('.picker a'));
  var stacked = window.matchMedia('(max-width: 860px)');
  var open = -1;
  var links = Array.from(document.querySelectorAll('.guide-list a'));
  var topics = Array.from(document.querySelectorAll('.topics span'));
  var maps = Array.from(document.querySelectorAll('.map'));
  var labels = [topics, picks, links];
  var sections = Array.from(document.querySelectorAll('.sections a'));
  labels.forEach(function (list) {
    list.forEach(function (label, i) {
      label.dataset.star = i;
    });
  });
  works.forEach(function (work, i) {
    work.querySelector('a').dataset.star = i;
  });
  function nameOf(link) {
    return (link.querySelector('b') || link).textContent;
  }
  var sky = window.createSky(shelf.querySelector('.sky'), [
    topics.map(nameOf),
    picks.map(nameOf),
    links.map(nameOf)
  ], function (x, y) {
    // 이름표는 별과 함께 움직인다
    if (open > -1 && !stacked.matches) maps[open].style.transform = 'translate(' + x + 'px,' + y + 'px)';
  });

  /* ---------- 판 배치 ---------- */

  function layout() {
    var vertical = stacked.matches;
    var width = shelf.clientWidth;
    var height = shelf.clientHeight;
    var band = profile.offsetHeight;
    var third = vertical ? (height - band) / 3 : width / 3;
    var root = getComputedStyle(document.documentElement);
    var head = parseFloat(root.getPropertyValue('--head')) * parseFloat(root.fontSize);
    var pad = parseFloat(getComputedStyle(panels[0]).paddingLeft);
    var edge = 14;

    var cover = panels.map(function (panel, i) {
      var word = panel.querySelector('.word');
      var lede = panel.querySelector('.lede');
      if (vertical) {
        var x = Math.max(word.offsetWidth, lede.offsetWidth) + pad + 20;
        return { x: x, y: band + i * third + 20, w: width - x - 22, h: third - 40 };
      }
      var top = band + 34;
      return { x: i * third + pad + edge, y: top, w: third - (pad + edge) * 2, h: Math.max(20, word.offsetTop - top - 26) };
    });
    var regions = cover;

    panels.forEach(function (panel, i) {
      var word = panel.querySelector('.word');
      var shift = open === -1 ? (vertical ? band : 0) + i * third : 0;
      panel.style.transform = 'translate' + (vertical ? 'Y(' : 'X(') + shift + 'px)';
      word.style.transform = open === -1
        ? ''
        : 'translateY(' + ((vertical ? 14 : pad) - word.offsetTop) + 'px) scale(' + head / word.offsetHeight + ')';
    });
    if (open > -1) {
      // 연 별자리는 오른쪽을 채우고, 나머지는 화면 밖 양옆에서 기다린다
      regions = panels.map(function (panel, i) {
        var word = panel.querySelector('.word');
        var left = pad * 2 + (word.offsetWidth * head) / word.offsetHeight + 16;
        var region = vertical
          ? { x: left, y: 20, w: width - left - pad - 6, h: 92 }
          : { x: width * 0.54, y: height * 0.09, w: width * 0.38, h: height * 0.8 };
        region.x += (i - open) * width;
        return region;
      });
    }
    var target = open === -1 ? null : regions[open];
    sky.arrange({
      width: width,
      height: height,
      open: open,
      band: band,
      instant: shelf.classList.contains('still'),
      cover: cover,
      regions: regions,
      quiet: open === -1 ? {} : vertical ? { y: 150 } : { x: width * 0.47 },
      focus: target && { x: target.x + target.w / 2, y: target.y + target.h / 2 }
    });
    placeLabels(vertical || open === -1, width, height);
  }

  /* 이름표를 별 둘레의 여러 자리 가운데 선, 별, 다른 이름표와 덜 겹치는 쪽에 둔다 */
  function placeLabels(asList, width, height) {
    if (asList) {
      maps.forEach(function (map) {
        map.style.transform = '';
      });
      return;
    }
    var list = labels[open];
    var map = sky.targets(open);
    var boxes = [];
    list.forEach(function (label) {
      label.classList.remove('narrow');
    });
    var sizes = list.map(measure);
    function measure(label) {
      return { w: label.offsetWidth, h: label.offsetHeight };
    }
    function overlap(a, b) {
      return Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
        Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    }
    function crossed(box, p, q) {
      var hits = 0;
      for (var t = 0; t <= 1; t += 0.02) {
        var x = p.x + (q.x - p.x) * t;
        var y = p.y + (q.y - p.y) * t;
        if (x > box.x && x < box.x + box.w && y > box.y && y < box.y + box.h) hits++;
      }
      return hits;
    }
    function options(i) {
      var s = map.stars[i];
      var w = sizes[i].w;
      var h = sizes[i].h;
      var g = map.size + 7;
      return [
        [s.x + g, s.y - h / 2], [s.x - g - w, s.y - h / 2],
        [s.x - w / 2, s.y + g], [s.x - w / 2, s.y - g - h],
        [s.x + g / 2, s.y + g / 2], [s.x - g / 2 - w, s.y + g / 2],
        [s.x + g / 2, s.y - g / 2 - h], [s.x - g / 2 - w, s.y - g / 2 - h],
        [s.x + g, s.y + g / 2], [s.x + g, s.y - g / 2 - h],
        [s.x - g - w, s.y + g / 2], [s.x - g - w, s.y - g / 2 - h],
        [s.x - w * 0.25, s.y + g], [s.x - w * 0.75, s.y + g],
        [s.x - w * 0.25, s.y - g - h], [s.x - w * 0.75, s.y - g - h]
      ].map(function (at) {
        return { x: at[0], y: at[1], w: w, h: h };
      });
    }
    function cost(box, i, rank) {
      var sum = rank * 0.5;
      if (box.x < width * 0.48 || box.x + box.w > width - 12 || box.y < 8 || box.y + box.h > height - 8) sum += 400;
      sum += crossings(box) * 12;
      map.stars.forEach(function (s, k) {
        if (k !== i && overlap(box, { x: s.x - 8, y: s.y - 8, w: 16, h: 16 })) sum += 60;
      });
      boxes.forEach(function (other, k) {
        if (k !== i && overlap(box, other)) sum += 200;
      });
      return sum;
    }
    function crossings(box) {
      return map.edges.reduce(function (sum, e) {
        return sum + crossed(box, map.stars[e[0]], map.stars[e[1]]);
      }, 0);
    }
    for (var pass = 0; pass < 6; pass++) {
      // 그래도 선에 걸리는 이름표는 두 줄로 접어 다시 찾는다
      if (pass === 3) {
        list.forEach(function (label, i) {
          if (!crossings(boxes[i])) return;
          label.classList.add('narrow');
          sizes[i] = measure(label);
        });
      }
      list.forEach(function (_, i) {
        var best = Infinity;
        options(i).forEach(function (box, rank) {
          var c = cost(box, i, rank);
          if (c < best) {
            best = c;
            boxes[i] = box;
          }
        });
      });
    }
    list.forEach(function (label, i) {
      label.style.transform = 'translate(' + Math.round(boxes[i].x) + 'px,' + Math.round(boxes[i].y) + 'px)';
    });
  }

  function jump(action) {
    shelf.classList.add('still');
    action();
    shelf.getBoundingClientRect();
    shelf.classList.remove('still');
  }

  function render() {
    var id = decodeURIComponent(location.hash.slice(1));
    var project = works.findIndex(function (work) {
      return work.dataset.id === id;
    });
    open = project > -1 ? 1 : ['study', 'build', 'write'].indexOf(id);
    if (open === 1) pick(project);
    document.body.classList.toggle('opened', open > -1);
    sections.forEach(function (link, i) {
      if (i === open) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    panels.forEach(function (panel, i) {
      panel.classList.toggle('open', i === open);
      panel.querySelector('.inside').inert = i !== open;
      panel.querySelector('.word a').setAttribute('aria-expanded', String(i === open));
    });
    profile.inert = open > -1;
    layout();
    if (open === 2) startGuide();
    else stopGuide();
  }

  // 이력은 늘 모두 보이고, 고른 것만 설명이 펼쳐진다
  function pick(index) {
    works.forEach(function (work, i) {
      work.querySelector('.detail').hidden = i !== index;
      work.querySelector('a').setAttribute('aria-expanded', String(i === index));
      if (i === index) picks[i].setAttribute('aria-current', 'true');
      else picks[i].removeAttribute('aria-current');
    });
    sky.choose(1, index);
  }

  function go(hash, instantly, replace) {
    if (location.hash === hash) return;
    history[replace ? 'replaceState' : 'pushState'](null, '', hash || location.pathname);
    if (instantly) jump(render);
    else render();
  }

  document.addEventListener('click', function (event) {
    var link = event.target.closest('a');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    var href = link.getAttribute('href');
    var toCover = link.classList.contains('wordmark');
    if (!toCover && href[0] !== '#') return;
    event.preventDefault();
    // 이미 펼친 판의 단어를 누르면 처음 화면으로 돌아간다. 키보드(detail 0)는 바로 바뀐다
    var closing = toCover || (link.getAttribute('aria-expanded') === 'true');
    if (closing && link.closest('.works')) href = '#build';
    else if (closing) href = '';
    go(href, event.detail === 0);
  });
  /* 별 위에서는 이름이 뜨고, 누르면 그 항목이 열린다 */
  function starAt(event) {
    var box = shelf.getBoundingClientRect();
    return sky.hit(event.clientX - box.left, event.clientY - box.top - shelf.clientTop);
  }
  shelf.addEventListener('pointermove', function (event) {
    var box = shelf.getBoundingClientRect();
    sky.lean({ x: event.clientX - box.left, y: event.clientY - box.top });
    if (event.pointerType !== 'mouse') return;
    var star = starAt(event);
    var label = event.target.closest('[data-star]');
    if (label && open > -1) star = { cell: open, star: +label.dataset.star };
    var panel = panels.indexOf(event.target.closest('.panel'));
    shelf.classList.toggle('on-star', !!star);
    sky.point(star, panel === open ? -1 : panel);
  });
  shelf.addEventListener('pointerleave', function () {
    shelf.classList.remove('on-star');
    sky.point(null, -1);
    sky.lean(null);
  });
  shelf.addEventListener(
    'click',
    function (event) {
      var star = event.detail && starAt(event);
      if (!star || (open > -1 && event.target.closest('a, .text'))) return;
      event.preventDefault();
      event.stopPropagation();
      if (star.cell === 2) show(links[star.star]);
      if (star.cell === open && open !== 1) return;
      go(['#study', picks[star.star] && picks[star.star].hash, '#write'][star.cell]);
    },
    true
  );
  /* 휠과 옆으로 밀기: 처음 화면 → Study → Build → Write */
  function step(by) {
    var next = Math.max(-1, Math.min(2, open + by));
    if (next !== open) go(['', '#study', '#build', '#write'][next + 1], false, true);
  }
  var wheelSum = 0;
  var wheelAt = 0;
  var resting = 0;
  shelf.addEventListener(
    'wheel',
    function (event) {
      if (event.ctrlKey || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
      // 안쪽에 더 읽을 글이 있으면 그 글을 먼저 스크롤한다
      for (var el = event.target; el && el !== shelf; el = el.parentElement) {
        var room = el.scrollHeight - el.clientHeight;
        if (room > 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) {
          if (event.deltaY > 0 ? el.scrollTop < room - 1 : el.scrollTop > 0) {
            resting = event.timeStamp + 250;
            return;
          }
        }
      }
      // 트랙패드의 관성은 한 번의 움직임으로 센다
      var pause = event.timeStamp - wheelAt;
      wheelAt = event.timeStamp;
      if (event.timeStamp < resting) return;
      if (pause > 200) wheelSum = 0;
      wheelSum += event.deltaY * (event.deltaMode ? 30 : 1);
      if (Math.abs(wheelSum) < 50) return;
      step(wheelSum > 0 ? 1 : -1);
      wheelSum = 0;
      resting = event.timeStamp + 900;
    },
    { passive: true }
  );
  var touch = null;
  shelf.addEventListener(
    'touchstart',
    function (event) {
      touch = event.touches.length === 1 ? event.touches[0] : null;
    },
    { passive: true }
  );
  shelf.addEventListener('touchend', function (event) {
    if (!touch) return;
    var dx = event.changedTouches[0].clientX - touch.clientX;
    var dy = event.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) step(dx < 0 ? 1 : -1);
    touch = null;
  });
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape' || open === -1) return;
    var word = panels[open].querySelector('.word a');
    go('', true);
    word.focus();
  });
  window.addEventListener('popstate', render);

  /* ---------- Study: 한 번에 하나만 ---------- */

  var tabs = Array.from(document.querySelectorAll('[data-show]'));
  function showTab(chosen) {
    tabs.forEach(function (tab) {
      tab.setAttribute('aria-pressed', String(tab === chosen));
      document.getElementById(tab.dataset.show).hidden = tab !== chosen;
    });
  }
  tabs[0].parentElement.hidden = false;
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      showTab(tab);
    });
  });
  showTab(tabs[0]);

  /* ---------- 알고리즘 미리보기 ---------- */

  var guide = document.querySelector('.guide');
  var canvas = guide.querySelector('canvas');
  var caption = guide.querySelector('.meta');
  var loaded = {};
  var controller = null;
  var wanted = null;

  function load(src) {
    if (!loaded[src]) {
      loaded[src] = new Promise(function (resolve, reject) {
        var script = document.createElement('script');
        script.src = 'assets/js/viz/' + src + '.js' + version;
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
      });
    }
    return loaded[src];
  }

  function show(link) {
    var id = link.hash.slice(1);
    if (wanted === id) return;
    wanted = id;
    sky.choose(2, links.indexOf(link));
    guide.querySelector('h3').textContent = nameOf(link);
    caption.textContent = link.querySelector('span').textContent + '. ' + link.dataset.note + '.';
    links.forEach(function (l) {
      l.classList.toggle('showing', l === link);
    });
    if (lang) showCode();
    load('engine')
      .then(function () {
        return load(id);
      })
      .then(function () {
        if (wanted !== id) return;
        if (controller) controller.destroy();
        controller = window.VizEngine.mount(canvas, id, { speed: 2, forceAutoplay: true });
        if (open !== 2 || lang) controller.pause();
      })
      .catch(function () {
        wanted = null;
        caption.textContent = '미리보기를 불러오지 못했습니다. 도감에서는 볼 수 있습니다.';
      });
  }
  /* 그림과 언어별 코드 가운데 하나를 보여 준다. 알고리즘을 바꿔도 고른 언어는 유지된다 */
  var code = guide.querySelector('.code');
  var modes = Array.from(guide.querySelectorAll('[data-lang]'));
  var lang = '';
  function script(src) {
    return load('../' + src);
  }
  function showCode() {
    modes.forEach(function (mode) {
      mode.setAttribute('aria-pressed', String(mode.dataset.lang === lang));
    });
    canvas.hidden = !!lang;
    code.hidden = !lang;
    if (!lang) {
      if (controller && open === 2) controller.play();
      return;
    }
    if (controller) controller.pause();
    var id = wanted;
    var chosen = lang;
    Promise.all([load('catalog'), script('highlight')])
      .then(function () {
        if (id !== wanted || chosen !== lang) return;
        var entry = window.VIZ_CATALOG.find(function (item) {
          return item.id === id;
        });
        code.firstElementChild.innerHTML = window.highlightCode(entry.code[lang].join('\n'), lang);
        code.scrollTop = 0;
      })
      .catch(function () {
        code.firstElementChild.textContent = '코드를 불러오지 못했습니다. 새로 고침해 주세요.';
      });
  }
  modes[0].parentElement.hidden = false;
  modes.forEach(function (mode) {
    mode.addEventListener('click', function () {
      lang = mode.dataset.lang;
      showCode();
    });
  });

  function startGuide() {
    if (!wanted) show(links[0]);
    else if (controller && !lang) controller.play();
  }
  function stopGuide() {
    if (controller) controller.pause();
  }

  links.forEach(function (link) {
    // 이름을 누르면 고르기만 한다. 새 탭 열기 등은 링크 그대로 동작한다
    link.addEventListener('click', function (event) {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      show(link);
    });
  });

  /* ---------- 시작 ---------- */

  pick(-1);
  jump(render);
  new ResizeObserver(function () {
    jump(layout);
  }).observe(shelf);
  document.fonts.ready.then(function () {
    jump(layout);
  });
})();

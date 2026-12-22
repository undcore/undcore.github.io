/*
 * sky.js — 세 판을 가로지르는 별자리
 * 별은 실제 항목(주제, 프로젝트, 알고리즘)이고 선은 크루스칼로 구한 최소 신장 트리다.
 * 판마다 트리를 만든 뒤 이웃한 판끼리 가장 가까운 두 별을 주황색 선으로 잇는다.
 * 움직임이 끝나면 그리기를 멈춘다.
 */
(function () {
  'use strict';

  // 하늘 꼭대기는 같고, 아래로 갈수록 판마다 다른 빛이 돈다
  var ZENITH = '#101a30';
  var HORIZON = ['#1f3f78', '#30397a', '#17505f'];
  var GLOW = ['70, 120, 200', '92, 108, 208', '48, 140, 156'];
  var STAR = [247, 245, 239];
  var EDGE = [165, 200, 238];
  var ORANGE = 'rgb(240, 160, 112)';
  var LINE = 'rgb(74, 91, 124)';
  var MOVE = 900;
  var INTRO = 1900;
  var REACH = 24;

  function randomFrom(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }
  function mix(a, b, t) {
    return a + (b - a) * t;
  }
  function rgb(a, b, t) {
    return 'rgb(' + [0, 1, 2].map(function (i) {
      return Math.round(mix(a[i], b[i], t));
    }).join(',') + ')';
  }
  function easeOut(t) {
    return 1 - Math.pow(1 - clamp(t, 0, 1), 4);
  }
  // 밝은 별 하나를 미리 그려 둔다
  function starSprite(color) {
    var image = document.createElement('canvas');
    image.width = image.height = 64;
    var c = image.getContext('2d');
    var fill = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    fill.addColorStop(0, 'rgba(255,255,255,1)');
    fill.addColorStop(0.1, 'rgba(' + color + ',0.9)');
    fill.addColorStop(0.3, 'rgba(' + color + ',0.18)');
    fill.addColorStop(1, 'rgba(' + color + ',0)');
    c.fillStyle = fill;
    c.fillRect(0, 0, 64, 64);
    return image;
  }
  function distance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  // 서로 너무 붙지 않게 별을 뿌린다 (후보 중 가장 먼 자리 고르기)
  function scatter(count, random) {
    var points = [];
    while (points.length < count) {
      var best = null;
      var bestGap = -1;
      for (var i = 0; i < 14; i++) {
        var p = { x: random(), y: random() };
        var gap = points.reduce(function (m, q) {
          return Math.min(m, distance(p, q));
        }, 9);
        if (gap > bestGap) {
          bestGap = gap;
          best = p;
        }
      }
      points.push(best);
    }
    return points;
  }

  function spanningTree(points) {
    var root = points.map(function (_, i) {
      return i;
    });
    var all = [];
    points.forEach(function (p, a) {
      for (var b = a + 1; b < points.length; b++) all.push([a, b, distance(p, points[b])]);
    });
    all.sort(function (e, f) {
      return e[2] - f[2];
    });
    function find(i) {
      while (root[i] !== i) i = root[i];
      return i;
    }
    return all.filter(function (e) {
      var a = find(e[0]);
      var b = find(e[1]);
      if (a === b) return false;
      root[a] = b;
      return true;
    });
  }

  function treePath(edges, from, to) {
    var before = {};
    before[from] = from;
    var queue = [from];
    while (queue.length) {
      var at = queue.shift();
      if (at === to) break;
      edges.forEach(function (e) {
        var next = e[0] === at ? e[1] : e[1] === at ? e[0] : -1;
        if (next < 0 || next in before) return;
        before[next] = at;
        queue.push(next);
      });
    }
    var path = [to];
    while (path[0] !== from) path.unshift(before[path[0]]);
    return path;
  }

  /* groups: [[이름, …], …] 판 순서대로 */
  window.createSky = function (canvas, groups, onLean) {
    var ctx = canvas.getContext('2d');
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    var narrow = window.matchMedia('(max-width: 860px)');
    var random = randomFrom(20);
    var width = 0;
    var height = 0;
    var open = -1;
    var hot = -1;
    var hover = null;
    var introStart = 0;
    var moveStart = -1e9;
    var frame = 0;
    var last = 0;
    var bridges = [];
    var bridgeAlpha = 1;
    var quiet = {};
    var band = 0;
    // 커서를 따라 기우는 정도. 움직임이 멎으면 하늘도 서서히 멎는다
    var lean = { x: 0, y: 0, px: 0, py: 0, on: 0, toX: 0, toY: 0, toOn: 0 };
    var clock = 0;
    var energy = 0;
    var coolStar = starSprite('150, 195, 255');
    var warmStar = starSprite('255, 190, 140');
    var focus = null;
    var camera = { x: 0.5, y: 0.5, zoom: 1, pan: 0 };
    var cameraFrom = camera;
    var cameraTo = camera;

    var cells = groups.map(function (names) {
      return {
        units: scatter(names.length, random),
        stars: names.map(function (name) {
          return { name: name, x: 0, y: 0 };
        }),
        edges: [],
        lit: 0,
        full: 0,
        size: 4,
        chosen: -1,
        path: null,
        pathStart: 0
      };
    });
    // 은하수: 대각선 띠에 별이 몰린다
    var dust = Array.from({ length: 900 }, function (_, i) {
      var x = random() * 1.6 - 0.3;
      var y = random() * 1.4 - 0.2;
      if (i % 3) y = 0.95 - x * 0.75 + (random() + random() + random() - 1.5) * 0.3;
      return { x: x, y: y, depth: 0.15 + Math.pow(random(), 2.2) * 0.85, warm: random() > 0.88, phase: random() * 6.28, big: i % 25 ? 0 : 7 + random() * 11 };
    });

    // 화면 비율이 달라져도 별자리 모양이 같도록 기준 배치에서 한 번만 계산한다
    cells.forEach(function (cell) {
      cell.edges = spanningTree(place(cell, { x: 0, y: 0, w: 0.82, h: 1 }));
    });

    function place(cell, region) {
      return cell.units.map(function (u) {
        return { x: region.x + u.x * region.w, y: region.y + u.y * region.h };
      });
    }

    /* regions: 지금 별이 있을 자리, cover: 처음 화면에서의 자리(판을 잇는 선을 고르는 기준) */
    function arrange(next) {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = next.width;
      height = next.height;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      open = next.open;
      quiet = next.quiet;
      band = next.band;
      energy = 1;
      if (next.focus) focus = next.focus;
      hover = null;

      var covers = cells.map(function (cell, i) {
        return place(cell, next.cover[i]);
      });
      cells.forEach(function (cell, i) {
        var region = next.regions[i];
        cell.sizeFrom = cell.size;
        cell.sizeTo = clamp(Math.sqrt((region.w * region.h) / cell.stars.length) * 0.065, 1.5, 6);
        place(cell, region).forEach(function (p, k) {
          var star = cell.stars[k];
          star.fromX = star.x - lean.x * 12;
          star.fromY = star.y - lean.y * 8;
          star.toX = p.x;
          star.toY = p.y;
        });
      });
      bridges = [0, 1].map(function (i) {
        var best = null;
        covers[i].forEach(function (p, a) {
          covers[i + 1].forEach(function (q, b) {
            var d = distance(p, q);
            if (!best || d < best[2]) best = [a, b, d];
          });
        });
        return best;
      });

      cameraFrom = camera;
      cameraTo = open < 0
        ? { x: 0.5, y: 0.5, zoom: 1, pan: 0 }
        : { x: next.focus.x / width, y: next.focus.y / height, zoom: 1.7, pan: open - 1 };
      var now = performance.now();
      if (!introStart) introStart = reduced.matches ? -1e9 : now;
      moveStart = next.instant || reduced.matches ? -1e9 : now;
      wake();
    }

    function wake() {
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    }

    function line(a, b, t) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(mix(a.x, b.x, t), mix(a.y, b.y, t));
      ctx.stroke();
    }

    function draw(now) {
      frame = 0;
      var step = clamp((now - last) / 160, 0, 1);
      var elapsed = Math.min(0.05, (now - last) / 1000);
      last = now;
      var move = easeOut((now - moveStart) / MOVE);
      var born = (now - introStart) / INTRO;
      var burst = easeOut(born / 0.75);
      var busy = move < 1 || born < 1;
      function follow(value, goal) {
        if (reduced.matches || Math.abs(value - goal) < 0.01) return goal;
        busy = true;
        return mix(value, goal, step);
      }

      if (!reduced.matches) {
        energy = Math.max(0, energy - elapsed / 5);
        clock += elapsed * Math.min(1, energy * 2.5) * 2;
        var ease = 1 - Math.exp(-elapsed * 5);
        lean.x = mix(lean.x, lean.toX, ease);
        lean.y = mix(lean.y, lean.toY, ease);
        lean.on = mix(lean.on, lean.toOn, ease);
        if (energy) busy = true;
        onLean(lean.x * 12, lean.y * 8);
      }

      /* 칸 */
      var stacked = narrow.matches;
      function sky(i, x, y, w, h) {
        var fill = ctx.createLinearGradient(0, y, 0, y + h);
        fill.addColorStop(0, ZENITH);
        fill.addColorStop(1, HORIZON[i]);
        ctx.fillStyle = fill;
        ctx.fillRect(x, y, w, h);
      }
      function glow(i, x, y, radius, strength) {
        var fill = ctx.createRadialGradient(x, y, 0, x, y, radius);
        fill.addColorStop(0, 'rgba(' + GLOW[i] + ',' + strength + ')');
        fill.addColorStop(1, 'rgba(' + GLOW[i] + ',0)');
        ctx.fillStyle = fill;
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      }
      bridgeAlpha = follow(bridgeAlpha, open < 0 ? 1 : 0);
      cells.forEach(function (cell, i) {
        cell.lit = follow(cell.lit, open < 0 && i === hot ? 1 : 0);
        cell.full = follow(cell.full, open === i ? 1 : 0);
        cell.size = mix(cell.sizeFrom, cell.sizeTo, move);
        var x = stacked ? 0 : (i * width) / 3;
        var w = stacked ? width : width / 3;
        // 좁은 화면에서는 세 칸이 하나의 하늘을 나눠 갖는다
        if (stacked) {
          if (!i) sky(0, 0, 0, width, height);
        } else {
          // 소개 글이 있는 위쪽은 한 가지 남색으로 둔다
          if (!i) {
            ctx.fillStyle = ZENITH;
            ctx.fillRect(0, 0, width, height);
          }
          sky(i, x, band, w, height - band);
        }
        if (cell.lit) {
          ctx.fillStyle = 'rgba(' + GLOW[i] + ',' + cell.lit * 0.22 + ')';
          ctx.fillRect(x, stacked ? band + (i * (height - band)) / 3 : band, w, stacked ? (height - band) / 3 : height - band);
        }
      });
      cells.forEach(function (cell, i) {
        if (!cell.full) return;
        ctx.globalAlpha = cell.full;
        sky(i, 0, 0, width, height);
        glow(i, focus.x, focus.y, Math.max(width, height) * 0.42, 0.3);
        // 위쪽 띠와 이어지도록 꼭대기를 다시 어둡게
        var top = ctx.createLinearGradient(0, 0, 0, height * 0.3);
        top.addColorStop(0, ZENITH);
        top.addColorStop(1, 'rgba(16, 26, 48, 0)');
        ctx.fillStyle = top;
        ctx.fillRect(0, 0, width, height * 0.3);
      });
      ctx.globalAlpha = 1;

      /* 먼 별: 연 판을 중심으로 바깥으로 밀려난다 */
      camera = {
        pan: mix(cameraFrom.pan, cameraTo.pan, move),
        x: mix(cameraFrom.x, cameraTo.x, move),
        y: mix(cameraFrom.y, cameraTo.y, move),
        zoom: mix(cameraFrom.zoom, cameraTo.zoom, move)
      };
      ctx.lineCap = 'round';
      dust.forEach(function (d) {
        var scale = (1 + (camera.zoom - 1) * d.depth) * burst;
        var x = (camera.x + (d.x - camera.x) * scale - camera.pan * d.depth * 0.25) * width;
        var y = (camera.y + (d.y - camera.y) * scale) * height;
        x += (lean.x * 46 + Math.sin(clock * 0.16 + d.phase) * 9) * d.depth;
        y += (lean.y * 30 + Math.cos(clock * 0.13 + d.phase) * 7) * d.depth;
        // 커서 가까이의 별은 밝아지며 바깥으로 밀려난다
        var dx = x - lean.px;
        var dy = y - lean.py;
        var near = lean.on * clamp(1 - Math.hypot(dx, dy) / 170, 0, 1);
        if (near) {
          var push = (near * 26 * d.depth) / (Math.hypot(dx, dy) || 1);
          x += dx * push;
          y += dy * push;
        }
        // 글 뒤에는 먼 별을 두지 않는다
        var clear = open < 0 ? clamp((y - band) / 40, 0.15, 1) : quiet.x ? clamp((x - quiet.x) / 90, 0, 1) : quiet.y ? clamp((quiet.y - y) / 30, 0.12, 1) : 1;
        var twinkle = 0.82 + 0.18 * Math.sin(clock * (0.6 + d.depth) + d.phase * 3);
        var alpha = clear * twinkle * Math.min(1, 0.16 + d.depth * 0.55 + near * 0.6);
        var from = d.px === undefined || move === 1 ? { x: x, y: y } : { x: d.px, y: d.py };
        d.px = x;
        d.py = y;
        if (alpha < 0.02 || x < -40 || y < -40 || x > width + 40 || y > height + 40) return;
        ctx.globalAlpha = alpha;
        if (d.big) {
          var r = d.big * (1 + near * 0.35);
          ctx.drawImage(d.warm ? warmStar : coolStar, x - r, y - r, r * 2, r * 2);
          return;
        }
        ctx.strokeStyle = d.warm ? ORANGE : rgb(EDGE, STAR, d.depth);
        ctx.lineWidth = 0.7 + d.depth * 1.2;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(x + 0.01, y);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;

      ctx.strokeStyle = LINE;
      ctx.lineWidth = 1;
      ctx.globalAlpha = bridgeAlpha;
      if (band) line({ x: 0, y: Math.round(band) + 0.5 }, { x: width, y: Math.round(band) + 0.5 }, 1);
      [1, 2].forEach(function (i) {
        var a = Math.round(stacked ? band + ((height - band) * i) / 3 : (width * i) / 3) + 0.5;
        line({ x: stacked ? 0 : a, y: stacked ? a : band }, { x: stacked ? width : a, y: stacked ? a : height }, 1);
      });
      ctx.globalAlpha = 1;

      /* 별자리 */
      cells.forEach(function (cell) {
        cell.stars.forEach(function (star) {
          star.x = mix(width / 2, mix(star.fromX, star.toX, move), burst) + lean.x * 12;
          star.y = mix(height / 2, mix(star.fromY, star.toY, move), burst) + lean.y * 8;
        });
      });
      cells.forEach(function (cell, i) {
        ctx.strokeStyle = rgb(EDGE, EDGE, 0);
        ctx.lineWidth = Math.max(1, cell.size * 0.45);
        cell.edges.forEach(function (e, k) {
          var t = clamp((born - 0.25 - (k / cell.edges.length) * 0.4) / 0.15, 0, 1);
          if (t) line(cell.stars[e[0]], cell.stars[e[1]], t);
        });
        if (cell.path && open === i) {
          var reach = reduced.matches ? 99 : ((now - cell.pathStart) / 420) * (cell.path.length - 1);
          if (reach < cell.path.length - 1) busy = true;
          ctx.strokeStyle = ORANGE;
          ctx.lineWidth = Math.max(1.5, cell.size * 0.7);
          for (var s = 1; s < cell.path.length; s++) {
            var part = clamp(reach - s + 1, 0, 1);
            if (part) line(cell.stars[cell.path[s - 1]], cell.stars[cell.path[s]], part);
          }
        }
      });

      ctx.strokeStyle = ORANGE;
      ctx.globalAlpha = bridgeAlpha;
      bridges.forEach(function (b, i) {
        var t = clamp((born - 0.75 - i * 0.1) / 0.14, 0, 1);
        ctx.lineWidth = cells[i].size * 0.75;
        if (t && bridgeAlpha) line(cells[i].stars[b[0]], cells[i + 1].stars[b[1]], t);
      });
      ctx.globalAlpha = 1;

      cells.forEach(function (cell, i) {
        cell.stars.forEach(function (star, k) {
          var picked = open === i && cell.chosen === k;
          var over = hover && hover.cell === i && hover.star === k;
          ctx.fillStyle = rgb(STAR, STAR, 0);
          ctx.beginPath();
          ctx.arc(star.x, star.y, cell.size * (picked || over ? 1.5 : 1), 0, Math.PI * 2);
          ctx.fill();
          if (picked || over) {
            ctx.strokeStyle = ORANGE;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(star.x, star.y, cell.size * 1.5 + 4, 0, Math.PI * 2);
            ctx.stroke();
          }
        });
      });

      // 연 판에서는 별마다 이름표가 이미 있다
      if (hover && open < 0) {
        var star = cells[hover.cell].stars[hover.star];
        ctx.font = '600 16px "Asta Sans", sans-serif';
        ctx.textBaseline = 'middle';
        var gap = cells[hover.cell].size * 1.5 + 12;
        var text = ctx.measureText(star.name).width;
        var edge = !stacked && hover.cell < 2 ? ((hover.cell + 1) * width) / 3 : width;
        var x = star.x + gap + text + 8 > edge ? star.x - gap - text : star.x + gap;
        ctx.fillStyle = ZENITH;
        ctx.fillRect(x - 5, star.y - 13, text + 10, 26);
        ctx.fillStyle = rgb(STAR, STAR, 0);
        ctx.fillText(star.name, x, star.y + 1);
      }

      canvas.dataset.state = busy ? 'moving' : 'still';
      if (busy) frame = requestAnimationFrame(draw);
    }

    return {
      arrange: arrange,

      // 처음 화면이나 펼친 판에서 포인터 가까이에 있는 별
      hit: function (x, y) {
        var best = null;
        var near = REACH;
        cells.forEach(function (cell, i) {
          if (open > -1 && open !== i) return;
          cell.stars.forEach(function (star, k) {
            var d = Math.hypot(star.x - x, star.y - y);
            if (d < near) {
              near = d;
              best = { cell: i, star: k };
            }
          });
        });
        return best;
      },
      point: function (star, panel) {
        if (String(star && star.cell + '/' + star.star) === String(hover && hover.cell + '/' + hover.star) && panel === hot) return;
        hover = star;
        hot = panel;
        wake();
      },
      // 커서 위치(별 좌표계). null이면 제자리로 돌아간다
      lean: function (at) {
        lean.toOn = at ? 1 : 0;
        lean.toX = at ? 1 - (at.x / width) * 2 : 0;
        lean.toY = at ? 1 - (at.y / height) * 2 : 0;
        if (at) {
          lean.px = at.x;
          lean.py = at.y;
        }
        energy = 1;
        wake();
      },
      // 고른 항목까지 트리를 따라 길을 긋는다
      choose: function (index, star) {
        var cell = cells[index];
        if (cell.chosen === star) return;
        cell.path = star < 0 || cell.chosen < 0 || !cell.edges.length ? null : treePath(cell.edges, cell.chosen, star);
        cell.chosen = star;
        cell.pathStart = performance.now();
        wake();
      },
      targets: function (index) {
        var cell = cells[index];
        return {
          size: cell.sizeTo,
          edges: cell.edges,
          stars: cell.stars.map(function (s) {
            return { x: s.toX, y: s.toY };
          })
        };
      }
    };
  };
})();

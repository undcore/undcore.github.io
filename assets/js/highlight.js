/* highlight.js — 코드 색 입히기. 첫 화면과 알고리즘 도감이 함께 쓴다 */
(function () {
  'use strict';

  var HIGHLIGHT_PATTERNS = {
    cpp: [
      { cls: 'com', src: '\\/\\/[^\\n]*' },
      { cls: 'str', src: '"(?:[^"\\\\]|\\\\.)*"' },
      { cls: 'kw', src: '\\b(?:void|int|char|long|bool|return|if|else|while|for|const|auto|break|continue|size_t)\\b' },
      { cls: 'type', src: '\\b(?:std|vector|queue|string|Grid)\\b' },
      { cls: 'num', src: '\\b\\d+(?:\\.\\d+)?\\b' },
      { cls: 'fn', src: '[A-Za-z_]\\w*(?=\\()' }
    ],
    c: [
      { cls: 'com', src: '\\/\\/[^\\n]*' },
      { cls: 'str', src: '"(?:[^"\\\\]|\\\\.)*"' },
      { cls: 'kw', src: '\\b(?:void|int|char|long|return|if|else|while|for|const|break|continue|sizeof|typedef|struct|static|unsigned)\\b' },
      { cls: 'type', src: '\\b(?:size_t)\\b' },
      { cls: 'num', src: '\\b\\d+(?:\\.\\d+)?\\b' },
      { cls: 'fn', src: '[A-Za-z_]\\w*(?=\\()' }
    ],
    csharp: [
      { cls: 'com', src: '\\/\\/[^\\n]*' },
      { cls: 'str', src: '"(?:[^"\\\\]|\\\\.)*"' },
      { cls: 'kw', src: '\\b(?:void|int|bool|return|if|else|while|for|foreach|in|var|break|continue|static|public|private|new|true|false|null)\\b' },
      { cls: 'type', src: '\\b(?:List|Queue|Dictionary|Array|Math|Console|String|Enumerable|Grid)\\b' },
      { cls: 'num', src: '\\b\\d+(?:\\.\\d+)?\\b' },
      { cls: 'fn', src: '[A-Za-z_]\\w*(?=\\()' }
    ],
    python: [
      { cls: 'com', src: '#[^\\n]*' },
      { cls: 'str', src: "'(?:[^'\\\\]|\\\\.)*'|\"(?:[^\"\\\\]|\\\\.)*\"" },
      { cls: 'kw', src: '\\b(?:def|return|if|elif|else|while|for|in|not|and|or|import|from|break|continue|pass|None|True|False)\\b' },
      { cls: 'type', src: '\\b(?:list|dict|set|tuple|int|str|deque)\\b' },
      { cls: 'num', src: '\\b\\d+(?:\\.\\d+)?\\b' },
      { cls: 'fn', src: '[A-Za-z_]\\w*(?=\\()' }
    ],
    java: [
      { cls: 'com', src: '\\/\\/[^\\n]*' },
      { cls: 'str', src: '"(?:[^"\\\\]|\\\\.)*"' },
      { cls: 'kw', src: '\\b(?:void|int|boolean|return|if|else|while|for|break|continue|static|public|private|new|true|false|null|final)\\b' },
      { cls: 'type', src: '\\b(?:Arrays|Collections|ArrayDeque|Queue|List|ArrayList|IntStream|String|Integer|Grid)\\b' },
      { cls: 'num', src: '\\b\\d+(?:\\.\\d+)?\\b' },
      { cls: 'fn', src: '[A-Za-z_]\\w*(?=\\()' }
    ]
  };

  function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function highlightCode(source, lang) {
    var patterns = HIGHLIGHT_PATTERNS[lang] || [];
    var re = new RegExp(
      patterns
        .map(function (p) {
          return '(' + p.src + ')';
        })
        .join('|'),
      'g'
    );
    var out = '';
    var last = 0;
    var m;
    while ((m = re.exec(source)) !== null) {
      out += escapeHtml(source.slice(last, m.index));
      for (var k = 0; k < patterns.length; k++) {
        if (m[k + 1] !== undefined) {
          out += '<span class="tok-' + patterns[k].cls + '">' + escapeHtml(m[0]) + '</span>';
          break;
        }
      }
      last = m.index + m[0].length;
    }
    out += escapeHtml(source.slice(last));
    return out;
  }

  window.highlightCode = highlightCode;
})();

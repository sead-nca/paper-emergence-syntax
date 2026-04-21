/**
 * Proto-CKY Interactive Demo — Single panel with model selection
 * ONNX Runtime inference + Canvas rendering
 */
(function () {
  'use strict';

  var N_CH = 2;
  var WASM_CDN = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.3/dist/';

  var TOKENS = ['id', '+', '*', '(', ')'];
  var EXAMPLES = [
    { tok: [0, 1, 0], label: 'id+id' },
    { tok: [0, 1, 0, 2, 0], label: 'id+id*id' },
    { tok: [3, 0, 1, 0, 4, 2, 0], label: '(id+id)*id' },
    { tok: [0, 2, 3, 0, 1, 0, 4], label: 'id*(id+id)' },
    { tok: [3, 3, 0, 4, 1, 0, 4], label: '((id)+id)' },
    { tok: [3, 0, 2, 3, 0, 1, 0, 4, 4], label: '(id*(id+id))' },
    { tok: [0, 1, 0, 1, 0, 1, 0, 1, 0], label: 'id+id+id+id+id' },
    { tok: [0, 0], label: 'id id', inv: true },
    { tok: [1, 0], label: '+id', inv: true },
    { tok: [0, 1, 1, 0], label: 'id++id', inv: true },
    { tok: [3, 0, 1, 0], label: '(id+id', inv: true },
    { tok: [3, 4], label: '( )', inv: true },
  ];

  var MODELS = [
    { value: 'standard', label: 'Standard (18,658 params)',   file: 'arithmetic.onnx' },
    { value: 'deep',     label: 'Deep-augmented (18,658 params)', file: 'arithmetic_deep.onnx' },
    { value: 'minimal',  label: 'Minimal (1,210 params)',     file: 'arithmetic_d4.onnx' },
  ];

  function findModel(val) {
    for (var i = 0; i < MODELS.length; i++) if (MODELS[i].value === val) return MODELS[i];
    return MODELS[0];
  }

  // SEAD colormap
  var CMAP = [
    [0.00, 12, 24, 32],  [0.20, 20, 68, 74],
    [0.40, 42, 110, 110], [0.60, 112, 128, 80],
    [0.80, 184, 152, 56], [1.00, 224, 200, 80],
  ];

  function cmapRGB(t) {
    t = Math.max(0, Math.min(1, t));
    for (var i = 0; i < CMAP.length - 1; i++) {
      if (t <= CMAP[i + 1][0]) {
        var s = (t - CMAP[i][0]) / (CMAP[i + 1][0] - CMAP[i][0]);
        return [
          Math.round(CMAP[i][1] + s * (CMAP[i + 1][1] - CMAP[i][1])),
          Math.round(CMAP[i][2] + s * (CMAP[i + 1][2] - CMAP[i][2])),
          Math.round(CMAP[i][3] + s * (CMAP[i + 1][3] - CMAP[i][3])),
        ];
      }
    }
    return [224, 200, 80];
  }

  // Random arithmetic expression generators
  function genE(d) {
    if (d <= 0 || Math.random() < 0.3) return genT(d - 1);
    return genE(d - 1).concat([1], genT(d - 1));
  }
  function genT(d) {
    if (d <= 0 || Math.random() < 0.3) return genF(d - 1);
    return genT(d - 1).concat([2], genF(d - 1));
  }
  function genF(d) {
    if (d <= 0 || Math.random() < 0.5) return [0];
    return [3].concat(genE(d - 1), [4]);
  }
  function generateValid(len) {
    for (var i = 0; i < 500; i++) {
      var t = genE(Math.ceil(Math.random() * 5));
      if (t.length >= len - 1 && t.length <= len + 1) return t;
    }
    var t2 = [0]; while (t2.length < len - 1) { t2.push(1); t2.push(0); } return t2;
  }
  function generateInvalid(len) {
    if (Math.random() < 0.5) {
      var e = generateValid(len - 1);
      return Math.random() < 0.5 ? [3].concat(e) : e.concat([4]);
    }
    var arr = []; for (var i = 0; i < len; i++) arr.push(Math.floor(Math.random() * 5)); return arr;
  }

  // State
  var tokens = [0, 1, 0, 2, 0];
  var curModelValue = 'standard';
  var state = null;
  var session = null;
  var step = 0;
  var converged = false;
  var playing = false;
  var speed = 150;
  var channel = 0;
  var animId = null;

  // DOM refs
  var canvas, ctx, elExpr, elStatus, btnPlay, elTooltip;
  var LABEL_W = 36, LABEL_H = 20, CANVAS_MAX = 420;

  function cellSize() {
    var L = tokens.length;
    return L <= 0 ? 40 : Math.floor((CANVAS_MAX - LABEL_W) / L);
  }

  function resizeCanvas() {
    var L = tokens.length, cs = cellSize();
    canvas.width = LABEL_W + L * cs;
    canvas.height = LABEL_H + L * cs;
    canvas.style.width = canvas.width + 'px';
    canvas.style.height = canvas.height + 'px';
  }

  // Build UI
  function buildUI() {
    var root = document.getElementById('nca-demo');
    if (!root) return;

    var optHtml = '';
    for (var mi = 0; mi < MODELS.length; mi++) {
      var m = MODELS[mi];
      optHtml += '<option value="' + m.value + '">' + m.label + '</option>';
    }

    root.innerHTML =
      '<div class="demo-toolbar">' +
        '<div class="demo-model-select">' +
          '<span class="demo-select-label">Model</span>' +
          '<select id="demo-model-sel">' + optHtml + '</select>' +
        '</div>' +
        '<div class="demo-status" id="demo-status">Loading model…</div>' +
      '</div>' +
      '<div class="demo-expr" id="demo-expr"></div>' +
      '<div class="demo-body">' +
        '<div class="demo-canvas-wrap">' +
          '<canvas id="demo-canvas"></canvas>' +
          '<div class="demo-tooltip" style="display:none"></div>' +
        '</div>' +
        '<div class="demo-controls">' +
          '<div class="demo-playback">' +
            '<button class="demo-play-btn" id="ctl-play" title="Play">' +
              '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21"/></svg>' +
            '</button>' +
            '<button class="demo-play-btn demo-reset-btn" id="ctl-reset" title="Reset">' +
              '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M1 4v6h6"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>' +
            '</button>' +
          '</div>' +
          '<button class="demo-step-btn" id="ctl-step">Step ›</button>' +
          '<div class="demo-slider-row">' +
            '<span class="demo-slider-label">Speed</span>' +
            '<input type="range" id="ctl-speed" min="16" max="800" step="16" value="150">' +
          '</div>' +
          '<div class="demo-channel">' +
            '<span>Channel</span>' +
            '<button class="demo-ch active" data-ch="0">0</button>' +
            '<button class="demo-ch" data-ch="1">1</button>' +
          '</div>' +
          '<div class="demo-generate" id="demo-generate">' +
            '<span class="demo-slider-label">Generate (L=<span id="gen-len-val">8</span>)</span>' +
            '<input type="range" id="gen-len" min="3" max="20" value="8">' +
            '<div class="demo-gen-btns">' +
              '<button class="demo-gen-btn" id="gen-valid">Valid</button>' +
              '<button class="demo-gen-btn" id="gen-invalid">Invalid</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="demo-input">' +
        '<div class="demo-tokens" id="demo-tokens"></div>' +
        '<div class="demo-examples" id="demo-examples"></div>' +
      '</div>';

    canvas = document.getElementById('demo-canvas');
    ctx = canvas.getContext('2d');
    elExpr = document.getElementById('demo-expr');
    elStatus = document.getElementById('demo-status');
    btnPlay = document.getElementById('ctl-play');
    elTooltip = root.querySelector('.demo-tooltip');

    // Model selector
    var modelSel = document.getElementById('demo-model-sel');
    modelSel.value = curModelValue;
    modelSel.onchange = function () {
      curModelValue = this.value;
      loadModel(findModel(curModelValue));
    };

    // Controls
    document.getElementById('ctl-reset').onclick = reset;
    document.getElementById('ctl-step').onclick = doStep;
    btnPlay.onclick = togglePlay;
    document.getElementById('ctl-speed').oninput = function () { speed = parseInt(this.value); };

    // Channel toggle
    root.querySelectorAll('.demo-ch').forEach(function (b) {
      b.onclick = function () {
        channel = parseInt(b.dataset.ch);
        root.querySelectorAll('.demo-ch').forEach(function (x) {
          x.classList.toggle('active', x.dataset.ch == channel);
        });
        renderGrid();
      };
    });

    // Generate
    var genSlider = document.getElementById('gen-len');
    document.getElementById('gen-len-val').textContent = genSlider.value;
    genSlider.oninput = function () { document.getElementById('gen-len-val').textContent = this.value; };
    document.getElementById('gen-valid').onclick = function () {
      tokens = generateValid(parseInt(genSlider.value)); reset();
    };
    document.getElementById('gen-invalid').onclick = function () {
      tokens = generateInvalid(parseInt(genSlider.value)); reset();
    };

    // Hover tooltip
    canvas.addEventListener('mousemove', function (e) {
      var rect = canvas.getBoundingClientRect();
      var x = e.clientX - rect.left, y = e.clientY - rect.top;
      var L = tokens.length, cs = cellSize();
      var col = Math.floor((x - LABEL_W) / cs);
      var row = Math.floor((y - LABEL_H) / cs);
      if (col >= 0 && col < L && row >= 0 && row < L && state) {
        var ch0 = state[(row * L + col) * N_CH];
        var ch1 = state[(row * L + col) * N_CH + 1];
        elTooltip.textContent = '(' + row + ',' + col + ')  ch0=' + ch0.toFixed(3) + '  ch1=' + ch1.toFixed(3);
        elTooltip.style.display = 'block';
        elTooltip.style.left = (x + 12) + 'px';
        elTooltip.style.top = (y - 8) + 'px';
      } else { elTooltip.style.display = 'none'; }
    });
    canvas.addEventListener('mouseleave', function () { elTooltip.style.display = 'none'; });

    buildTokenButtons();
    buildExamples();
    loadModel(findModel(curModelValue));
  }

  function buildTokenButtons() {
    var div = document.getElementById('demo-tokens');
    div.innerHTML = '';
    for (var i = 0; i < TOKENS.length; i++) {
      (function (idx) {
        var b = document.createElement('button');
        b.textContent = TOKENS[idx]; b.className = 'demo-tok';
        b.onclick = function () { tokens.push(idx); reset(); };
        div.appendChild(b);
      })(i);
    }
    var del = document.createElement('button');
    del.innerHTML = '←'; del.className = 'demo-tok demo-del';
    del.onclick = function () { if (tokens.length > 1) { tokens.pop(); reset(); } };
    div.appendChild(del);
    var clr = document.createElement('button');
    clr.textContent = 'C'; clr.className = 'demo-tok demo-del';
    clr.onclick = function () { tokens = [0]; reset(); };
    div.appendChild(clr);
  }

  function buildExamples() {
    var div = document.getElementById('demo-examples');
    div.innerHTML = '';
    for (var i = 0; i < EXAMPLES.length; i++) {
      (function (ex) {
        var b = document.createElement('button');
        b.textContent = ex.label;
        b.className = 'demo-ex' + (ex.inv ? ' demo-inv' : '');
        b.onclick = function () { tokens = ex.tok.slice(); reset(); };
        div.appendChild(b);
      })(EXAMPLES[i]);
    }
  }

  // ONNX
  function loadModel(m) {
    stopPlay();
    session = null;
    elStatus.textContent = 'Loading ' + m.label + '…';
    try { ort.env.wasm.wasmPaths = WASM_CDN; } catch (e) {
      elStatus.textContent = 'ONNX Runtime not available';
      return;
    }
    ort.InferenceSession.create(m.file, { executionProviders: ['wasm'] }).then(function (s) {
      session = s;
      elStatus.textContent = m.label + ' — ready';
      reset();
    }).catch(function (e) {
      elStatus.textContent = 'Load failed: ' + e.message;
      console.error('ONNX load error:', e);
    });
  }

  function reset() {
    stopPlay();
    var L = tokens.length;
    state = new Float32Array(L * L * N_CH);
    step = 0; converged = false;
    updateExpr(); resizeCanvas(); renderGrid();
  }

  function doStep() {
    if (!session || converged || tokens.length === 0) return;
    var L = tokens.length;
    var maxSteps = Math.max(20, L * 3);
    var seqData = new BigInt64Array(L);
    for (var i = 0; i < L; i++) seqData[i] = BigInt(tokens[i]);
    var seqT = new ort.Tensor('int64', seqData, [1, L]);
    var stateT = new ort.Tensor('float32', state, [1, L, L, N_CH]);

    session.run({ seq: seqT, state: stateT }).then(function (res) {
      var ns = new Float32Array(res['new_state'].data);
      var maxDiff = 0;
      for (var i = 0; i < state.length; i++)
        maxDiff = Math.max(maxDiff, Math.abs(ns[i] - state[i]));
      state = ns; step++;
      converged = maxDiff < 0.01 || step >= maxSteps;
      updateExpr(); renderGrid();
      if (playing && !converged) { animId = setTimeout(doStep, speed); }
      else if (converged) { stopPlay(); }
    }).catch(function (e) {
      console.error('Inference error:', e);
      elStatus.textContent = 'Inference error';
      stopPlay();
    });
  }

  function togglePlay() {
    if (playing) { stopPlay(); }
    else {
      playing = true;
      btnPlay.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="3" width="5" height="18" rx="1"/><rect x="14" y="3" width="5" height="18" rx="1"/></svg>';
      doStep();
    }
  }

  function stopPlay() {
    playing = false;
    if (btnPlay) btnPlay.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21"/></svg>';
    if (animId) { clearTimeout(animId); animId = null; }
  }

  // Render
  function updateExpr() {
    var L = tokens.length, maxSteps = Math.max(20, L * 3);
    var validity = state ? state[(0 * L + (L - 1)) * N_CH] : 0;
    var names = TOKENS;
    var html = '';
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i], name = names[t] || '?';
      var cls = 'demo-tid';
      cls = t === 0 ? 'demo-tid' : (t <= 2) ? 'demo-top' : 'demo-tpar';
      html += '<span class="' + cls + '">' + name + '</span> ';
    }
    if (step > 0) {
      html += '<span class="demo-tags">';
      if (converged) {
        var v = validity > 0.5;
        html += '<span class="demo-tag ' + (v ? 'valid' : 'invalid') + '">' + (v ? 'Valid' : 'Invalid') + '</span>';
      }
      if (converged && step < maxSteps) html += '<span class="demo-tag converged">Converged</span>';
      else if (step >= maxSteps) html += '<span class="demo-tag not-converged">Not converged</span>';
      html += '<span class="demo-tag step">Step ' + step + '</span></span>';
    }
    elExpr.innerHTML = html;
  }

  function renderGrid() {
    var L = tokens.length, cs = cellSize();
    var w = canvas.width, h = canvas.height;
    var names = TOKENS;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);

    for (var i = 0; i < L; i++) for (var j = 0; j < L; j++) {
      var v = state ? state[(i * L + j) * N_CH + channel] : 0;
      var rgb = cmapRGB(v);
      ctx.fillStyle = 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')';
      ctx.fillRect(LABEL_W + j * cs, LABEL_H + i * cs, cs - 1, cs - 1);
    }

    if (L > 1) {
      ctx.strokeStyle = '#2a6e6e'; ctx.lineWidth = 2.5;
      ctx.strokeRect(LABEL_W + (L - 1) * cs - 1, LABEL_H - 1, cs + 1, cs + 1);
    }

    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.font = '10px Menlo, Monaco, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    for (var j = 0; j < L; j++)
      ctx.fillText(names[tokens[j]] || '?', LABEL_W + j * cs + cs / 2, LABEL_H - 3);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (var i = 0; i < L; i++)
      ctx.fillText(names[tokens[i]] || '?', LABEL_W - 4, LABEL_H + i * cs + cs / 2);
  }

  // Init
  buildUI();
})();

(() => {
  'use strict';

  /* ---------------- skyline generation ---------------- */
  const buildingsGroup = document.getElementById('buildings');
  const windowsGroup = document.getElementById('windows');

  const BUILDING_COUNT = 16;
  const buildings = [];
  let cursorX = -10;

  for (let i = 0; i < BUILDING_COUNT; i++) {
    const width = 46 + Math.random() * 40;
    const height = 60 + Math.random() * 150;
    const x = cursorX;
    const y = 230 - height;
    cursorX += width - 6; // slight overlap

    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', x.toFixed(1));
    rect.setAttribute('y', y.toFixed(1));
    rect.setAttribute('width', width.toFixed(1));
    rect.setAttribute('height', height.toFixed(1));
    rect.setAttribute('rx', '2');
    buildingsGroup.appendChild(rect);

    buildings.push({ x, y, width, height });
  }

  // Generate windows across all buildings, collect references for lighting
  const allWindows = [];
  buildings.forEach((b) => {
    const cols = Math.max(2, Math.floor(b.width / 14));
    const rows = Math.max(2, Math.floor(b.height / 18));
    const padX = (b.width - cols * 9) / (cols + 1);
    const padY = (b.height - rows * 10) / (rows + 1);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = b.x + padX + c * (9 + padX);
        const wy = b.y + padY + r * (10 + padY) + 6;
        const w = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        w.setAttribute('x', wx.toFixed(1));
        w.setAttribute('y', wy.toFixed(1));
        w.setAttribute('width', '5');
        w.setAttribute('height', '7');
        w.setAttribute('rx', '1');
        w.setAttribute('class', 'window');
        windowsGroup.appendChild(w);
        allWindows.push(w);
      }
    }
  });

  // Shuffle window lighting order so it feels organic, not sequential
  const litOrder = [...allWindows].sort(() => Math.random() - 0.5);
  // Reserve a subset to flip teal on full completion
  const accentIndices = new Set();
  while (accentIndices.size < Math.floor(litOrder.length * 0.12)) {
    accentIndices.add(Math.floor(Math.random() * litOrder.length));
  }

  function updateSkylineProgress(ratio) {
    const litCount = Math.round(ratio * litOrder.length);
    litOrder.forEach((w, i) => {
      if (i < litCount) {
        w.classList.add('lit');
        if (accentIndices.has(i) && ratio >= 0.999) {
          w.classList.add('accent');
        } else {
          w.classList.remove('accent');
        }
      } else {
        w.classList.remove('lit', 'accent');
      }
    });
  }

  // A few windows twinkle ambiently even at zero progress, for life on load
  (function ambientTwinkle() {
    const idle = litOrder.slice(0, Math.floor(litOrder.length * 0.04));
    idle.forEach((w) => w.classList.add('lit'));
  })();

  /* ---------------- form progress tracking ---------------- */
  const form = document.getElementById('predictForm');
  const requiredFields = Array.from(form.querySelectorAll('[required]'));

  function currentProgress() {
    const filled = requiredFields.filter((el) => String(el.value).trim() !== '').length;
    return filled / requiredFields.length;
  }

  function refreshProgress() {
    updateSkylineProgress(currentProgress());
  }

  requiredFields.forEach((el) => {
    el.addEventListener('input', refreshProgress);
    el.addEventListener('change', refreshProgress);
  });
  refreshProgress();

  /* ---------------- result panel state machine ---------------- */
  const states = {
    idle: document.getElementById('stateIdle'),
    loading: document.getElementById('stateLoading'),
    error: document.getElementById('stateError'),
    result: document.getElementById('stateResult'),
  };

  function showState(name) {
    Object.entries(states).forEach(([key, el]) => {
      el.classList.toggle('hidden', key !== name);
    });
  }

  const loadingMessages = [
    'Checking the neighbourhood…',
    'Weighing the reviews…',
    'Reading the coordinates…',
    'Consulting the pipeline…',
  ];
  let loadingTimer = null;
  function cycleLoadingText() {
    const el = document.getElementById('loadingText');
    let i = 0;
    el.textContent = loadingMessages[0];
    loadingTimer = setInterval(() => {
      i = (i + 1) % loadingMessages.length;
      el.textContent = loadingMessages[i];
    }, 1100);
  }
  function stopLoadingText() {
    if (loadingTimer) clearInterval(loadingTimer);
    loadingTimer = null;
  }

  /* ---------------- submit handling ---------------- */
  const submitBtn = document.getElementById('submitBtn');
  const formError = document.getElementById('formError');
  const apiBaseInput = document.getElementById('apiBase');

  function collectPayload() {
    const data = new FormData(form);
    const payload = {};
    for (const [key, value] of data.entries()) {
      const el = form.elements[key];
      payload[key] = el.type === 'number' ? Number(value) : value;
    }
    return payload;
  }

  // The trained pipeline's classifier classes_, in the order predict_proba
  // returns them (sklearn sorts class labels alphabetically by default).
  const ROOM_TYPE_LABELS = ['Entire home/apt', 'Private room', 'Shared room'];

  function renderResult(json) {
    const predictedValue = document.getElementById('predictedValue');
    const probList = document.getElementById('probList');
    probList.innerHTML = '';

    const predicted = json.predicted_room_type ?? '—';
    predictedValue.textContent = predicted;
    // restart the reveal animation
    predictedValue.style.animation = 'none';
    void predictedValue.offsetWidth;
    predictedValue.style.animation = '';

    const probs = Array.isArray(json.probability) ? json.probability[0] ?? json.probability : [];
    const flat = Array.isArray(probs) ? probs : [];
    const maxIdx = flat.indexOf(Math.max(...flat));
    const useKnownLabels = flat.length === ROOM_TYPE_LABELS.length;

    flat.forEach((p, i) => {
      const pct = Math.round(p * 1000) / 10;
      const label = useKnownLabels ? ROOM_TYPE_LABELS[i] : `Option ${i + 1}`;
      const row = document.createElement('div');
      row.className = 'prob-row' + (i === maxIdx ? ' is-top' : '');
      row.innerHTML = `
        <div class="prob-row-top">
          <span>${label}</span>
          <span class="pct">${pct}%</span>
        </div>
        <div class="prob-track"><div class="prob-fill"></div></div>
      `;
      probList.appendChild(row);
      requestAnimationFrame(() => {
        row.querySelector('.prob-fill').style.width = `${pct}%`;
      });
    });

    showState('result');
  }

  async function runPrediction() {
    formError.textContent = '';

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const base = apiBaseInput.value.trim().replace(/\/+$/, '');
    if (!base) {
      formError.textContent = 'Add an API endpoint above before running a prediction.';
      return;
    }

    submitBtn.disabled = true;
    submitBtn.classList.add('loading');
    showState('loading');
    cycleLoadingText();

    try {
      const res = await fetch(`${base}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(collectPayload()),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Server responded ${res.status}. ${text}`.trim());
      }

      const json = await res.json();
      stopLoadingText();
      renderResult(json);
    } catch (err) {
      stopLoadingText();
      document.getElementById('errorDetail').textContent =
        err && err.message ? err.message : 'The API did not respond. Check the endpoint and that your server is running.';
      showState('error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.classList.remove('loading');
    }
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    runPrediction();
  });

  document.getElementById('retryBtn').addEventListener('click', runPrediction);
  document.getElementById('resetBtn').addEventListener('click', () => showState('idle'));
})();

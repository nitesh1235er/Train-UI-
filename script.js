// ─── Constants ───────────────────────────────────────────
const API_BASE = 'http://localhost:8080';

// ─── Init ─────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Pre-fill demo values
  document.getElementById('sourceCode').value      = 'NDLS';
  document.getElementById('destinationCode').value = 'CST';

  // Enter key triggers search
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter') searchTrains();
  });
});

// ─── Swap station codes ───────────────────────────────────
function swapCodes() {
  const src = document.getElementById('sourceCode');
  const dst = document.getElementById('destinationCode');
  [src.value, dst.value] = [dst.value, src.value];
}

// ─── Status bar helpers ───────────────────────────────────
function showStatus(msg, type = 'error') {
  const bar = document.getElementById('statusBar');
  bar.textContent = msg;
  bar.className = `status-bar show ${type}`;
}

function hideStatus() {
  document.getElementById('statusBar').className = 'status-bar';
}

// ─── Duration calculator ──────────────────────────────────
function calcDuration(dep, arr) {
  const [dh, dm] = dep.split(':').map(Number);
  let   [ah, am] = arr.split(':').map(Number);
  let mins = (ah * 60 + am) - (dh * 60 + dm);
  if (mins < 0) mins += 1440;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return {
    label:    `${h}h ${m}m`,
    fraction: Math.min(mins / 1440, 1)
  };
}

// ─── Skeleton loaders ─────────────────────────────────────
function showSkeletons(n = 2) {
  const list = document.getElementById('resultsList');
  list.innerHTML = Array.from({ length: n }, () => `
    <div class="skeleton-card">
      <div class="skel skel-title"></div>
      <div class="skel skel-sub"></div>
      <div class="skel skel-route"></div>
    </div>
  `).join('');
}

// ─── Build a single train card element ───────────────────
function buildTrainCard(item, index, srcFallback, dstFallback) {
  const srcCode  = item.source?.stationCode      || srcFallback;
  const dstCode  = item.destination?.stationCode || dstFallback;
  const srcName  = item.source?.stationName      || 'Source Station';
  const dstName  = item.destination?.stationName || 'Destination Station';
  const dep      = item.departureTime            || '--:--';
  const arr      = item.arrivalTime              || '--:--';

  const { label: dur, fraction } =
    (dep !== '--:--' && arr !== '--:--')
      ? calcDuration(dep, arr)
      : { label: '—', fraction: 0.5 };

  const card = document.createElement('div');
  card.className = 'train-card';
  card.style.animationDelay = `${index * 0.1}s`;

  card.innerHTML = `
    <div class="card-top">
      <div class="train-info">
        <div class="train-name">${item.train?.trainName   || 'Unknown Train'}</div>
        <div class="train-number"># ${item.train?.trainNumber || '—'}</div>
      </div>
      <div class="train-id-badge">ID — ${item.id}</div>
    </div>
    <div class="route-row">
      <div class="station src">
        <div class="station-code">${srcCode}</div>
        <div class="station-time">${dep}</div>
        <div class="station-label">${srcName}</div>
      </div>
      <div class="track-line">
        <div class="duration-label">${dur}</div>
        <div class="track">
          <div class="track-fill" data-frac="${fraction}"></div>
          <span class="train-icon">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M4 9a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9zM7 18l-1 2h12l-1-2H7zm1-7h2v2H8v-2zm6 0h2v2h-2v-2z"/>
            </svg>
          </span>
        </div>
      </div>
      <div class="station dest">
        <div class="station-code">${dstCode}</div>
        <div class="station-time">${arr}</div>
        <div class="station-label">${dstName}</div>
      </div>
    </div>
  `;

  // Animate track fill after card is painted
  requestAnimationFrame(() => {
    setTimeout(() => {
      const fill = card.querySelector('.track-fill');
      if (fill) fill.style.width = `${fraction * 100}%`;
    }, 100 + index * 100);
  });

  return card;
}

// ─── Empty state markup ───────────────────────────────────
function buildEmptyState(src, dst) {
  return `
    <div class="empty-state">
      <div class="empty-icon">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" stroke-width="1.5">
          <circle cx="12" cy="12" r="10"/>
          <line x1="12" y1="8"  x2="12"   y2="12"/>
          <line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
      </div>
      <h3>No Routes Available</h3>
      <p>No trains found between <strong>${src}</strong> and <strong>${dst}</strong>.<br>
         Try different station codes.</p>
    </div>
  `;
}

// ─── Main search function ─────────────────────────────────
async function searchTrains() {
  const src    = document.getElementById('sourceCode').value.trim().toUpperCase();
  const dst    = document.getElementById('destinationCode').value.trim().toUpperCase();
  const btn    = document.getElementById('searchBtn');
  const list   = document.getElementById('resultsList');
  const header = document.getElementById('resultsHeader');

  if (!src || !dst) {
    showStatus('⚠  Please enter both station codes to search.', 'error');
    return;
  }

  // ── Loading state ──
  hideStatus();
  btn.disabled = true;
  btn.classList.add('loading');
  btn.querySelector('.btn-text').textContent = 'Searching';
  header.classList.remove('show');
  showSkeletons(2);

  try {
    const url = `${API_BASE}/search/by-code?sourceCode=${encodeURIComponent(src)}&destinationCode=${encodeURIComponent(dst)}`;
    const res  = await fetch(url);

    if (!res.ok) throw new Error(`Server responded with ${res.status}`);

    const data = await res.json();

    // ── Update results header ──
    document.getElementById('resultsTitle').textContent =
      data.length ? 'Available Trains' : 'No Trains Found';
    document.getElementById('resultsCount').textContent =
      data.length ? `${data.length} route${data.length > 1 ? 's' : ''} found` : '';
    header.classList.add('show');

    // ── Render results ──
    list.innerHTML = '';

    if (!data.length) {
      list.innerHTML = buildEmptyState(src, dst);
      return;
    }

    data.forEach((item, i) => {
      list.appendChild(buildTrainCard(item, i, src, dst));
    });

  } catch (err) {
    list.innerHTML = '';
    header.classList.remove('show');
    showStatus(
      `✕  ${err.message || 'Failed to connect to the server. Is it running on localhost:8080?'}`,
      'error'
    );
  } finally {
    // ── Reset button ──
    btn.disabled = false;
    btn.classList.remove('loading');
    btn.querySelector('.btn-text').textContent = 'Search';
  }
}
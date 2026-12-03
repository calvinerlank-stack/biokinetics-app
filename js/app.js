import { DIAGRAM_PRESETS, getDiagramSvg } from './diagrams.js';
import {
  ensureSeeded,
  getAllExercises,
  saveExercise,
  deleteExercise,
  getAllWorkouts,
  saveWorkout,
  deleteWorkout,
  saveMediaBlob,
  getMediaRecord,
  deleteMediaRecord,
  compressImageFile,
  getMeta,
  setMeta,
  getStorageSummary,
  exportBackupPayload,
  importBackupPayload,
  resetToStarterLibrary,
  clearAllData
} from './db.js';

const CATEGORIES = ['Lower Body', 'Upper Body', 'Core', 'Mobility / Rehab', 'Cardio', 'Other'];
const DEFAULT_SETTINGS = {
  theme: 'auto',
  defaultUnit: 'kg',
  restSeconds: 60,
  soundEnabled: true
};

const state = {
  tab: 'exercises',
  exercises: [],
  workouts: [],
  settings: { ...DEFAULT_SETTINGS },
  filterLocation: 'all',
  filterCategory: 'all',
  searchQuery: '',
  historyLocation: 'all',
  expandedWorkouts: new Set(),
  activeWorkout: null,
  mediaUrls: new Map(),
  deferredInstallPrompt: null,
  elapsedTimerId: null,
  restTimer: {
    remaining: 0,
    running: false,
    intervalId: null
  }
};

// ---------- Utilities ----------
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function uid(prefix = 'id') {
  return `${prefix}-${crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2, 7)}`;
}

function formatLocationLabel(loc) {
  if (loc === 'gym') return 'Gym';
  if (loc === 'home') return 'Home';
  if (loc === 'both') return 'Gym & Home';
  return 'Custom';
}

function locationPillClass(loc) {
  if (loc === 'gym') return 'pill-gym';
  if (loc === 'home') return 'pill-home';
  if (loc === 'both') return 'pill-both';
  return 'pill-neutral';
}

function formatDurationClock(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatDateHeading(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown date';
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function formatTimeShort(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function parseVideoEmbedUrl(rawUrl) {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = u.pathname.slice(1).split('/')[0];
      return id ? { type: 'iframe', src: `https://www.youtube-nocookie.com/embed/${id}` } : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (u.pathname.startsWith('/shorts/')) {
        const id = u.pathname.split('/')[2];
        return id ? { type: 'iframe', src: `https://www.youtube-nocookie.com/embed/${id}` } : null;
      }
      if (u.pathname.startsWith('/embed/')) {
        return { type: 'iframe', src: rawUrl.trim() };
      }
      const v = u.searchParams.get('v');
      return v ? { type: 'iframe', src: `https://www.youtube-nocookie.com/embed/${v}` } : null;
    }
    if (host === 'vimeo.com') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      return id && /^\d+$/.test(id) ? { type: 'iframe', src: `https://player.vimeo.com/video/${id}` } : null;
    }
    if (/\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(u.pathname)) {
      return { type: 'video', src: rawUrl.trim() };
    }
    return { type: 'link', src: rawUrl.trim() };
  } catch {
    return null;
  }
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._tid);
  showToast._tid = setTimeout(() => el.classList.add('hidden'), 2600);
}

function applyTheme(theme) {
  let effective = theme;
  if (theme === 'auto') {
    effective = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.setAttribute('data-theme', effective);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', effective === 'dark' ? '#090e1a' : '#0d9488');
  }
}

function playBeep() {
  if (!state.settings.soundEnabled) return;
  try {
    if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore audio restrictions
  }
}

async function resolveMediaUrl(mediaId) {
  if (!mediaId) return null;
  if (state.mediaUrls.has(mediaId)) return state.mediaUrls.get(mediaId);
  const rec = await getMediaRecord(mediaId);
  if (!rec || !rec.blob) return null;
  const url = URL.createObjectURL(rec.blob);
  state.mediaUrls.set(mediaId, url);
  return url;
}

function revokeCachedMedia(mediaId) {
  if (mediaId && state.mediaUrls.has(mediaId)) {
    URL.revokeObjectURL(state.mediaUrls.get(mediaId));
    state.mediaUrls.delete(mediaId);
  }
}

function getLastExerciseHistory(exerciseId) {
  for (const wo of state.workouts) {
    const found = (wo.items || []).find(it => it.exerciseId === exerciseId);
    if (found && found.sets && found.sets.length > 0) {
      return { workout: wo, item: found };
    }
  }
  return null;
}

// ---------- Modal System ----------
const modalOverlay = document.getElementById('modalOverlay');
const modalContent = document.getElementById('modalContent');

function openModal(html) {
  modalContent.innerHTML = html;
  modalOverlay.classList.remove('hidden');
  modalOverlay.setAttribute('aria-hidden', 'false');
  modalContent.scrollTop = 0;
}

function closeModal() {
  modalOverlay.classList.add('hidden');
  modalOverlay.setAttribute('aria-hidden', 'true');
  modalContent.innerHTML = '';
}

modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) closeModal();
});

// ---------- Tab Routing ----------
function setTab(tabName) {
  state.tab = tabName;
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tabName}`));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.tab === tabName));

  const titleEl = document.getElementById('headerTitle');
  const subEl = document.getElementById('headerSubtitle');
  const addBtn = document.getElementById('headerAddBtn');

  if (tabName === 'exercises') {
    titleEl.textContent = 'Exercises';
    subEl.textContent = 'Prescribed gym & home program';
    addBtn.classList.remove('hidden');
    renderExercisesTab();
  } else if (tabName === 'workout') {
    titleEl.textContent = state.activeWorkout ? 'Active Workout' : 'Workout';
    subEl.textContent = state.activeWorkout ? `${formatLocationLabel(state.activeWorkout.location)} session` : 'Log sets, reps, weights & notes';
    addBtn.classList.add('hidden');
    renderWorkoutTab();
  } else if (tabName === 'history') {
    titleEl.textContent = 'History';
    subEl.textContent = 'Past sessions & progress';
    addBtn.classList.add('hidden');
    renderHistoryTab();
  } else if (tabName === 'settings') {
    titleEl.textContent = 'Settings';
    subEl.textContent = 'Preferences, install & backup';
    addBtn.classList.add('hidden');
    renderSettingsTab();
  }
}

// ---------- TAB 1: EXERCISES ----------
function matchesLocation(ex, locFilter) {
  if (locFilter === 'all') return true;
  if (locFilter === 'gym') return ex.location === 'gym' || ex.location === 'both';
  if (locFilter === 'home') return ex.location === 'home' || ex.location === 'both';
  return true;
}

async function renderExercisesTab() {
  const all = state.exercises;
  document.getElementById('countAll').textContent = all.length;
  document.getElementById('countGym').textContent = all.filter(e => matchesLocation(e, 'gym')).length;
  document.getElementById('countHome').textContent = all.filter(e => matchesLocation(e, 'home')).length;

  document.querySelectorAll('#tab-exercises .seg-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.loc === state.filterLocation);
  });

  // Category chips
  const cats = ['all', ...new Set(all.map(e => e.category).filter(Boolean))];
  const chipsEl = document.getElementById('categoryChips');
  chipsEl.innerHTML = cats.map(c => `
    <button class="chip ${state.filterCategory === c ? 'active' : ''}" data-cat="${escapeHtml(c)}" type="button">
      ${c === 'all' ? 'All Areas' : escapeHtml(c)}
    </button>
  `).join('');

  chipsEl.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      state.filterCategory = chip.dataset.cat;
      renderExercisesTab();
    });
  });

  const q = state.searchQuery.trim().toLowerCase();
  const filtered = all.filter(ex => {
    if (!matchesLocation(ex, state.filterLocation)) return false;
    if (state.filterCategory !== 'all' && ex.category !== state.filterCategory) return false;
    if (!q) return true;
    return (
      ex.name.toLowerCase().includes(q) ||
      (ex.category || '').toLowerCase().includes(q) ||
      (ex.description || '').toLowerCase().includes(q)
    );
  });

  const listEl = document.getElementById('exerciseList');
  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <h3>No exercises found</h3>
        <p>${all.length === 0 ? 'Add your first prescribed exercise from the biokineticist.' : 'Try changing your location filter or search query.'}</p>
        <button class="btn btn-primary btn-sm" id="emptyAddExBtn" type="button">+ Add Exercise</button>
      </div>
    `;
    listEl.querySelector('#emptyAddExBtn')?.addEventListener('click', () => openExerciseFormModal());
    return;
  }

  listEl.innerHTML = filtered.map(ex => {
    const targetParts = [];
    if (ex.targetSets && ex.targetReps) targetParts.push(`${ex.targetSets} × ${ex.targetReps}`);
    else if (ex.targetSets) targetParts.push(`${ex.targetSets} sets`);
    if (ex.targetLoad) targetParts.push(ex.targetLoad);
    const targetText = targetParts.length ? targetParts.join(' • ') : 'Tap for instructions';

    let thumbHtml = getDiagramSvg(ex.diagramId);
    let badgeHtml = '';
    if (ex.mediaType === 'image' && ex.mediaId) {
      thumbHtml = `<img data-media-thumb="${escapeHtml(ex.mediaId)}" alt="${escapeHtml(ex.name)}" />`;
      badgeHtml = `<span class="media-badge">Photo</span>`;
    } else if (ex.mediaType === 'video' && ex.mediaId) {
      thumbHtml = `${getDiagramSvg(ex.diagramId)}<span class="media-badge">Video</span>`;
    } else if (ex.mediaType === 'videoUrl' && ex.videoUrl) {
      badgeHtml = `<span class="media-badge">Video</span>`;
    }

    return `
      <article class="card exercise-card" data-ex-id="${escapeHtml(ex.id)}" tabindex="0">
        <div class="ex-thumb">
          ${thumbHtml}
          ${badgeHtml}
        </div>
        <div class="ex-card-body">
          <div class="ex-card-top">
            <h2 class="ex-name">${escapeHtml(ex.name)}</h2>
          </div>
          <div class="ex-badges">
            <span class="pill ${locationPillClass(ex.location)}">${formatLocationLabel(ex.location)}</span>
            ${ex.category ? `<span class="pill pill-neutral">${escapeHtml(ex.category)}</span>` : ''}
          </div>
          <div class="ex-meta-line">
            <span>${escapeHtml(targetText)}</span>
            <button class="btn btn-xs btn-secondary ex-quick-log" data-quick-log="${escapeHtml(ex.id)}" type="button">+ Log</button>
          </div>
        </div>
      </article>
    `;
  }).join('');

  // Load any uploaded photo thumbnails asynchronously
  listEl.querySelectorAll('img[data-media-thumb]').forEach(async (img) => {
    const url = await resolveMediaUrl(img.dataset.mediaThumb);
    if (url) img.src = url;
  });

  // Card click -> detail view; quick log button -> add to active workout
  listEl.querySelectorAll('.exercise-card').forEach(card => {
    card.addEventListener('click', (e) => {
      const quickBtn = e.target.closest('[data-quick-log]');
      if (quickBtn) {
        e.stopPropagation();
        quickLogExercise(quickBtn.dataset.quickLog);
        return;
      }
      openExerciseDetailModal(card.dataset.exId);
    });
  });
}

// ---------- Exercise Detail Modal ----------
async function renderMediaStageHtml(ex) {
  if (ex.mediaType === 'image' && ex.mediaId) {
    const url = await resolveMediaUrl(ex.mediaId);
    if (url) {
      return `<div class="media-stage"><img src="${url}" alt="${escapeHtml(ex.name)}" /></div>`;
    }
  }
  if (ex.mediaType === 'video' && ex.mediaId) {
    const url = await resolveMediaUrl(ex.mediaId);
    if (url) {
      return `<div class="media-stage"><video src="${url}" controls playsinline preload="metadata"></video></div>`;
    }
  }
  if (ex.mediaType === 'videoUrl' && ex.videoUrl) {
    const parsed = parseVideoEmbedUrl(ex.videoUrl);
    if (parsed?.type === 'iframe') {
      return `
        <div class="media-stage">
          <iframe class="embed-frame" src="${escapeHtml(parsed.src)}" title="${escapeHtml(ex.name)} video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
          <div style="padding: 8px 12px; display:flex; justify-content:space-between; align-items:center; font-size:0.8rem;">
            <span style="color:var(--text-muted)">External video link</span>
            <a href="${escapeHtml(ex.videoUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent); font-weight:700;">Open Video ↗</a>
          </div>
        </div>
      `;
    }
    if (parsed?.type === 'video') {
      return `<div class="media-stage"><video src="${escapeHtml(parsed.src)}" controls playsinline preload="metadata"></video></div>`;
    }
    return `
      <div class="media-stage" style="padding:14px; text-align:center;">
        ${getDiagramSvg(ex.diagramId)}
        <a class="btn btn-secondary btn-sm" style="margin-top:8px;" href="${escapeHtml(ex.videoUrl)}" target="_blank" rel="noopener noreferrer">Open Video Link ↗</a>
      </div>
    `;
  }
  return `<div class="media-stage">${getDiagramSvg(ex.diagramId)}</div>`;
}

async function openExerciseDetailModal(exerciseId, { readOnlyPeek = false } = {}) {
  const ex = state.exercises.find(e => e.id === exerciseId);
  if (!ex) return;

  const mediaHtml = await renderMediaStageHtml(ex);
  const last = getLastExerciseHistory(ex.id);
  const lastHtml = last
    ? `
      <div class="section-label">Last Logged (${formatDateHeading(last.workout.dateISO)})</div>
      <div class="card" style="padding:10px 12px; background:var(--surface-2);">
        <div class="history-sets-text">
          ${last.item.sets.map((s, idx) => `<span class="set-chip">S${idx + 1}: ${escapeHtml(s.reps || '0')} × ${escapeHtml(s.weight || '0')} ${escapeHtml(s.unit || '')}</span>`).join('')}
        </div>
        ${last.item.notes ? `<p style="margin:6px 0 0; font-size:0.82rem; color:var(--text-muted);">${escapeHtml(last.item.notes)}</p>` : ''}
      </div>
    `
    : '';

  openModal(`
    <div class="modal-header">
      <div>
        <h2 class="modal-title">${escapeHtml(ex.name)}</h2>
        <div class="ex-badges" style="margin-top:5px;">
          <span class="pill ${locationPillClass(ex.location)}">${formatLocationLabel(ex.location)}</span>
          ${ex.category ? `<span class="pill pill-neutral">${escapeHtml(ex.category)}</span>` : ''}
        </div>
      </div>
      <button class="icon-btn" id="closeModalBtn" type="button" aria-label="Close">&times;</button>
    </div>

    ${mediaHtml}

    <div class="target-grid">
      <div class="target-box">
        <span class="target-label">Target Sets</span>
        <span class="target-val">${escapeHtml(ex.targetSets || '—')}</span>
      </div>
      <div class="target-box">
        <span class="target-label">Reps / Hold</span>
        <span class="target-val">${escapeHtml(ex.targetReps || '—')}</span>
      </div>
      <div class="target-box">
        <span class="target-label">Load / Band</span>
        <span class="target-val">${escapeHtml(ex.targetLoad || '—')}</span>
      </div>
    </div>

    <div class="section-label">Instructions &amp; Form Cues</div>
    <div class="description-box">${escapeHtml(ex.description || 'No description added yet.')}</div>

    ${lastHtml}

    <div class="action-bar">
      ${readOnlyPeek ? `
        <button class="btn btn-primary btn-block" id="closePeekBtn" type="button">Back to Workout</button>
      ` : `
        <button class="btn btn-primary" style="flex:1" id="detailLogBtn" type="button">+ Add to Workout</button>
        <button class="btn btn-secondary" id="detailEditBtn" type="button">Edit</button>
        <button class="btn btn-danger" id="detailDeleteBtn" type="button" aria-label="Delete exercise">Delete</button>
      `}
    </div>
  `);

  document.getElementById('closeModalBtn')?.addEventListener('click', closeModal);
  document.getElementById('closePeekBtn')?.addEventListener('click', closeModal);
  document.getElementById('detailLogBtn')?.addEventListener('click', () => {
    closeModal();
    quickLogExercise(ex.id);
  });
  document.getElementById('detailEditBtn')?.addEventListener('click', () => {
    openExerciseFormModal(ex);
  });
  document.getElementById('detailDeleteBtn')?.addEventListener('click', async () => {
    if (!confirm(`Delete "${ex.name}" from your exercise library? Your past workout logs will remain intact.`)) return;
    revokeCachedMedia(ex.mediaId);
    await deleteExercise(ex.id);
    state.exercises = await getAllExercises();
    closeModal();
    renderExercisesTab();
    showToast('Exercise removed');
  });
}

// ---------- Add / Edit Exercise Modal ----------
async function openExerciseFormModal(existing = null) {
  const isEdit = Boolean(existing);
  const draft = existing
    ? { ...existing }
    : {
        name: '',
        location: state.filterLocation === 'gym' || state.filterLocation === 'home' ? state.filterLocation : 'home',
        category: 'Mobility / Rehab',
        targetSets: '3',
        targetReps: '12',
        targetLoad: '',
        description: '',
        diagramId: 'generic-motion',
        mediaType: 'diagram',
        videoUrl: '',
        mediaId: null
      };

  let pendingFile = null;
  let pendingFileKind = null; // 'image' | 'video'
  let pendingPreviewUrl = null;
  let existingMediaUrl = draft.mediaId ? await resolveMediaUrl(draft.mediaId) : null;

  openModal(`
    <div class="modal-header">
      <h2 class="modal-title">${isEdit ? 'Edit Exercise' : 'New Prescribed Exercise'}</h2>
      <button class="icon-btn" id="closeModalBtn" type="button" aria-label="Close">&times;</button>
    </div>

    <form id="exerciseForm" class="form-stack">
      <div class="field">
        <label for="exName">Exercise Name *</label>
        <input class="input" id="exName" type="text" required placeholder="e.g. Single-Leg Balance Reach" value="${escapeHtml(draft.name)}" />
      </div>

      <div class="field">
        <span class="field-label">Where do you do this?</span>
        <div class="segmented-control" id="locPicker">
          <button type="button" class="seg-btn ${draft.location === 'gym' ? 'active' : ''}" data-val="gym">Gym</button>
          <button type="button" class="seg-btn ${draft.location === 'home' ? 'active' : ''}" data-val="home">Home</button>
          <button type="button" class="seg-btn ${draft.location === 'both' ? 'active' : ''}" data-val="both">Both</button>
        </div>
      </div>

      <div class="field">
        <label for="exCategory">Focus Area</label>
        <select class="select" id="exCategory">
          ${CATEGORIES.map(c => `<option value="${escapeHtml(c)}" ${draft.category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
        </select>
      </div>

      <div class="form-row-3">
        <div class="field">
          <label for="exSets">Target Sets</label>
          <input class="input" id="exSets" type="text" placeholder="3" value="${escapeHtml(draft.targetSets)}" />
        </div>
        <div class="field">
          <label for="exReps">Reps / Hold</label>
          <input class="input" id="exReps" type="text" placeholder="12 or 30s" value="${escapeHtml(draft.targetReps)}" />
        </div>
        <div class="field">
          <label for="exLoad">Load / Band</label>
          <input class="input" id="exLoad" type="text" placeholder="10 kg" value="${escapeHtml(draft.targetLoad)}" />
        </div>
      </div>

      <div class="field">
        <label for="exDesc">Explanation &amp; Biokineticist Cues</label>
        <textarea class="textarea" id="exDesc" placeholder="Step-by-step instructions, posture cues, tempo, or pain limits...">${escapeHtml(draft.description)}</textarea>
      </div>

      <div class="field">
        <span class="field-label">Visual Guide (Diagram, Photo, or Video)</span>
        <div class="segmented-control" style="grid-template-columns: repeat(4, 1fr);" id="mediaTypeTabs">
          <button type="button" class="seg-btn ${draft.mediaType === 'diagram' ? 'active' : ''}" data-mt="diagram">Diagram</button>
          <button type="button" class="seg-btn ${draft.mediaType === 'image' ? 'active' : ''}" data-mt="image">Photo</button>
          <button type="button" class="seg-btn ${draft.mediaType === 'video' ? 'active' : ''}" data-mt="video">Video</button>
          <button type="button" class="seg-btn ${draft.mediaType === 'videoUrl' ? 'active' : ''}" data-mt="videoUrl">Link</button>
        </div>
      </div>

      <!-- Diagram Picker Panel -->
      <div id="panelDiagram" class="${draft.mediaType === 'diagram' ? '' : 'hidden'}">
        <div class="diagram-grid" id="diagramGrid">
          ${DIAGRAM_PRESETS.map(d => `
            <button type="button" class="diagram-option ${draft.diagramId === d.id ? 'selected' : ''}" data-did="${escapeHtml(d.id)}">
              ${d.svg}
              <span>${escapeHtml(d.label)}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <!-- Photo Upload Panel -->
      <div id="panelImage" class="${draft.mediaType === 'image' ? '' : 'hidden'}">
        <div class="upload-zone">
          <div id="imagePreviewBox"></div>
          <div class="upload-actions">
            <label class="btn btn-primary btn-sm">
              Take Photo
              <input id="cameraPhotoInput" type="file" accept="image/*" capture="environment" class="hidden" />
            </label>
            <label class="btn btn-secondary btn-sm">
              Choose Photo
              <input id="galleryPhotoInput" type="file" accept="image/*" class="hidden" />
            </label>
          </div>
          <p style="margin:8px 0 0; font-size:0.76rem; color:var(--text-muted);">Photos are compressed and saved privately on your phone.</p>
        </div>
      </div>

      <!-- Video Upload Panel -->
      <div id="panelVideo" class="${draft.mediaType === 'video' ? '' : 'hidden'}">
        <div class="upload-zone">
          <div id="videoPreviewBox"></div>
          <div class="upload-actions">
            <label class="btn btn-primary btn-sm">
              Record / Pick Video
              <input id="videoFileInput" type="file" accept="video/*" class="hidden" />
            </label>
          </div>
          <p style="margin:8px 0 0; font-size:0.76rem; color:var(--text-muted);">Short demonstration clips work best for offline phone storage.</p>
        </div>
      </div>

      <!-- Video URL Panel -->
      <div id="panelVideoUrl" class="${draft.mediaType === 'videoUrl' ? '' : 'hidden'}">
        <div class="field">
          <label for="exVideoUrl">YouTube, Vimeo, or MP4 Link</label>
          <input class="input" id="exVideoUrl" type="url" placeholder="https://youtube.com/watch?v=..." value="${escapeHtml(draft.videoUrl || '')}" />
        </div>
      </div>

      <div class="action-bar">
        <button type="button" class="btn btn-secondary" id="cancelFormBtn">Cancel</button>
        <button type="submit" class="btn btn-primary" style="flex:1">${isEdit ? 'Save Changes' : 'Save Exercise'}</button>
      </div>
    </form>
  `);

  document.getElementById('closeModalBtn').addEventListener('click', closeModal);
  document.getElementById('cancelFormBtn').addEventListener('click', closeModal);

  // Location picker
  document.querySelectorAll('#locPicker .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      draft.location = btn.dataset.val;
      document.querySelectorAll('#locPicker .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
    });
  });

  // Media type tabs
  function syncMediaPanels() {
    document.getElementById('panelDiagram').classList.toggle('hidden', draft.mediaType !== 'diagram');
    document.getElementById('panelImage').classList.toggle('hidden', draft.mediaType !== 'image');
    document.getElementById('panelVideo').classList.toggle('hidden', draft.mediaType !== 'video');
    document.getElementById('panelVideoUrl').classList.toggle('hidden', draft.mediaType !== 'videoUrl');
  }

  document.querySelectorAll('#mediaTypeTabs .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      draft.mediaType = btn.dataset.mt;
      document.querySelectorAll('#mediaTypeTabs .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      syncMediaPanels();
    });
  });

  // Diagram selection
  document.querySelectorAll('#diagramGrid .diagram-option').forEach(opt => {
    opt.addEventListener('click', () => {
      draft.diagramId = opt.dataset.did;
      document.querySelectorAll('#diagramGrid .diagram-option').forEach(o => o.classList.toggle('selected', o === opt));
    });
  });

  function renderFilePreviews() {
    const imgBox = document.getElementById('imagePreviewBox');
    const vidBox = document.getElementById('videoPreviewBox');
    const activeImgSrc = pendingFileKind === 'image' ? pendingPreviewUrl : (draft.mediaType === 'image' ? existingMediaUrl : null);
    const activeVidSrc = pendingFileKind === 'video' ? pendingPreviewUrl : (draft.mediaType === 'video' ? existingMediaUrl : null);

    imgBox.innerHTML = activeImgSrc
      ? `<img src="${activeImgSrc}" alt="Preview" style="max-height:170px; width:100%; object-fit:contain; border-radius:10px; margin-bottom:8px;" />`
      : `<p style="margin:0; font-size:0.84rem; color:var(--text-muted);">No photo selected yet</p>`;

    vidBox.innerHTML = activeVidSrc
      ? `<video src="${activeVidSrc}" controls playsinline style="max-height:170px; width:100%; border-radius:10px; margin-bottom:8px; background:#000;"></video>`
      : `<p style="margin:0; font-size:0.84rem; color:var(--text-muted);">No video clip selected yet</p>`;
  }
  renderFilePreviews();

  async function handlePickedFile(file, kind) {
    if (!file) return;
    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    pendingFile = kind === 'image' ? await compressImageFile(file) : file;
    pendingFileKind = kind;
    pendingPreviewUrl = URL.createObjectURL(pendingFile);
    draft.mediaType = kind;
    document.querySelectorAll('#mediaTypeTabs .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.mt === kind));
    syncMediaPanels();
    renderFilePreviews();
  }

  document.getElementById('cameraPhotoInput').addEventListener('change', (e) => handlePickedFile(e.target.files[0], 'image'));
  document.getElementById('galleryPhotoInput').addEventListener('change', (e) => handlePickedFile(e.target.files[0], 'image'));
  document.getElementById('videoFileInput').addEventListener('change', (e) => handlePickedFile(e.target.files[0], 'video'));

  // Submit form
  document.getElementById('exerciseForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('exName').value.trim();
    if (!name) return;

    let finalMediaId = draft.mediaId;
    if (pendingFile && (draft.mediaType === 'image' || draft.mediaType === 'video')) {
      if (finalMediaId) {
        revokeCachedMedia(finalMediaId);
        await deleteMediaRecord(finalMediaId);
      }
      const savedMedia = await saveMediaBlob(pendingFile, pendingFile.name || `${name}-${draft.mediaType}`);
      finalMediaId = savedMedia.id;
    } else if (draft.mediaType === 'diagram' || draft.mediaType === 'videoUrl') {
      if (finalMediaId) {
        revokeCachedMedia(finalMediaId);
        await deleteMediaRecord(finalMediaId);
        finalMediaId = null;
      }
    }

    const saved = await saveExercise({
      ...draft,
      name,
      category: document.getElementById('exCategory').value,
      targetSets: document.getElementById('exSets').value.trim(),
      targetReps: document.getElementById('exReps').value.trim(),
      targetLoad: document.getElementById('exLoad').value.trim(),
      description: document.getElementById('exDesc').value.trim(),
      videoUrl: document.getElementById('exVideoUrl').value.trim(),
      mediaId: finalMediaId
    });

    if (pendingPreviewUrl) URL.revokeObjectURL(pendingPreviewUrl);
    state.exercises = await getAllExercises();
    closeModal();
    if (state.tab === 'exercises') renderExercisesTab();
    showToast(isEdit ? 'Exercise updated' : `Added "${saved.name}"`);
  });
}

// ---------- TAB 2: WORKOUT LOGGER ----------
function updateLiveDot() {
  document.getElementById('activeWorkoutDot').classList.toggle('hidden', !state.activeWorkout);
}

async function persistActiveWorkout() {
  updateLiveDot();
  await setMeta('active_workout_draft', state.activeWorkout);
}

function makeDefaultSetsForExercise(ex) {
  const last = getLastExerciseHistory(ex.id);
  if (last && last.item.sets.length > 0) {
    return last.item.sets.map(s => ({
      reps: s.reps || ex.targetReps || '10',
      weight: s.weight || '',
      unit: s.unit || state.settings.defaultUnit,
      done: false
    }));
  }
  const count = Math.min(6, Math.max(1, parseInt(ex.targetSets, 10) || 3));
  const defaultUnit = /bodyweight|\bbw\b/i.test(ex.targetLoad || '')
    ? 'BW'
    : /band/i.test(ex.targetLoad || '')
      ? 'band'
      : state.settings.defaultUnit;
  const cleanReps = (ex.targetReps || '10').replace(/[^\d-].*$/, '') || '10';
  const cleanWeight = (ex.targetLoad || '').replace(/\s*(kg|lbs)\b.*$/i, '').trim();
  return Array.from({ length: count }, () => ({
    reps: cleanReps,
    weight: defaultUnit === 'BW' ? '0' : cleanWeight,
    unit: defaultUnit,
    done: false
  }));
}

async function startNewWorkout(location = 'gym', seedItems = null, titleOverride = null) {
  const now = new Date().toISOString();
  const title = titleOverride || (location === 'gym' ? 'Gym Session' : location === 'home' ? 'Home Session' : 'Biokinetics Workout');
  state.activeWorkout = {
    id: uid('wo'),
    title,
    location,
    startedAt: now,
    dateISO: now,
    painLevel: 0,
    notes: '',
    items: seedItems || []
  };
  await persistActiveWorkout();
  setTab('workout');
}

async function quickLogExercise(exerciseId) {
  const ex = state.exercises.find(e => e.id === exerciseId);
  if (!ex) return;
  if (!state.activeWorkout) {
    const loc = ex.location === 'both' ? 'home' : ex.location;
    await startNewWorkout(loc, [
      {
        exerciseId: ex.id,
        exerciseName: ex.name,
        notes: '',
        sets: makeDefaultSetsForExercise(ex)
      }
    ]);
    showToast(`Started workout with ${ex.name}`);
    return;
  }

  const already = state.activeWorkout.items.find(it => it.exerciseId === ex.id);
  if (already) {
    setTab('workout');
    showToast(`${ex.name} is already in your workout`);
    return;
  }
  state.activeWorkout.items.push({
    exerciseId: ex.id,
    exerciseName: ex.name,
    notes: '',
    sets: makeDefaultSetsForExercise(ex)
  });
  await persistActiveWorkout();
  setTab('workout');
  showToast(`Added ${ex.name}`);
}

function startRestTimer(seconds) {
  clearInterval(state.restTimer.intervalId);
  state.restTimer.remaining = seconds;
  state.restTimer.running = true;
  updateRestBarUI();
  state.restTimer.intervalId = setInterval(() => {
    state.restTimer.remaining -= 1;
    if (state.restTimer.remaining <= 0) {
      clearInterval(state.restTimer.intervalId);
      state.restTimer.remaining = 0;
      state.restTimer.running = false;
      playBeep();
      showToast('Rest complete — ready for next set');
    }
    updateRestBarUI();
  }, 1000);
}

function stopRestTimer() {
  clearInterval(state.restTimer.intervalId);
  state.restTimer.remaining = 0;
  state.restTimer.running = false;
  updateRestBarUI();
}

function updateRestBarUI() {
  const el = document.getElementById('restTimerText');
  const stopBtn = document.getElementById('restStopBtn');
  if (!el) return;
  if (state.restTimer.running) {
    el.textContent = `Rest: ${formatDurationClock(state.restTimer.remaining)}`;
    stopBtn?.classList.remove('hidden');
  } else {
    el.textContent = `Rest Timer (${state.settings.restSeconds}s)`;
    stopBtn?.classList.add('hidden');
  }
}

function startElapsedClockLoop() {
  clearInterval(state.elapsedTimerId);
  const update = () => {
    const el = document.getElementById('elapsedClock');
    if (!el || !state.activeWorkout) return;
    const sec = (Date.now() - new Date(state.activeWorkout.startedAt).getTime()) / 1000;
    el.textContent = formatDurationClock(sec);
  };
  update();
  state.elapsedTimerId = setInterval(update, 1000);
}

function openExercisePickerModal() {
  let pickerLoc = state.activeWorkout?.location === 'gym' || state.activeWorkout?.location === 'home'
    ? state.activeWorkout.location
    : 'all';
  let pickerSearch = '';

  const renderPickerList = () => {
    const q = pickerSearch.trim().toLowerCase();
    const addedIds = new Set((state.activeWorkout?.items || []).map(i => i.exerciseId));
    const list = state.exercises.filter(ex => {
      if (!matchesLocation(ex, pickerLoc)) return false;
      if (!q) return true;
      return ex.name.toLowerCase().includes(q) || (ex.category || '').toLowerCase().includes(q);
    });

    const container = document.getElementById('pickerList');
    if (list.length === 0) {
      container.innerHTML = `<p style="text-align:center; color:var(--text-muted); padding:20px 0;">No matching exercises.</p>`;
      return;
    }

    container.innerHTML = list.map(ex => {
      const added = addedIds.has(ex.id);
      return `
        <div class="card" style="padding:10px 12px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
          <div style="min-width:0;">
            <div style="font-weight:700; font-size:0.93rem;">${escapeHtml(ex.name)}</div>
            <div style="display:flex; gap:5px; margin-top:3px; align-items:center;">
              <span class="pill ${locationPillClass(ex.location)}">${formatLocationLabel(ex.location)}</span>
              ${ex.targetSets ? `<span style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(ex.targetSets)}×${escapeHtml(ex.targetReps || '')}</span>` : ''}
            </div>
          </div>
          <button type="button" class="btn btn-sm ${added ? 'btn-secondary' : 'btn-primary'}" data-pick-ex="${escapeHtml(ex.id)}">
            ${added ? 'Added ✓' : '+ Add'}
          </button>
        </div>
      `;
    }).join('');

    container.querySelectorAll('[data-pick-ex]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const ex = state.exercises.find(e => e.id === btn.dataset.pickEx);
        if (!ex || !state.activeWorkout) return;
        const exists = state.activeWorkout.items.some(i => i.exerciseId === ex.id);
        if (!exists) {
          state.activeWorkout.items.push({
            exerciseId: ex.id,
            exerciseName: ex.name,
            notes: '',
            sets: makeDefaultSetsForExercise(ex)
          });
          await persistActiveWorkout();
          renderPickerList();
          renderWorkoutTab();
          showToast(`Added ${ex.name}`);
        }
      });
    });
  };

  openModal(`
    <div class="modal-header">
      <h2 class="modal-title">Add Exercises</h2>
      <button class="icon-btn" id="closeModalBtn" type="button" aria-label="Close">&times;</button>
    </div>

    <div class="controls-stack">
      <div class="segmented-control" id="pickerLocSeg">
        <button type="button" class="seg-btn ${pickerLoc === 'all' ? 'active' : ''}" data-ploc="all">All</button>
        <button type="button" class="seg-btn ${pickerLoc === 'gym' ? 'active' : ''}" data-ploc="gym">Gym</button>
        <button type="button" class="seg-btn ${pickerLoc === 'home' ? 'active' : ''}" data-ploc="home">Home</button>
      </div>
      <div class="search-box">
        <svg class="search-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input id="pickerSearchInput" type="search" placeholder="Filter exercises..." />
      </div>
    </div>

    <div id="pickerList" class="card-list"></div>

    <div class="action-bar">
      <button type="button" class="btn btn-secondary" id="pickerNewExBtn">+ Create New Exercise</button>
      <button type="button" class="btn btn-primary" style="flex:1" id="pickerDoneBtn">Done</button>
    </div>
  `);

  document.getElementById('closeModalBtn').addEventListener('click', closeModal);
  document.getElementById('pickerDoneBtn').addEventListener('click', closeModal);
  document.getElementById('pickerNewExBtn').addEventListener('click', () => openExerciseFormModal());

  document.querySelectorAll('#pickerLocSeg .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      pickerLoc = btn.dataset.ploc;
      document.querySelectorAll('#pickerLocSeg .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderPickerList();
    });
  });

  document.getElementById('pickerSearchInput').addEventListener('input', (e) => {
    pickerSearch = e.target.value;
    renderPickerList();
  });

  renderPickerList();
}

function renderWorkoutTab() {
  const container = document.getElementById('workoutContainer');

  if (!state.activeWorkout) {
    clearInterval(state.elapsedTimerId);
    const recent = state.workouts.slice(0, 3);
    container.innerHTML = `
      <div class="hero-launcher">
        <h2>Ready to train?</h2>
        <p>Start a gym or home session to log exercises, sets, reps, weights, and recovery notes.</p>
        <div class="start-grid">
          <button class="start-tile" id="startGymBtn" type="button">
            <strong>Gym Workout</strong>
            <span>Machines, weights &amp; cables</span>
          </button>
          <button class="start-tile" id="startHomeBtn" type="button">
            <strong>Home Workout</strong>
            <span>Mat, bands &amp; bodyweight</span>
          </button>
          <button class="start-tile start-tile-wide" id="startCustomBtn" type="button">
            <div>
              <strong>Custom / Mixed Session</strong>
              <span>Pick any exercise from your full library</span>
            </div>
            <span>&rarr;</span>
          </button>
        </div>
      </div>

      ${recent.length ? `
        <div class="section-label">Repeat a Recent Workout</div>
        <div class="card-list">
          ${recent.map(wo => `
            <div class="card" style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
              <div style="min-width:0;">
                <div style="font-weight:700;">${escapeHtml(wo.title)}</div>
                <div style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">
                  ${formatDateHeading(wo.dateISO)} • ${wo.items.length} exercise${wo.items.length === 1 ? '' : 's'}
                </div>
              </div>
              <button class="btn btn-sm btn-secondary" data-repeat-wo="${escapeHtml(wo.id)}" type="button">Repeat</button>
            </div>
          `).join('')}
        </div>
      ` : ''}
    `;

    document.getElementById('startGymBtn').addEventListener('click', () => startNewWorkout('gym'));
    document.getElementById('startHomeBtn').addEventListener('click', () => startNewWorkout('home'));
    document.getElementById('startCustomBtn').addEventListener('click', () => startNewWorkout('other'));
    container.querySelectorAll('[data-repeat-wo]').forEach(btn => {
      btn.addEventListener('click', () => repeatWorkoutById(btn.dataset.repeatWo));
    });
    return;
  }

  const wo = state.activeWorkout;
  const elapsedSec = (Date.now() - new Date(wo.startedAt).getTime()) / 1000;

  container.innerHTML = `
    <div class="active-banner">
      <div class="active-top-row">
        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
          <span class="timer-pill" id="elapsedClock">${formatDurationClock(elapsedSec)}</span>
          <select id="activeWoLoc" class="set-select" style="width:auto; padding:5px 9px;" aria-label="Workout location">
            <option value="gym" ${wo.location === 'gym' ? 'selected' : ''}>Gym</option>
            <option value="home" ${wo.location === 'home' ? 'selected' : ''}>Home</option>
            <option value="other" ${wo.location === 'other' ? 'selected' : ''}>Mixed</option>
          </select>
        </div>
        <button class="btn btn-success btn-sm" id="finishWorkoutBtn" type="button">Finish &amp; Save</button>
      </div>

      <div class="rest-bar">
        <span id="restTimerText">Rest Timer (${state.settings.restSeconds}s)</span>
        <div style="display:flex; gap:6px;">
          <button class="btn btn-xs btn-secondary" id="restStartBtn" type="button">${state.settings.restSeconds}s</button>
          <button class="btn btn-xs btn-secondary" id="restPlusBtn" type="button">+30s</button>
          <button class="btn btn-xs btn-danger hidden" id="restStopBtn" type="button">Stop</button>
        </div>
      </div>
    </div>

    <div id="activeItemsList">
      ${wo.items.length === 0 ? `
        <div class="empty-state" style="margin-bottom:12px;">
          <h3>No exercises added yet</h3>
          <p>Tap below to pick exercises from your Gym or Home list.</p>
        </div>
      ` : wo.items.map((item, exIdx) => {
        const refEx = state.exercises.find(e => e.id === item.exerciseId);
        const last = getLastExerciseHistory(item.exerciseId);
        const hintParts = [];
        if (refEx?.targetSets) hintParts.push(`Prescribed: ${refEx.targetSets}×${refEx.targetReps || ''} ${refEx.targetLoad || ''}`.trim());
        if (last) {
          const prevStr = last.item.sets.map(s => `${s.reps}×${s.weight}${s.unit || ''}`).join(', ');
          hintParts.push(`Last: ${prevStr}`);
        }
        return `
          <article class="card workout-ex-card" data-item-idx="${exIdx}">
            <div class="wo-ex-header">
              <div style="min-width:0;">
                <h3 style="margin:0; font-size:1rem; font-weight:750;">${escapeHtml(item.exerciseName)}</h3>
                ${hintParts.length ? `<p class="wo-ex-hint">${escapeHtml(hintParts.join(' • '))}</p>` : ''}
              </div>
              <div style="display:flex; gap:6px; flex-shrink:0;">
                ${refEx ? `<button class="icon-btn" data-peek-ex="${escapeHtml(refEx.id)}" type="button" title="View diagram &amp; instructions">?</button>` : ''}
                <button class="icon-btn" data-remove-item="${exIdx}" type="button" title="Remove exercise">&times;</button>
              </div>
            </div>

            <div class="sets-table">
              <div class="sets-head">
                <span>Set</span>
                <span>Weight / Load</span>
                <span>Unit</span>
                <span>Reps / s</span>
                <span>Done</span>
                <span></span>
              </div>
              ${item.sets.map((s, sIdx) => `
                <div class="set-row ${s.done ? 'done' : ''}" data-set-idx="${sIdx}">
                  <span class="set-num">${sIdx + 1}</span>
                  <input class="set-input" data-field="weight" type="text" inputmode="decimal" placeholder="0" value="${escapeHtml(s.weight)}" aria-label="Set ${sIdx + 1} weight" />
                  <select class="set-select" data-field="unit" aria-label="Set ${sIdx + 1} unit">
                    <option value="kg" ${s.unit === 'kg' ? 'selected' : ''}>kg</option>
                    <option value="lbs" ${s.unit === 'lbs' ? 'selected' : ''}>lbs</option>
                    <option value="BW" ${s.unit === 'BW' ? 'selected' : ''}>BW</option>
                    <option value="band" ${s.unit === 'band' ? 'selected' : ''}>Band</option>
                    <option value="sec" ${s.unit === 'sec' ? 'selected' : ''}>sec</option>
                  </select>
                  <input class="set-input" data-field="reps" type="text" inputmode="numeric" placeholder="10" value="${escapeHtml(s.reps)}" aria-label="Set ${sIdx + 1} reps" />
                  <button class="set-check" data-toggle-set="${sIdx}" type="button" aria-label="Complete set ${sIdx + 1}">&#10003;</button>
                  <button class="set-del" data-del-set="${sIdx}" type="button" aria-label="Delete set ${sIdx + 1}">&times;</button>
                </div>
              `).join('')}
            </div>

            <div class="wo-ex-footer">
              <button class="btn btn-xs btn-secondary" data-add-set="${exIdx}" type="button">+ Add Set</button>
              <input class="input" style="padding:8px 10px; font-size:0.85rem;" data-item-notes="${exIdx}" type="text" placeholder="Exercise notes (form, band colour, knee feel...)" value="${escapeHtml(item.notes || '')}" />
            </div>
          </article>
        `;
      }).join('')}
    </div>

    <button class="btn btn-primary btn-block" id="addExToWoBtn" type="button" style="margin-bottom:14px;">+ Add Exercise to Workout</button>

    <div class="card form-stack">
      <div class="field">
        <label for="woTitleInput">Session Name</label>
        <input class="input" id="woTitleInput" type="text" value="${escapeHtml(wo.title)}" />
      </div>
      <div class="field">
        <label for="woPainInput">Discomfort / Pain Level (0 = none, 10 = severe): <strong id="woPainVal">${wo.painLevel ?? 0}</strong>/10</label>
        <input id="woPainInput" type="range" min="0" max="10" step="1" value="${wo.painLevel ?? 0}" style="width:100%; accent-color:var(--accent);" />
      </div>
      <div class="field">
        <label for="woNotesInput">Workout Notes</label>
        <textarea class="textarea" id="woNotesInput" style="min-height:70px;" placeholder="How did the session feel overall? Any feedback for your biokineticist?">${escapeHtml(wo.notes || '')}</textarea>
      </div>
      <div class="action-bar" style="margin-top:4px;">
        <button class="btn btn-danger" id="discardWorkoutBtn" type="button">Discard</button>
        <button class="btn btn-success" style="flex:1" id="finishWorkoutBtnBottom" type="button">Finish &amp; Save Workout</button>
      </div>
    </div>
  `;

  startElapsedClockLoop();
  updateRestBarUI();

  // Wire header controls
  document.getElementById('activeWoLoc').addEventListener('change', async (e) => {
    state.activeWorkout.location = e.target.value;
    await persistActiveWorkout();
  });

  document.getElementById('restStartBtn').addEventListener('click', () => startRestTimer(state.settings.restSeconds));
  document.getElementById('restPlusBtn').addEventListener('click', () => {
    const base = state.restTimer.running ? state.restTimer.remaining : 0;
    startRestTimer(base + 30);
  });
  document.getElementById('restStopBtn').addEventListener('click', stopRestTimer);
  document.getElementById('addExToWoBtn').addEventListener('click', openExercisePickerModal);

  // Wire session metadata inputs without re-render
  document.getElementById('woTitleInput').addEventListener('input', (e) => {
    state.activeWorkout.title = e.target.value;
    persistActiveWorkout();
  });
  document.getElementById('woPainInput').addEventListener('input', (e) => {
    state.activeWorkout.painLevel = Number(e.target.value);
    document.getElementById('woPainVal').textContent = e.target.value;
    persistActiveWorkout();
  });
  document.getElementById('woNotesInput').addEventListener('input', (e) => {
    state.activeWorkout.notes = e.target.value;
    persistActiveWorkout();
  });

  // Wire exercise cards inside workout
  container.querySelectorAll('.workout-ex-card').forEach(card => {
    const itemIdx = Number(card.dataset.itemIdx);

    card.querySelector('[data-peek-ex]')?.addEventListener('click', (e) => {
      openExerciseDetailModal(e.currentTarget.dataset.peekEx, { readOnlyPeek: true });
    });

    card.querySelector('[data-remove-item]')?.addEventListener('click', async () => {
      state.activeWorkout.items.splice(itemIdx, 1);
      await persistActiveWorkout();
      renderWorkoutTab();
    });

    card.querySelector('[data-add-set]')?.addEventListener('click', async () => {
      const sets = state.activeWorkout.items[itemIdx].sets;
      const lastSet = sets[sets.length - 1] || { reps: '10', weight: '0', unit: state.settings.defaultUnit };
      sets.push({ reps: lastSet.reps, weight: lastSet.weight, unit: lastSet.unit, done: false });
      await persistActiveWorkout();
      renderWorkoutTab();
    });

    card.querySelector('[data-item-notes]')?.addEventListener('input', (e) => {
      state.activeWorkout.items[itemIdx].notes = e.target.value;
      persistActiveWorkout();
    });

    card.querySelectorAll('.set-row').forEach(row => {
      const sIdx = Number(row.dataset.setIdx);

      row.querySelectorAll('[data-field]').forEach(input => {
        const evtName = input.tagName === 'SELECT' ? 'change' : 'input';
        input.addEventListener(evtName, (e) => {
          state.activeWorkout.items[itemIdx].sets[sIdx][input.dataset.field] = e.target.value;
          persistActiveWorkout();
        });
      });

      row.querySelector('[data-toggle-set]')?.addEventListener('click', async () => {
        const setObj = state.activeWorkout.items[itemIdx].sets[sIdx];
        setObj.done = !setObj.done;
        row.classList.toggle('done', setObj.done);
        await persistActiveWorkout();
        if (setObj.done) {
          startRestTimer(state.settings.restSeconds);
        }
      });

      row.querySelector('[data-del-set]')?.addEventListener('click', async () => {
        const sets = state.activeWorkout.items[itemIdx].sets;
        if (sets.length <= 1) {
          showToast('Keep at least 1 set or remove the exercise');
          return;
        }
        sets.splice(sIdx, 1);
        await persistActiveWorkout();
        renderWorkoutTab();
      });
    });
  });

  const handleFinish = async () => {
    const current = state.activeWorkout;
    if (!current || current.items.length === 0) {
      showToast('Add at least one exercise before saving');
      return;
    }
    const durationMinutes = Math.max(
      1,
      Math.round((Date.now() - new Date(current.startedAt).getTime()) / 60000)
    );
    await saveWorkout({
      ...current,
      title: (current.title || '').trim() || `${formatLocationLabel(current.location)} Workout`,
      durationMinutes
    });
    stopRestTimer();
    clearInterval(state.elapsedTimerId);
    state.activeWorkout = null;
    await persistActiveWorkout();
    state.workouts = await getAllWorkouts();
    setTab('history');
    showToast('Workout saved to history!');
  };

  document.getElementById('finishWorkoutBtn').addEventListener('click', handleFinish);
  document.getElementById('finishWorkoutBtnBottom').addEventListener('click', handleFinish);

  document.getElementById('discardWorkoutBtn').addEventListener('click', async () => {
    if (!confirm('Discard this in-progress workout?')) return;
    stopRestTimer();
    clearInterval(state.elapsedTimerId);
    state.activeWorkout = null;
    await persistActiveWorkout();
    renderWorkoutTab();
    showToast('Workout discarded');
  });
}

async function repeatWorkoutById(workoutId) {
  const wo = state.workouts.find(w => w.id === workoutId);
  if (!wo) return;
  if (state.activeWorkout && !confirm('Replace your current in-progress workout with this template?')) return;
  const seedItems = (wo.items || []).map(it => ({
    exerciseId: it.exerciseId,
    exerciseName: it.exerciseName,
    notes: '',
    sets: (it.sets || []).map(s => ({
      reps: s.reps || '10',
      weight: s.weight || '',
      unit: s.unit || state.settings.defaultUnit,
      done: false
    }))
  }));
  await startNewWorkout(wo.location || 'home', seedItems, wo.title);
  showToast('Workout loaded — ready to go!');
}

// ---------- TAB 3: HISTORY ----------
function renderHistoryTab() {
  const all = state.workouts;
  const oneWeekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const thisWeek = all.filter(w => new Date(w.dateISO).getTime() >= oneWeekAgo).length;
  const totalSets = all.reduce((sum, w) => sum + (w.items || []).reduce((s, it) => s + (it.sets || []).filter(st => st.done !== false).length, 0), 0);

  document.getElementById('historyStats').innerHTML = `
    <div class="stat-card">
      <div class="stat-value">${all.length}</div>
      <div class="stat-label">Workouts</div>
    </div>
    <div class="stat-card">
      <div class="stat-value">${thisWeek}</div>
      <div class="stat-label">Last 7 Days</div>
    </div>
    <div class="stat-card">
      <div class="stat-value">${totalSets}</div>
      <div class="stat-label">Sets Logged</div>
    </div>
  `;

  document.querySelectorAll('#tab-history .seg-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.hloc === state.historyLocation);
  });

  const filtered = all.filter(w => state.historyLocation === 'all' || w.location === state.historyLocation);
  const listEl = document.getElementById('historyList');

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <h3>No workouts logged yet</h3>
        <p>Start a Gym or Home workout to track your sets, weights, and progress.</p>
        <button class="btn btn-primary btn-sm" id="historyStartBtn" type="button">Start Workout</button>
      </div>
    `;
    listEl.querySelector('#historyStartBtn')?.addEventListener('click', () => setTab('workout'));
    return;
  }

  listEl.innerHTML = filtered.map(wo => {
    const isExpanded = state.expandedWorkouts.has(wo.id);
    const totalWoSets = (wo.items || []).reduce((s, it) => s + (it.sets || []).length, 0);
    return `
      <article class="card" data-wo-id="${escapeHtml(wo.id)}">
        <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:10px; cursor:pointer;" data-toggle-wo="${escapeHtml(wo.id)}">
          <div>
            <h3 style="margin:0; font-size:1rem; font-weight:750;">${escapeHtml(wo.title)}</h3>
            <div style="font-size:0.79rem; color:var(--text-muted); margin-top:2px;">
              ${formatDateHeading(wo.dateISO)} • ${formatTimeShort(wo.dateISO)}
              ${wo.durationMinutes ? ` • ${wo.durationMinutes} min` : ''}
            </div>
            <div class="ex-badges" style="margin-top:7px;">
              <span class="pill ${locationPillClass(wo.location)}">${formatLocationLabel(wo.location)}</span>
              <span class="pill pill-neutral">${(wo.items || []).length} exercises • ${totalWoSets} sets</span>
              ${typeof wo.painLevel === 'number' && wo.painLevel > 0 ? `<span class="pill ${wo.painLevel >= 6 ? 'pill-danger' : 'pill-neutral'}">Pain ${wo.painLevel}/10</span>` : ''}
            </div>
          </div>
          <span style="color:var(--text-muted); font-size:0.85rem; font-weight:700;">${isExpanded ? 'Hide' : 'Details'}</span>
        </div>

        ${isExpanded ? `
          <div class="history-item-list">
            ${wo.notes ? `<p style="margin:0; font-size:0.84rem; color:var(--text-muted);"><strong>Notes:</strong> ${escapeHtml(wo.notes)}</p>` : ''}
            ${(wo.items || []).map(it => `
              <div class="history-ex-block">
                <div class="history-ex-title">${escapeHtml(it.exerciseName)}</div>
                <div class="history-sets-text">
                  ${(it.sets || []).map((s, idx) => `
                    <span class="set-chip">S${idx + 1}: ${escapeHtml(s.reps || '0')} × ${s.unit === 'BW' ? 'BW' : `${escapeHtml(s.weight || '0')} ${escapeHtml(s.unit || '')}`}</span>
                  `).join('')}
                </div>
                ${it.notes ? `<div style="margin-top:5px; font-size:0.78rem; color:var(--text-muted);">${escapeHtml(it.notes)}</div>` : ''}
              </div>
            `).join('')}
            <div class="action-bar" style="margin-top:4px;">
              <button class="btn btn-sm btn-secondary" style="flex:1" data-repeat-hist="${escapeHtml(wo.id)}" type="button">Repeat Workout</button>
              <button class="btn btn-sm btn-danger" data-del-wo="${escapeHtml(wo.id)}" type="button">Delete</button>
            </div>
          </div>
        ` : ''}
      </article>
    `;
  }).join('');

  listEl.querySelectorAll('[data-toggle-wo]').forEach(el => {
    el.addEventListener('click', () => {
      const id = el.dataset.toggleWo;
      if (state.expandedWorkouts.has(id)) state.expandedWorkouts.delete(id);
      else state.expandedWorkouts.add(id);
      renderHistoryTab();
    });
  });

  listEl.querySelectorAll('[data-repeat-hist]').forEach(btn => {
    btn.addEventListener('click', () => repeatWorkoutById(btn.dataset.repeatHist));
  });

  listEl.querySelectorAll('[data-del-wo]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Delete this workout from history?')) return;
      await deleteWorkout(btn.dataset.delWo);
      state.workouts = await getAllWorkouts();
      renderHistoryTab();
      showToast('Workout deleted');
    });
  });
}

// ---------- TAB 4: SETTINGS & BACKUP ----------
async function renderSettingsTab() {
  const summary = await getStorageSummary();
  const s = state.settings;
  const el = document.getElementById('settingsContainer');

  el.innerHTML = `
    <div class="card">
      <h2 style="margin:0 0 6px; font-size:1rem;">Preferences</h2>
      <div class="setting-row">
        <div>
          <div class="setting-title">Appearance</div>
          <div class="setting-desc">Light, Dark, or match phone</div>
        </div>
        <select id="setTheme" class="set-select" style="width:110px;">
          <option value="auto" ${s.theme === 'auto' ? 'selected' : ''}>Auto</option>
          <option value="light" ${s.theme === 'light' ? 'selected' : ''}>Light</option>
          <option value="dark" ${s.theme === 'dark' ? 'selected' : ''}>Dark</option>
        </select>
      </div>
      <div class="setting-row">
        <div>
          <div class="setting-title">Default Weight Unit</div>
          <div class="setting-desc">Used for new sets</div>
        </div>
        <select id="setUnit" class="set-select" style="width:110px;">
          <option value="kg" ${s.defaultUnit === 'kg' ? 'selected' : ''}>kg</option>
          <option value="lbs" ${s.defaultUnit === 'lbs' ? 'selected' : ''}>lbs</option>
        </select>
      </div>
      <div class="setting-row">
        <div>
          <div class="setting-title">Rest Timer Duration</div>
          <div class="setting-desc">Starts when a set is checked off</div>
        </div>
        <select id="setRest" class="set-select" style="width:110px;">
          <option value="30" ${s.restSeconds === 30 ? 'selected' : ''}>30 sec</option>
          <option value="45" ${s.restSeconds === 45 ? 'selected' : ''}>45 sec</option>
          <option value="60" ${s.restSeconds === 60 ? 'selected' : ''}>60 sec</option>
          <option value="90" ${s.restSeconds === 90 ? 'selected' : ''}>90 sec</option>
          <option value="120" ${s.restSeconds === 120 ? 'selected' : ''}>120 sec</option>
        </select>
      </div>
    </div>

    <div class="card">
      <h2 style="margin:0 0 6px; font-size:1rem;">Install on Your Phone</h2>
      <p style="margin:0 0 10px; font-size:0.84rem; color:var(--text-muted);">
        All exercises, photos, videos, and workout logs live privately on your device and work offline.
      </p>
      ${state.deferredInstallPrompt ? `
        <button class="btn btn-primary btn-block" id="pwaInstallBtn" type="button" style="margin-bottom:10px;">Install App to Home Screen</button>
      ` : ''}
      <ol class="steps-guide">
        <li><strong>iPhone (Safari):</strong> Tap the <strong>Share</strong> icon &rarr; <strong>Add to Home Screen</strong>.</li>
        <li><strong>Android (Chrome):</strong> Tap the <strong>&#8942; Menu</strong> &rarr; <strong>Add to Home screen / Install app</strong>.</li>
      </ol>
    </div>

    <div class="card">
      <h2 style="margin:0 0 6px; font-size:1rem;">Backup &amp; Restore</h2>
      <p style="margin:0 0 12px; font-size:0.83rem; color:var(--text-muted);">
        Saved locally: <strong>${summary.exerciseCount}</strong> exercises, <strong>${summary.workoutCount}</strong> workouts, <strong>${summary.mediaCount}</strong> media files (${formatBytes(summary.mediaBytes)}).
      </p>
      <div class="form-stack" style="gap:9px;">
        <button class="btn btn-primary btn-block" id="exportBackupBtn" type="button">Export Backup File (.json)</button>
        <label class="btn btn-secondary btn-block">
          Import Backup File (.json)
          <input id="importBackupInput" type="file" accept="application/json,.json" class="hidden" />
        </label>
      </div>
    </div>

    <div class="card">
      <h2 style="margin:0 0 6px; font-size:1rem;">Library Reset</h2>
      <p style="margin:0 0 12px; font-size:0.83rem; color:var(--text-muted);">
        Switch between the starter sample library or a completely blank slate.
      </p>
      <div class="form-row-2">
        <button class="btn btn-secondary btn-sm" id="resetSampleBtn" type="button">Restore Samples</button>
        <button class="btn btn-danger btn-sm" id="clearAllBtn" type="button">Clear Everything</button>
      </div>
    </div>
  `;

  document.getElementById('setTheme').addEventListener('change', async (e) => {
    state.settings.theme = e.target.value;
    applyTheme(state.settings.theme);
    await setMeta('settings', state.settings);
  });

  document.getElementById('setUnit').addEventListener('change', async (e) => {
    state.settings.defaultUnit = e.target.value;
    await setMeta('settings', state.settings);
    showToast(`Default unit set to ${state.settings.defaultUnit}`);
  });

  document.getElementById('setRest').addEventListener('change', async (e) => {
    state.settings.restSeconds = Number(e.target.value);
    await setMeta('settings', state.settings);
    showToast(`Rest timer set to ${state.settings.restSeconds}s`);
  });

  document.getElementById('pwaInstallBtn')?.addEventListener('click', async () => {
    if (!state.deferredInstallPrompt) return;
    state.deferredInstallPrompt.prompt();
    await state.deferredInstallPrompt.userChoice;
    state.deferredInstallPrompt = null;
    renderSettingsTab();
  });

  document.getElementById('exportBackupBtn').addEventListener('click', async () => {
    const payload = await exportBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `biokinetics-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Backup exported');
  });

  document.getElementById('importBackupInput').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!confirm('Import this backup? This will replace your current local library and history with the backup contents.')) return;
      await importBackupPayload(parsed, 'replace');
      state.exercises = await getAllExercises();
      state.workouts = await getAllWorkouts();
      state.settings = { ...DEFAULT_SETTINGS, ...(await getMeta('settings', {})) };
      applyTheme(state.settings.theme);
      renderSettingsTab();
      showToast('Backup restored!');
    } catch (err) {
      alert(`Could not import backup: ${err.message}`);
    }
  });

  document.getElementById('resetSampleBtn').addEventListener('click', async () => {
    if (!confirm('Restore the starter sample exercises and sample workout? This replaces current data.')) return;
    await resetToStarterLibrary();
    state.activeWorkout = null;
    updateLiveDot();
    state.exercises = await getAllExercises();
    state.workouts = await getAllWorkouts();
    renderSettingsTab();
    showToast('Starter library restored');
  });

  document.getElementById('clearAllBtn').addEventListener('click', async () => {
    if (!confirm('Clear all exercises, media, and workouts so you can start completely fresh?')) return;
    await clearAllData();
    state.activeWorkout = null;
    updateLiveDot();
    state.exercises = await getAllExercises();
    state.workouts = await getAllWorkouts();
    renderSettingsTab();
    showToast('All data cleared');
  });
}

// ---------- App Bootstrap ----------
async function init() {
  await ensureSeeded();
  const [exercises, workouts, savedSettings, draftWorkout] = await Promise.all([
    getAllExercises(),
    getAllWorkouts(),
    getMeta('settings', {}),
    getMeta('active_workout_draft', null)
  ]);

  state.exercises = exercises;
  state.workouts = workouts;
  state.settings = { ...DEFAULT_SETTINGS, ...(savedSettings || {}) };
  state.activeWorkout = draftWorkout || null;

  applyTheme(state.settings.theme);
  updateLiveDot();

  // Navigation
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => setTab(btn.dataset.tab));
  });

  document.getElementById('headerAddBtn').addEventListener('click', () => openExerciseFormModal());

  // Exercises tab filters
  document.querySelectorAll('#tab-exercises .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.filterLocation = btn.dataset.loc;
      renderExercisesTab();
    });
  });

  const searchInput = document.getElementById('exerciseSearch');
  const clearSearchBtn = document.getElementById('clearSearchBtn');
  searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    clearSearchBtn.classList.toggle('hidden', !state.searchQuery);
    renderExercisesTab();
  });
  clearSearchBtn.addEventListener('click', () => {
    state.searchQuery = '';
    searchInput.value = '';
    clearSearchBtn.classList.add('hidden');
    renderExercisesTab();
  });

  // History location filter
  document.querySelectorAll('#tab-history .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.historyLocation = btn.dataset.hloc;
      renderHistoryTab();
    });
  });

  // PWA Install Prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    if (state.tab === 'settings') renderSettingsTab();
  });

  // Service worker registration
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Safe fallback when opened without HTTPS/localhost
    });
  }

  // System theme live listener
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (state.settings.theme === 'auto') applyTheme('auto');
  });

  setTab('exercises');
}

init();

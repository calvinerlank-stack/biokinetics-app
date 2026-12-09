import { DIAGRAM_PRESETS, getDiagramSvg } from './diagrams.js';
import { MUSCLE_GROUPS, renderMuscleHeatmapSvg } from './muscleMap.js';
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

const FOCUS_AREAS = ['Hamstrings', 'Glutes', 'Quadriceps', 'Glutes & Quads', 'Core', 'Upper Body', 'Mobility', 'Other'];
const DEFAULT_SETTINGS = {
  theme: 'auto',
  defaultUnit: 'kg'
};

const state = {
  tab: 'exercises',
  exercises: [],
  workouts: [],
  settings: { ...DEFAULT_SETTINGS },
  filterType: 'all',      // 'all' | 'exercise' | 'warmup' | 'stretch'
  filterEquip: 'all',     // 'all' | 'no' | 'yes'
  filterCategory: 'all',
  searchQuery: '',
  historySearch: '',
  expandedWorkouts: new Set(),
  activeWorkout: null,
  mediaUrls: new Map(),
  deferredInstallPrompt: null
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

function formatTypeLabel(etype) {
  if (etype === 'warmup') return 'Warm-up';
  if (etype === 'stretch') return 'Stretch';
  return 'Exercise';
}

function typePillClass(etype) {
  if (etype === 'warmup') return 'pill-type-warmup';
  if (etype === 'stretch') return 'pill-type-stretch';
  return 'pill-type-exercise';
}

function formatEquipmentShort(ex) {
  if (!ex.needsEquipment) {
    return ex.equipmentText && ex.equipmentText !== 'No' ? `Equip: ${ex.equipmentText}` : 'No Equipment';
  }
  return ex.equipmentText && ex.equipmentText !== 'Yes' ? ex.equipmentText : 'Needs Equipment';
}

function todayDateInputValue() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateHeading(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown date';
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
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

function formatSetSummary(s) {
  const reps = escapeHtml(s.reps || '0');
  if (s.unit === 'BW') return `${reps} × BW`;
  const w = String(s.weight || '0').trim();
  const u = String(s.unit || '').trim();
  if (!u || (u.toLowerCase() === 'band' && /band/i.test(w))) {
    return `${reps} × ${escapeHtml(w)}`;
  }
  return `${reps} × ${escapeHtml(w)} ${escapeHtml(u)}`;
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
    subEl.textContent = 'Prescribed exercises, warm-ups & stretches';
    addBtn.classList.remove('hidden');
    renderExercisesTab();
  } else if (tabName === 'workout') {
    titleEl.textContent = state.activeWorkout ? 'Log Workout' : 'Log Workout';
    subEl.textContent = state.activeWorkout ? 'Record completed sets, reps & notes' : 'Log a completed training session';
    addBtn.classList.add('hidden');
    renderWorkoutTab();
  } else if (tabName === 'history') {
    titleEl.textContent = 'History';
    subEl.textContent = 'Completed sessions & progress';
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
function matchesType(ex, typeFilter) {
  if (typeFilter === 'all') return true;
  return (ex.exerciseType || 'exercise') === typeFilter;
}

function matchesEquipment(ex, equipFilter) {
  if (equipFilter === 'all') return true;
  if (equipFilter === 'no') return !ex.needsEquipment;
  if (equipFilter === 'yes') return Boolean(ex.needsEquipment);
  return true;
}

async function renderExercisesTab() {
  const all = state.exercises;
  document.getElementById('countAll').textContent = all.length;
  document.getElementById('countExercise').textContent = all.filter(e => (e.exerciseType || 'exercise') === 'exercise').length;
  document.getElementById('countWarmup').textContent = all.filter(e => e.exerciseType === 'warmup').length;
  document.getElementById('countStretch').textContent = all.filter(e => e.exerciseType === 'stretch').length;

  document.querySelectorAll('#typeFilterSeg .seg-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.etype === state.filterType);
  });
  document.querySelectorAll('#equipFilterSeg .seg-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.equip === state.filterEquip);
  });

  // Focus Area chips
  const cats = ['all', ...new Set(all.map(e => e.category).filter(Boolean))];
  const chipsEl = document.getElementById('categoryChips');
  chipsEl.innerHTML = cats.map(c => `
    <button class="chip ${state.filterCategory === c ? 'active' : ''}" data-cat="${escapeHtml(c)}" type="button">
      ${c === 'all' ? 'All Focus Areas' : escapeHtml(c)}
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
    if (!matchesType(ex, state.filterType)) return false;
    if (!matchesEquipment(ex, state.filterEquip)) return false;
    if (state.filterCategory !== 'all' && ex.category !== state.filterCategory) return false;
    if (!q) return true;
    return (
      ex.name.toLowerCase().includes(q) ||
      (ex.category || '').toLowerCase().includes(q) ||
      (ex.targetMuscle || '').toLowerCase().includes(q) ||
      (ex.equipmentText || '').toLowerCase().includes(q) ||
      (ex.description || '').toLowerCase().includes(q)
    );
  });

  const listEl = document.getElementById('exerciseList');
  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <h3>No items found</h3>
        <p>${all.length === 0 ? 'Add your first prescribed exercise, warm-up, or stretch.' : 'Try changing your filters or search query.'}</p>
        <button class="btn btn-primary btn-sm" id="emptyAddExBtn" type="button">+ Add New</button>
      </div>
    `;
    listEl.querySelector('#emptyAddExBtn')?.addEventListener('click', () => openExerciseFormModal());
    return;
  }

  listEl.innerHTML = filtered.map(ex => {
    const etype = ex.exerciseType || 'exercise';
    const targetParts = [];
    if (ex.targetMuscle) targetParts.push(ex.targetMuscle);
    else if (ex.targetSets && ex.targetReps) targetParts.push(`${ex.targetSets} × ${ex.targetReps}`);
    const subtitleText = targetParts.join(' • ') || 'Tap for instructions';

    // Thumbnail: show uploaded photo if present, otherwise show the compact Muscle Heatmap SVG
    let thumbHtml = renderMuscleHeatmapSvg(ex.musclesPrimary, ex.musclesSecondary, { compact: true });
    let badgeHtml = '';
    if (ex.mediaType === 'image' && ex.mediaId) {
      thumbHtml = `<img data-media-thumb="${escapeHtml(ex.mediaId)}" alt="${escapeHtml(ex.name)}" />`;
      badgeHtml = `<span class="media-badge">Photo</span>`;
    } else if (ex.mediaType === 'video' && ex.mediaId) {
      badgeHtml = `<span class="media-badge">Video</span>`;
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
            <span class="pill ${typePillClass(etype)}">${formatTypeLabel(etype)}</span>
            ${ex.category ? `<span class="pill pill-neutral">${escapeHtml(ex.category)}</span>` : ''}
            <span class="pill ${ex.needsEquipment ? 'pill-equip-yes' : 'pill-equip-no'}">${escapeHtml(formatEquipmentShort(ex))}</span>
          </div>
          <div class="ex-meta-line">
            <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(subtitleText)}</span>
            <button class="btn btn-xs btn-secondary ex-quick-log" data-quick-log="${escapeHtml(ex.id)}" type="button">+ Log</button>
          </div>
        </div>
      </article>
    `;
  }).join('');

  // Load uploaded photo thumbnails asynchronously
  listEl.querySelectorAll('img[data-media-thumb]').forEach(async (img) => {
    const url = await resolveMediaUrl(img.dataset.mediaThumb);
    if (url) img.src = url;
  });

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
  if (ex.diagramId && ex.diagramId !== 'none') {
    return `<div class="media-stage">${getDiagramSvg(ex.diagramId)}</div>`;
  }
  return '';
}

async function openExerciseDetailModal(exerciseId, { readOnlyPeek = false } = {}) {
  const ex = state.exercises.find(e => e.id === exerciseId);
  if (!ex) return;

  const etype = ex.exerciseType || 'exercise';
  const mediaHtml = await renderMediaStageHtml(ex);
  const heatmapHtml = renderMuscleHeatmapSvg(ex.musclesPrimary, ex.musclesSecondary);
  const last = getLastExerciseHistory(ex.id);
  const lastHtml = last
    ? `
      <div class="section-label">Last Logged (${formatDateHeading(last.workout.dateISO)})</div>
      <div class="card" style="padding:10px 12px; background:var(--surface-2);">
        <div class="history-sets-text">
          ${last.item.sets.map((s, idx) => `<span class="set-chip">S${idx + 1}: ${formatSetSummary(s)}</span>`).join('')}
        </div>
        ${last.item.notes ? `<p style="margin:6px 0 0; font-size:0.82rem; color:var(--text-muted);">${escapeHtml(last.item.notes)}</p>` : ''}
      </div>
    `
    : '';

  const equipSummary = ex.needsEquipment
    ? (ex.equipmentText && ex.equipmentText !== 'Yes' ? ex.equipmentText : 'Yes')
    : (ex.equipmentText && ex.equipmentText !== 'No' ? ex.equipmentText : 'No');

  openModal(`
    <div class="modal-header">
      <div>
        <h2 class="modal-title">${escapeHtml(ex.name)}</h2>
        <div class="ex-badges" style="margin-top:5px;">
          <span class="pill ${typePillClass(etype)}">${formatTypeLabel(etype)}</span>
          ${ex.category ? `<span class="pill pill-neutral">${escapeHtml(ex.category)}</span>` : ''}
          <span class="pill ${ex.needsEquipment ? 'pill-equip-yes' : 'pill-equip-no'}">Equipment: ${escapeHtml(equipSummary)}</span>
        </div>
      </div>
      <button class="icon-btn" id="closeModalBtn" type="button" aria-label="Close">&times;</button>
    </div>

    <div class="section-label" style="margin-top:4px;">Target Muscles${ex.targetMuscle ? `: ${escapeHtml(ex.targetMuscle)}` : ''}</div>
    <div class="muscle-map-stage">
      ${heatmapHtml}
    </div>

    ${mediaHtml ? `
      <div class="section-label">Move Demonstration</div>
      ${mediaHtml}
    ` : ''}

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
        <span class="target-label">Equipment</span>
        <span class="target-val" style="font-size:0.82rem;">${escapeHtml(equipSummary)}</span>
      </div>
    </div>

    <div class="section-label">Instructions &amp; Form Cues</div>
    <div class="description-box">${escapeHtml(ex.description || 'No description added yet.')}</div>

    ${lastHtml}

    <div class="action-bar">
      ${readOnlyPeek ? `
        <button class="btn btn-primary btn-block" id="closePeekBtn" type="button">Back to Log</button>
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
    if (!confirm(`Delete "${ex.name}" from your library? Your past workout logs will remain intact.`)) return;
    revokeCachedMedia(ex.mediaId);
    await deleteExercise(ex.id);
    state.exercises = await getAllExercises();
    closeModal();
    renderExercisesTab();
    showToast('Removed from library');
  });
}

// ---------- Add / Edit Exercise Modal ----------
async function openExerciseFormModal(existing = null) {
  const isEdit = Boolean(existing);
  const draft = existing
    ? {
        ...existing,
        exerciseType: existing.exerciseType || 'exercise',
        needsEquipment: Boolean(existing.needsEquipment),
        equipmentText: existing.equipmentText || (existing.needsEquipment ? 'Yes' : 'No'),
        targetMuscle: existing.targetMuscle || '',
        musclesPrimary: [...(existing.musclesPrimary || [])],
        musclesSecondary: [...(existing.musclesSecondary || [])]
      }
    : {
        name: '',
        exerciseType: state.filterType === 'warmup' || state.filterType === 'stretch' ? state.filterType : 'exercise',
        category: 'Core',
        targetMuscle: '',
        needsEquipment: false,
        equipmentText: 'No',
        musclesPrimary: [],
        musclesSecondary: [],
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
  let pendingFileKind = null;
  let pendingPreviewUrl = null;
  const existingMediaUrl = draft.mediaId ? await resolveMediaUrl(draft.mediaId) : null;

  openModal(`
    <div class="modal-header">
      <h2 class="modal-title">${isEdit ? 'Edit Item' : 'Add Exercise / Warm-up / Stretch'}</h2>
      <button class="icon-btn" id="closeModalBtn" type="button" aria-label="Close">&times;</button>
    </div>

    <form id="exerciseForm" class="form-stack">
      <div class="field">
        <label for="exName">Name *</label>
        <input class="input" id="exName" type="text" required placeholder="e.g. Hip Raise (One leg)" value="${escapeHtml(draft.name)}" />
      </div>

      <div class="field">
        <span class="field-label">Type</span>
        <div class="segmented-control" id="typePicker">
          <button type="button" class="seg-btn ${draft.exerciseType === 'exercise' ? 'active' : ''}" data-val="exercise">Exercise</button>
          <button type="button" class="seg-btn ${draft.exerciseType === 'warmup' ? 'active' : ''}" data-val="warmup">Warm-up</button>
          <button type="button" class="seg-btn ${draft.exerciseType === 'stretch' ? 'active' : ''}" data-val="stretch">Stretch</button>
        </div>
      </div>

      <div class="form-row-2">
        <div class="field">
          <label for="exCategory">Focus Area</label>
          <select class="select" id="exCategory">
            ${FOCUS_AREAS.map(c => `<option value="${escapeHtml(c)}" ${draft.category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="exTargetMuscle">Target Muscle(s)</label>
          <input class="input" id="exTargetMuscle" type="text" placeholder="e.g. Hamstrings" value="${escapeHtml(draft.targetMuscle)}" />
        </div>
      </div>

      <div class="field">
        <span class="field-label">Needs Equipment?</span>
        <div class="segmented-control" style="grid-template-columns: 1fr 1fr; margin-bottom:8px;" id="equipPicker">
          <button type="button" class="seg-btn ${!draft.needsEquipment ? 'active' : ''}" data-eq="no">No Equipment</button>
          <button type="button" class="seg-btn ${draft.needsEquipment ? 'active' : ''}" data-eq="yes">Equipment Needed</button>
        </div>
        <input class="input" id="exEquipDetail" type="text" placeholder="Details e.g. Resistance band, Stability ball, or No" value="${escapeHtml(draft.equipmentText)}" />
      </div>

      <div class="field">
        <span class="field-label">Muscle Heatmap (tap to cycle: Primary &rarr; Secondary &rarr; Off)</span>
        <div class="muscle-map-stage" id="formMusclePreview" style="margin-bottom:8px;">
          ${renderMuscleHeatmapSvg(draft.musclesPrimary, draft.musclesSecondary)}
        </div>
        <div class="muscle-chip-grid" id="muscleChipGrid">
          ${MUSCLE_GROUPS.map(m => {
            const cls = draft.musclesPrimary.includes(m.id)
              ? 'primary'
              : draft.musclesSecondary.includes(m.id)
                ? 'secondary'
                : '';
            return `<button type="button" class="muscle-chip ${cls}" data-mid="${escapeHtml(m.id)}">${escapeHtml(m.label)}</button>`;
          }).join('')}
        </div>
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
          <input class="input" id="exLoad" type="text" placeholder="Bodyweight" value="${escapeHtml(draft.targetLoad)}" />
        </div>
      </div>

      <div class="field">
        <label for="exDesc">Explanation &amp; Form Cues</label>
        <textarea class="textarea" id="exDesc" placeholder="Step-by-step instructions, posture cues, or hold duration...">${escapeHtml(draft.description)}</textarea>
      </div>

      <div class="field">
        <span class="field-label">Move Picture / Diagram / Video</span>
        <div class="segmented-control" style="grid-template-columns: repeat(4, 1fr);" id="mediaTypeTabs">
          <button type="button" class="seg-btn ${draft.mediaType === 'diagram' ? 'active' : ''}" data-mt="diagram">Diagram</button>
          <button type="button" class="seg-btn ${draft.mediaType === 'image' ? 'active' : ''}" data-mt="image">Photo</button>
          <button type="button" class="seg-btn ${draft.mediaType === 'video' ? 'active' : ''}" data-mt="video">Video</button>
          <button type="button" class="seg-btn ${draft.mediaType === 'videoUrl' ? 'active' : ''}" data-mt="videoUrl">Link</button>
        </div>
      </div>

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
          <p style="margin:8px 0 0; font-size:0.76rem; color:var(--text-muted);">Photos are compressed and saved locally on your phone.</p>
        </div>
      </div>

      <div id="panelVideo" class="${draft.mediaType === 'video' ? '' : 'hidden'}">
        <div class="upload-zone">
          <div id="videoPreviewBox"></div>
          <div class="upload-actions">
            <label class="btn btn-primary btn-sm">
              Record / Pick Video
              <input id="videoFileInput" type="file" accept="video/*" class="hidden" />
            </label>
          </div>
        </div>
      </div>

      <div id="panelVideoUrl" class="${draft.mediaType === 'videoUrl' ? '' : 'hidden'}">
        <div class="field">
          <label for="exVideoUrl">YouTube, Vimeo, or MP4 Link</label>
          <input class="input" id="exVideoUrl" type="url" placeholder="https://youtube.com/watch?v=..." value="${escapeHtml(draft.videoUrl || '')}" />
        </div>
      </div>

      <div class="action-bar">
        <button type="button" class="btn btn-secondary" id="cancelFormBtn">Cancel</button>
        <button type="submit" class="btn btn-primary" style="flex:1">${isEdit ? 'Save Changes' : 'Save Item'}</button>
      </div>
    </form>
  `);

  document.getElementById('closeModalBtn').addEventListener('click', closeModal);
  document.getElementById('cancelFormBtn').addEventListener('click', closeModal);

  // Type picker
  document.querySelectorAll('#typePicker .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      draft.exerciseType = btn.dataset.val;
      document.querySelectorAll('#typePicker .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
    });
  });

  // Equipment picker
  const equipDetailInput = document.getElementById('exEquipDetail');
  document.querySelectorAll('#equipPicker .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const needs = btn.dataset.eq === 'yes';
      draft.needsEquipment = needs;
      document.querySelectorAll('#equipPicker .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      if (!needs && (equipDetailInput.value.trim() === '' || /^yes/i.test(equipDetailInput.value.trim()))) {
        equipDetailInput.value = 'No';
      } else if (needs && (equipDetailInput.value.trim() === '' || /^no$/i.test(equipDetailInput.value.trim()))) {
        equipDetailInput.value = 'Yes';
      }
    });
  });

  // Interactive muscle chips
  document.querySelectorAll('#muscleChipGrid .muscle-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const mid = chip.dataset.mid;
      const inP = draft.musclesPrimary.includes(mid);
      const inS = draft.musclesSecondary.includes(mid);

      if (!inP && !inS) {
        draft.musclesPrimary.push(mid);
        chip.className = 'muscle-chip primary';
      } else if (inP) {
        draft.musclesPrimary = draft.musclesPrimary.filter(m => m !== mid);
        draft.musclesSecondary.push(mid);
        chip.className = 'muscle-chip secondary';
      } else {
        draft.musclesSecondary = draft.musclesSecondary.filter(m => m !== mid);
        chip.className = 'muscle-chip';
      }
      document.getElementById('formMusclePreview').innerHTML = renderMuscleHeatmapSvg(draft.musclesPrimary, draft.musclesSecondary);
    });
  });

  // Media tabs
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

    const equipTextVal = document.getElementById('exEquipDetail').value.trim();

    const saved = await saveExercise({
      ...draft,
      name,
      category: document.getElementById('exCategory').value,
      targetMuscle: document.getElementById('exTargetMuscle').value.trim(),
      equipmentText: equipTextVal || (draft.needsEquipment ? 'Yes' : 'No'),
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
    showToast(isEdit ? 'Updated' : `Added "${saved.name}"`);
  });
}

// ---------- TAB 2: RETROSPECTIVE WORKOUT LOGGER (NO TIMERS) ----------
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
      done: true
    }));
  }
  const count = Math.min(6, Math.max(1, parseInt(ex.targetSets, 10) || 3));
  const defaultUnit = !ex.needsEquipment || /bodyweight|\bbw\b/i.test(ex.targetLoad || '')
    ? 'BW'
    : /band/i.test(`${ex.targetLoad || ''} ${ex.equipmentText || ''}`)
      ? 'band'
      : state.settings.defaultUnit;
  const cleanReps = (ex.targetReps || '10').replace(/[^\d-].*$/, '') || '10';
  const cleanWeight = (ex.targetLoad || '').replace(/\s*(kg|lbs)\b.*$/i, '').trim();
  return Array.from({ length: count }, () => ({
    reps: cleanReps,
    weight: defaultUnit === 'BW' ? '0' : cleanWeight,
    unit: defaultUnit,
    done: true
  }));
}

async function startRetrospectiveWorkout(seedItems = null, titleOverride = null) {
  const dateStr = todayDateInputValue();
  state.activeWorkout = {
    id: uid('wo'),
    title: titleOverride || 'Biokinetics Session',
    dateInput: dateStr,
    dateISO: new Date(`${dateStr}T12:00:00`).toISOString(),
    durationMinutes: '',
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
    await startRetrospectiveWorkout([
      {
        exerciseId: ex.id,
        exerciseName: ex.name,
        notes: '',
        sets: makeDefaultSetsForExercise(ex)
      }
    ]);
    showToast(`Added ${ex.name} to workout log`);
    return;
  }

  const already = state.activeWorkout.items.find(it => it.exerciseId === ex.id);
  if (already) {
    setTab('workout');
    showToast(`${ex.name} is already in your workout log`);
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

function openExercisePickerModal() {
  let pickerType = 'all';
  let pickerEquip = 'all';
  let pickerSearch = '';

  const renderPickerList = () => {
    const q = pickerSearch.trim().toLowerCase();
    const addedIds = new Set((state.activeWorkout?.items || []).map(i => i.exerciseId));
    const list = state.exercises.filter(ex => {
      if (!matchesType(ex, pickerType)) return false;
      if (!matchesEquipment(ex, pickerEquip)) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        (ex.category || '').toLowerCase().includes(q) ||
        (ex.targetMuscle || '').toLowerCase().includes(q)
      );
    });

    const container = document.getElementById('pickerList');
    if (list.length === 0) {
      container.innerHTML = `<p style="text-align:center; color:var(--text-muted); padding:20px 0;">No matching exercises.</p>`;
      return;
    }

    container.innerHTML = list.map(ex => {
      const added = addedIds.has(ex.id);
      const etype = ex.exerciseType || 'exercise';
      return `
        <div class="card" style="padding:10px 12px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
          <div style="min-width:0;">
            <div style="font-weight:700; font-size:0.93rem;">${escapeHtml(ex.name)}</div>
            <div style="display:flex; gap:5px; margin-top:3px; flex-wrap:wrap; align-items:center;">
              <span class="pill ${typePillClass(etype)}">${formatTypeLabel(etype)}</span>
              <span class="pill ${ex.needsEquipment ? 'pill-equip-yes' : 'pill-equip-no'}">${escapeHtml(formatEquipmentShort(ex))}</span>
              ${ex.targetMuscle ? `<span style="font-size:0.74rem; color:var(--text-muted);">${escapeHtml(ex.targetMuscle)}</span>` : ''}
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
      <h2 class="modal-title">Choose Exercises Done</h2>
      <button class="icon-btn" id="closeModalBtn" type="button" aria-label="Close">&times;</button>
    </div>

    <div class="controls-stack">
      <div class="segmented-control segmented-4" id="pickerTypeSeg">
        <button type="button" class="seg-btn active" data-ptype="all">All</button>
        <button type="button" class="seg-btn" data-ptype="exercise">Exercises</button>
        <button type="button" class="seg-btn" data-ptype="warmup">Warm-ups</button>
        <button type="button" class="seg-btn" data-ptype="stretch">Stretches</button>
      </div>
      <div class="segmented-control" id="pickerEquipSeg">
        <button type="button" class="seg-btn active" data-pequip="all">All</button>
        <button type="button" class="seg-btn" data-pequip="no">No Equip</button>
        <button type="button" class="seg-btn" data-pequip="yes">Equipment</button>
      </div>
      <div class="search-box">
        <svg class="search-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input id="pickerSearchInput" type="search" placeholder="Search by name or muscle..." />
      </div>
    </div>

    <div id="pickerList" class="card-list"></div>

    <div class="action-bar">
      <button type="button" class="btn btn-secondary" id="pickerNewExBtn">+ Create New</button>
      <button type="button" class="btn btn-primary" style="flex:1" id="pickerDoneBtn">Done</button>
    </div>
  `);

  document.getElementById('closeModalBtn').addEventListener('click', closeModal);
  document.getElementById('pickerDoneBtn').addEventListener('click', closeModal);
  document.getElementById('pickerNewExBtn').addEventListener('click', () => openExerciseFormModal());

  document.querySelectorAll('#pickerTypeSeg .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      pickerType = btn.dataset.ptype;
      document.querySelectorAll('#pickerTypeSeg .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderPickerList();
    });
  });

  document.querySelectorAll('#pickerEquipSeg .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      pickerEquip = btn.dataset.pequip;
      document.querySelectorAll('#pickerEquipSeg .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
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
    const recent = state.workouts.slice(0, 4);
    container.innerHTML = `
      <div class="hero-launcher">
        <h2>Log a Completed Workout</h2>
        <p>Finished your session? Record which exercises you did, sets, reps, weights, and notes.</p>
        <button class="btn btn-primary btn-block" id="startRetroBtn" type="button" style="background:#ffffff; color:#0f172a; font-weight:750;">
          + Log New Workout
        </button>
      </div>

      ${recent.length ? `
        <div class="section-label">Repeat a Past Workout</div>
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

    document.getElementById('startRetroBtn').addEventListener('click', () => startRetrospectiveWorkout());
    container.querySelectorAll('[data-repeat-wo]').forEach(btn => {
      btn.addEventListener('click', () => repeatWorkoutById(btn.dataset.repeatWo));
    });
    return;
  }

  const wo = state.activeWorkout;
  const dateVal = wo.dateInput || (wo.dateISO ? wo.dateISO.slice(0, 10) : todayDateInputValue());

  container.innerHTML = `
    <div class="active-banner">
      <div class="form-row-2">
        <div class="field">
          <label for="woDateInput">Workout Date</label>
          <input class="input" id="woDateInput" type="date" value="${escapeHtml(dateVal)}" style="padding:8px 10px;" />
        </div>
        <div class="field">
          <label for="woDurInput">Duration (min, optional)</label>
          <input class="input" id="woDurInput" type="number" inputmode="numeric" min="1" placeholder="e.g. 35" value="${escapeHtml(wo.durationMinutes ?? '')}" style="padding:8px 10px;" />
        </div>
      </div>
    </div>

    <div id="activeItemsList">
      ${wo.items.length === 0 ? `
        <div class="empty-state" style="margin-bottom:12px;">
          <h3>No exercises selected yet</h3>
          <p>Tap below to pick the exercises, warm-ups, or stretches you did.</p>
        </div>
      ` : wo.items.map((item, exIdx) => {
        const refEx = state.exercises.find(e => e.id === item.exerciseId);
        const last = getLastExerciseHistory(item.exerciseId);
        const hintParts = [];
        if (refEx?.targetMuscle) hintParts.push(refEx.targetMuscle);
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
                ${refEx ? `<button class="icon-btn" data-peek-ex="${escapeHtml(refEx.id)}" type="button" title="View muscle map &amp; instructions">?</button>` : ''}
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
              <input class="input" style="padding:8px 10px; font-size:0.85rem;" data-item-notes="${exIdx}" type="text" placeholder="Exercise notes (form, band colour, how it felt...)" value="${escapeHtml(item.notes || '')}" />
            </div>
          </article>
        `;
      }).join('')}
    </div>

    <button class="btn btn-primary btn-block" id="addExToWoBtn" type="button" style="margin-bottom:14px;">+ Add Exercise</button>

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
        <textarea class="textarea" id="woNotesInput" style="min-height:70px;" placeholder="Overall notes or feedback for your biokineticist...">${escapeHtml(wo.notes || '')}</textarea>
      </div>
      <div class="action-bar" style="margin-top:4px;">
        <button class="btn btn-danger" id="discardWorkoutBtn" type="button">Discard</button>
        <button class="btn btn-success" style="flex:1" id="finishWorkoutBtnBottom" type="button">Save Workout</button>
      </div>
    </div>
  `;

  document.getElementById('addExToWoBtn').addEventListener('click', openExercisePickerModal);

  document.getElementById('woDateInput').addEventListener('change', (e) => {
    const val = e.target.value || todayDateInputValue();
    state.activeWorkout.dateInput = val;
    state.activeWorkout.dateISO = new Date(`${val}T12:00:00`).toISOString();
    persistActiveWorkout();
  });

  document.getElementById('woDurInput').addEventListener('input', (e) => {
    state.activeWorkout.durationMinutes = e.target.value ? Number(e.target.value) : '';
    persistActiveWorkout();
  });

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
      sets.push({ reps: lastSet.reps, weight: lastSet.weight, unit: lastSet.unit, done: true });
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

  document.getElementById('finishWorkoutBtnBottom').addEventListener('click', async () => {
    const current = state.activeWorkout;
    if (!current || current.items.length === 0) {
      showToast('Add at least one exercise before saving');
      return;
    }
    const dStr = current.dateInput || todayDateInputValue();
    await saveWorkout({
      ...current,
      dateISO: new Date(`${dStr}T12:00:00`).toISOString(),
      title: (current.title || '').trim() || 'Biokinetics Session',
      durationMinutes: current.durationMinutes ? Number(current.durationMinutes) : null
    });
    state.activeWorkout = null;
    await persistActiveWorkout();
    state.workouts = await getAllWorkouts();
    setTab('history');
    showToast('Workout saved to history!');
  });

  document.getElementById('discardWorkoutBtn').addEventListener('click', async () => {
    if (!confirm('Discard this workout draft?')) return;
    state.activeWorkout = null;
    await persistActiveWorkout();
    renderWorkoutTab();
    showToast('Draft discarded');
  });
}

async function repeatWorkoutById(workoutId) {
  const wo = state.workouts.find(w => w.id === workoutId);
  if (!wo) return;
  if (state.activeWorkout && !confirm('Replace your current workout draft with this template?')) return;
  const seedItems = (wo.items || []).map(it => ({
    exerciseId: it.exerciseId,
    exerciseName: it.exerciseName,
    notes: '',
    sets: (it.sets || []).map(s => ({
      reps: s.reps || '10',
      weight: s.weight || '',
      unit: s.unit || state.settings.defaultUnit,
      done: true
    }))
  }));
  await startRetrospectiveWorkout(seedItems, wo.title);
  showToast('Workout loaded — adjust date or sets and save');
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

  const q = state.historySearch.trim().toLowerCase();
  const filtered = all.filter(w => {
    if (!q) return true;
    return (
      (w.title || '').toLowerCase().includes(q) ||
      (w.notes || '').toLowerCase().includes(q) ||
      (w.items || []).some(it => (it.exerciseName || '').toLowerCase().includes(q))
    );
  });

  const listEl = document.getElementById('historyList');
  if (filtered.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <h3>${all.length === 0 ? 'No workouts logged yet' : 'No matching workouts'}</h3>
        <p>${all.length === 0 ? 'After completing a session, go to Log Workout to record your exercises, sets, and notes.' : 'Try a different search term.'}</p>
        ${all.length === 0 ? '<button class="btn btn-primary btn-sm" id="historyStartBtn" type="button">Log a Workout</button>' : ''}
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
              ${formatDateHeading(wo.dateISO)}${wo.durationMinutes ? ` • ${wo.durationMinutes} min` : ''}
            </div>
            <div class="ex-badges" style="margin-top:7px;">
              <span class="pill pill-neutral">${(wo.items || []).length} exercise${(wo.items || []).length === 1 ? '' : 's'} • ${totalWoSets} sets</span>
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
                    <span class="set-chip">S${idx + 1}: ${formatSetSummary(s)}</span>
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
          <div class="setting-desc">Used for weighted exercises</div>
        </div>
        <select id="setUnit" class="set-select" style="width:110px;">
          <option value="kg" ${s.defaultUnit === 'kg' ? 'selected' : ''}>kg</option>
          <option value="lbs" ${s.defaultUnit === 'lbs' ? 'selected' : ''}>lbs</option>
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
        <li><strong>Android (Chrome):</strong> Tap the <strong>&#8942; Menu</strong> &rarr; <strong>Install app / Add to Home screen</strong>.</li>
        <li><strong>iPhone (Safari):</strong> Tap the <strong>Share</strong> icon &rarr; <strong>Add to Home Screen</strong>.</li>
      </ol>
    </div>

    <div class="card">
      <h2 style="margin:0 0 6px; font-size:1rem;">Backup &amp; Restore</h2>
      <p style="margin:0 0 12px; font-size:0.83rem; color:var(--text-muted);">
        Saved locally: <strong>${summary.exerciseCount}</strong> items, <strong>${summary.workoutCount}</strong> workouts, <strong>${summary.mediaCount}</strong> media files (${formatBytes(summary.mediaBytes)}).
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
        Reset to the 21 prescribed exercises or clear everything to start blank.
      </p>
      <div class="form-row-2">
        <button class="btn btn-secondary btn-sm" id="resetSampleBtn" type="button">Restore 21 Exercises</button>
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
    if (!confirm('Restore the 21 prescribed exercises? This replaces current data.')) return;
    await resetToStarterLibrary();
    state.activeWorkout = null;
    updateLiveDot();
    state.exercises = await getAllExercises();
    state.workouts = await getAllWorkouts();
    renderSettingsTab();
    showToast('21 exercises restored');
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
  document.querySelectorAll('#typeFilterSeg .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.filterType = btn.dataset.etype;
      renderExercisesTab();
    });
  });

  document.querySelectorAll('#equipFilterSeg .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.filterEquip = btn.dataset.equip;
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

  document.getElementById('historySearch').addEventListener('input', (e) => {
    state.historySearch = e.target.value;
    renderHistoryTab();
  });

  // PWA Install Prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    if (state.tab === 'settings') renderSettingsTab();
  });

  // Service worker registration & auto-refresh when a new version activates
  if ('serviceWorker' in navigator) {
    let refreshing = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      reg.update().catch(() => {});
    }).catch(() => {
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

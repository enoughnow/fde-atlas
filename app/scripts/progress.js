'use strict';

// State is keyed by the original node ID. Independent keys avoid losing changes in another tab.
const basePrefix = 'atlas.progress.v1.';
let storagePrefix = basePrefix;
const statusById = new Map();
let topicIDs = Object.keys(contentEN);
const preferenceKey = basePrefix + 'language';
// Pending writes override stale disk values until the browser can save again.
const memorySettings = new Map();
let storageFault = false;

function reportStorageError() {
  storageFault = true;
  for (const warning of document.querySelectorAll('.storage-notice')) warning.hidden = false;
}

function readSetting(key) {
  if (memorySettings.has(key)) return memorySettings.get(key);
  try {
    return localStorage.getItem(key);
  } catch {
    reportStorageError();
    return null;
  }
}

function writeSetting(key, value) {
  const next = value == null ? null : String(value);
  try {
    if (next === null) localStorage.removeItem(key);
    else localStorage.setItem(key, next);
    memorySettings.delete(key);
  } catch {
    memorySettings.set(key, next);
    reportStorageError();
  }
}

function retryPendingSettings() {
  if (!storageFault) return;
  const changes = [...memorySettings];
  changes.sort((a, b) => Number(a[1] !== null) - Number(b[1] !== null));
  for (const [key, value] of changes) writeSetting(key, value);
  if (memorySettings.size) return;
  try {
    localStorage.getItem(preferenceKey);
  } catch {
    return;
  }
  storageFault = false;
  for (const warning of document.querySelectorAll('.storage-notice')) warning.hidden = true;
}

function preferredLanguage() {
  const lang = readSetting(preferenceKey);
  return Object.hasOwn(locales, lang) ? lang : defaultLanguage;
}

function setStatus(id, value) {
  if (!Object.hasOwn(contentEN, id)) return;
  if (Object.hasOwn(stateLabels, value)) statusById.set(id, value);
  else statusById.delete(id);
}

function restoreProgress(restoreLanguage = true) {
  statusById.clear();
  storagePrefix = basePrefix + (currentMap === rootMap ? '' : currentMap + '.');
  topicIDs = Object.keys(contentEN);
  if (restoreLanguage) language = preferredLanguage();
  for (const id of topicIDs) setStatus(id, readSetting(storagePrefix + id));
}

function updateProgress() {
  let done = 0;
  for (const state of statusById.values()) {
    if (state === 'done') done++;
  }
  if (!viewport.querySelector('#progress')) return;
  updateBranchProgress(done);
  $('#progress').max = topicIDs.length;
  $('#progress').value = done;
  $('#progress-count').textContent = done + ' / ' + topicIDs.length;
}

function refreshNodeStatus(id) {
  const tile = tiles.get(id);
  if (!tile) return;
  const value = statusById.get(id);
  const stamp = tile.querySelector('.state-stamp');
  if (stamp) stamp.remove();
  if (value) {
    tile.dataset.state = value;
    const mark = element('span', 'state-stamp ov-status ' + value);
    mark.append(icon(stateLabels[value].icon));
    tile.append(mark);
  } else {
    delete tile.dataset.state;
  }
  const label = value === 'skip' ? labels.skipped : stateLabels[value] || labels.unset;
  const title = Array.from(tile.querySelectorAll('.ov-label'), (el) => el.textContent).join(' / ');
  tile.setAttribute('aria-label', title + ' · ' + local(label));
}

function changeStatus(id, value) {
  if (!Object.hasOwn(contentEN, id)) return;
  setStatus(id, value);
  writeSetting(storagePrefix + id, value);
  refreshNodeStatus(id);
  updateProgress();
  updateStateButtons();
}

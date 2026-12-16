'use strict';
const landing = $('#overview');
let busy = false,
  currentRoute = {},
  routeEpoch = 0;
function switchLanguage(value, save = true) {
  if (!Object.hasOwn(locales, value)) return;
  const temporary = Object.hasOwn(currentRoute, 'lang');
  if (save) writeSetting(preferenceKey, value);
  if (temporary) delete currentRoute.lang;
  if (value === language) {
    if (temporary) rememberView();
    return;
  }
  const p = readingPosition();
  language = value;
  updateInterface();
  if (!landing.hidden) {
    document.title = local(labels.title);
    renderOverview();
    return;
  }
  drawMapText();
  if (reader.open) {
    renderReader(p);
    saveVisit();
  }
  if (temporary) rememberView();
}
function snapshot() {
  if (!landing.hidden) return { home: true, scroll: landing.scrollTop, ...overviewUI.homeState() };
  const view = {
    map: currentMap,
    branch: activeBranch,
    width: viewportWidth(),
    y: viewport.scrollTop,
    origin: currentRoute.origin,
  };
  if (reader.open) {
    view.article = activeId;
    view.position = readingPosition();
  }
  if (currentRoute.term) view.term = currentRoute.term;
  if (currentRoute.focus) view.focus = currentRoute.focus;
  if (currentRoute.kind) view.kind = currentRoute.kind;

  if (currentRoute.backReader) view.backReader = true;
  return view;
}
function address(s) {
  if (s.home) return '#home';
  return '#' + s.map + (s.article ? '/' + s.article : '');
}
function rememberView() {
  if (busy) return;
  const s = snapshot();
  s.depth = history.state?.depth || 0;
  if (catalog.open) s.find = searchState();
  history.replaceState(s, '', address(s));
}
function mapFromURL() {
  const [map, id] = location.hash.slice(1).split('/');
  if (!Object.hasOwn(atlas, map)) return { home: true };
  const state = { map };
  if (id && validNode(map, id)) {
    state.article = id;
    state.locate = true;
  }
  return state;
}
function revealNode(id) {
  const tile = tiles.get(id);
  if (!tile) return;
  if (tile.closest('[hidden]')) return;
  const box = tile.getBoundingClientRect(),
    top = viewport.querySelector('.ov-mast').getBoundingClientRect().bottom;
  if (box.top < top + 10 || box.bottom > viewport.clientHeight - 16)
    tile.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
  tile.classList.add('focus-node');
}
function showMap(slug, state = {}) {
  if (!Object.hasOwn(atlas, slug)) slug = rootMap;
  landing.hidden = true;
  viewport.hidden = false;
  currentMap = slug;
  ({ map: roadmapData, en: contentEN, zh: contentZH, resources: learningResources } = atlas[slug]);
  activeId = null;
  restoreProgress();
  if (state.lang && Object.hasOwn(locales, state.lang)) {
    language = state.lang;
  }
  updateInterface();
  initMap(state);
  if (state.focus) tiles.get(state.focus)?.focus({ preventScroll: true });
  if (state.article && tiles.has(state.article)) {
    if (state.locate || state.branch !== activeBranch || state.width !== viewportWidth())
      revealNode(state.article);
    openReader(state.article, state.position);
    if (state.term) {
      highlightReader(state.term);
      if (!state.position) reading.querySelector('mark')?.scrollIntoView({ block: 'center' });
    }
  }
}
async function applyRoute(s) {
  const epoch = ++routeEpoch;
  busy = true;
  activeSince = 0;
  visitDirty = false;
  currentRoute = s;
  if (catalog.open) catalog.close();
  if (reader.open) reader.close();
  if (!landing.hidden) closeOverview();
  else overviewUI.closePanel();
  if (s.home) {
    viewport.hidden = true;
    landing.hidden = false;
    restoreProgress();
    updateInterface();
    document.title = local(labels.title);
    overviewUI.restoreHome(s);
    renderOverview();
    landing.scrollTop = s.scroll || 0;
  } else {
    showMap(s.map, s);
  }
  if (epoch !== routeEpoch) return;
  busy = false;
  if (reader.open) {
    activeSince = Date.now();
    setTimeout(() => {
      if (epoch === routeEpoch && !catalog.open) flushVisit(true);
    }, 2000);
  }
  if (s.find) openSearch(s.find);
}
function navigate(s, replace = false) {
  if (!busy) {
    storeMapView();
    flushVisit();
    if (!replace) rememberView();
  }
  const state = { ...s, depth: (history.state?.depth || 0) + (replace ? 0 : 1) };
  history[replace ? 'replaceState' : 'pushState'](state, '', address(state));
  return applyRoute(state);
}
function goHome() {
  return navigate({ home: true });
}
function jumpTo(slug, id = null) {
  const v = !id ? saved(studyPrefix + 'tree.' + slug) : null;
  const s = { map: slug, article: id, locate: !!id };
  if (v && Number.isInteger(v.branch)) {
    s.branch = v.branch;
    if (v.width === viewportWidth() && Number.isFinite(v.y)) s.y = v.y;
  }
  if (!id && slug === rootMap && !landing.hidden) {
    s.branch = overviewUI.selection();
    s.y = 0;
  }
  return navigate(s);
}
function goMap(slug, id = null) {
  return jumpTo(slug, id);
}
function chooseTopic(id) {
  if (!tiles.has(id) || busy) return;
  const s = snapshot();
  return navigate({ ...s, focus: null, article: id, backReader: true });
}
function leaveReader() {
  if (!reader.open) return;
  flushVisit();
  if (currentRoute.backReader && history.state?.depth) return history.back();
  const s = snapshot();
  return navigate({ map: currentMap, branch: s.branch, y: s.y, focus: activeId }, true);
}
function storeMapView() {
  if (busy || !landing.hidden || !viewport.childElementCount) return;
  writeSetting(
    studyPrefix + 'tree.' + currentMap,
    JSON.stringify({ branch: activeBranch, y: viewport.scrollTop, width: viewportWidth() }),
  );
}
window.addEventListener('popstate', (e) => {
  storeMapView();
  flushVisit();
  applyRoute(e.state?.home || e.state?.map ? e.state : mapFromURL());
});
let mapTimer;
viewport.addEventListener(
  'scroll',
  () => {
    clearTimeout(mapTimer);
    mapTimer = setTimeout(storeMapView, 220);
  },
  { passive: true },
);
reading.addEventListener('scroll', saveVisit, { passive: true });
actions.addEventListener('click', () => flushVisit(true));
function persistView() {
  storeMapView();
  flushVisit(true);
  rememberView();
  retryPendingSettings();
}
window.addEventListener('focus', retryPendingSettings);
window.addEventListener('pagehide', persistView);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') persistView();
});
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openSearch();
  }
});
window.addEventListener('storage', (event) => {
  if (storageFault) retryPendingSettings();
  if (event.key === preferenceKey || event.key === null)
    switchLanguage(readSetting(preferenceKey) || 'zh', false);
  if (!landing.hidden) {
    if (
      !event.key ||
      event.key.startsWith(basePrefix) ||
      event.key.startsWith(studyPrefix + 'visit.')
    )
      renderOverview();
    return;
  }
  if (!event.key || event.key.startsWith(storagePrefix)) {
    restoreProgress(false);
    for (const id of topicIDs) refreshNodeStatus(id);
    updateProgress();
    refreshChecklist();
    if (reader.open) updateStateButtons();
  }
});
history.scrollRestoration = 'manual';
buildLanguageSelectors(switchLanguage);
initReader();
const initialView = history.state?.home || history.state?.map ? history.state : mapFromURL();
history.replaceState({ ...initialView, depth: initialView.depth || 0 }, '');
const entryURL = new URL(location.href);
const localeParam = entryURL.searchParams.get('lang');
if (Object.hasOwn(locales, localeParam)) {
  writeSetting(preferenceKey, localeParam);
  entryURL.searchParams.delete('lang');
}
if (entryURL.searchParams.get('view') === 'roadmaps') {
  initialView.find = { kind: 'directory' };
  entryURL.searchParams.delete('view');
}
if (location.href !== entryURL.href) history.replaceState(history.state, '', entryURL);
applyRoute(initialView);

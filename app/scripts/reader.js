'use strict';
const reader = $('#reader');
const reading = $('#reading');
const actions = $('#state-actions');
let activeId = null;
let nodeSearchText = '';
function readingControl(action, glyph, zh, en) {
  const control = element('button', 'read-action');
  control.type = 'button';
  control.dataset.zh = zh;
  control.dataset.en = en;
  if (glyph) control.append(glyph);
  control.append(element('span', 'read-caption'));
  control.addEventListener('click', action);
  return control;
}

function labelReadingControls(host) {
  for (const tool of host.querySelectorAll('[data-zh][data-en]')) {
    const name = local(tool.dataset);
    tool.querySelector('.read-caption').textContent = name;
    nameControl(tool, name);
  }
}

function makeReadTools() {
  const tools = element('div', 'read-tools');
  const overview = readingControl(() => goHome(), readerGlyph('home'), '总览', 'Overview');
  const search = readingControl(
    () => openSearch(),
    readerGlyph('search'),
    '全局搜索',
    'Search all',
  );
  search.setAttribute('aria-keyshortcuts', 'Control+k Meta+k');
  tools.append(overview, search);
  return tools;
}

function readerGlyph(type) {
  const glyph = document.createElementNS(svgNS, 'svg');
  glyph.setAttribute('class', 'icon');
  glyph.setAttribute('aria-hidden', 'true');
  glyph.setAttribute('viewBox', '0 0 24 24');
  const path = document.createElementNS(svgNS, 'path');
  const paths = {
    home: 'M3 10 12 3l9 7v10H15v-6H9v6H3z',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    toc: 'M4 5h.1M4 12h.1M4 19h.1M9 5h11M9 12h11M9 19h11',
    back: 'M20 12H4m6-6-6 6 6 6',
    up: 'm6 15 6-6 6 6',
    down: 'm6 9 6 6 6-6',
  };
  path.setAttribute('d', paths[type]);
  glyph.append(path);
  return glyph;
}

function readingMarks(container, text) {
  for (const old of container.querySelectorAll('mark[data-read-hit]')) {
    const parent = old.parentNode;
    old.replaceWith(document.createTextNode(old.textContent));
    parent.normalize();
  }
  const term = String(text || '').trim();
  if (!term) return [];
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) {
    if (
      !walker.currentNode.parentElement.closest(
        'select,.read-caption,.type-label,.site-name,.source-action,.lang-tag',
      )
    )
      nodes.push(walker.currentNode);
  }
  const regexp = new RegExp(
    Array.from(term, (c) => ('\\^$.*+?()[]{}|'.includes(c) ? '\\' + c : c)).join(''),
    'giu',
  );
  const hits = [];
  for (const node of nodes) {
    const fragment = document.createDocumentFragment();
    let from = 0;
    for (const hit of node.data.matchAll(regexp)) {
      fragment.append(node.data.slice(from, hit.index));
      const mark = element('mark', '', hit[0]);
      mark.dataset.readHit = '';
      fragment.append(mark);
      hits.push(mark);
      from = hit.index + hit[0].length;
    }
    if (from) {
      fragment.append(node.data.slice(from));
      node.replaceWith(fragment);
    }
  }
  return hits;
}

function highlightReader(term) {
  nodeSearchText = term || '';
  return readingMarks(reading, nodeSearchText);
}

function addBody(parent, pair) {
  const languages = language === 'both' ? ['en', 'zh'] : [language];
  const body = element('div', 'article-body');
  for (const code of languages) {
    const section = element('section', 'passage');
    section.lang = code === 'en' ? 'en' : 'zh-CN';
    if (language === 'both') {
      section.append(element('span', 'lang-tag', code === 'en' ? 'English' : '中文'));
    }
    const p = element('p');
    formatInline(pair[code], p);
    section.append(p);
    body.append(section);
  }
  parent.append(body);
}

function formatInline(text, p) {
  let cursor = 0;
  const pattern =
    /```[^\n]*\n([\s\S]*?)```|`([^`\n]+)`|\*\*([^*\n]+)\*\*|!?\[([^\]]+)\]\((https?:\/\/[^\s]+?|\/[^)\s]+)\)|^(#{1,5}) (.+)$/gm;
  for (const m of text.matchAll(pattern)) {
    p.append(text.slice(cursor, m.index));
    if (m[1] !== undefined) p.append(element('code', 'block', m[1]));
    else if (m[2]) p.append(element('code', '', m[2]));
    else if (m[3]) p.append(element('strong', '', m[3]));
    else if (m[4]) {
      const link = resourceLink(m[5]);
      link.textContent = m[4];
      p.append(link);
    } else p.append(element('strong', 'line-title', m[7]));
    cursor = m.index + m[0].length;
  }
  p.append(text.slice(cursor));
}

function updateStateButtons() {
  const current = statusById.get(activeId);
  actions.setAttribute('aria-label', local(labels.state));
  for (const button of actions.children) {
    const value = button.dataset.value;
    button.querySelector('span').textContent = local(stateLabels[value]);
    button.setAttribute('aria-pressed', String(current === value));
  }
  $('#reset').disabled = !current;
}

// Preserve the visible paragraph or resource when the reader changes width or language.
function readingPosition() {
  if (!reader.open || !reading.scrollTop) return null;
  const top = reading.getBoundingClientRect().top;
  for (const block of reading.querySelectorAll('[data-anchor]')) {
    const box = block.getBoundingClientRect();
    if (box.bottom > top)
      return { key: block.dataset.anchor, offset: (top - box.top) / box.height };
  }
  return null;
}

function renderReader(position) {
  labelReadingControls(reader);
  const en = contentEN[activeId];
  const zh = contentZH[activeId];
  const note = !en;
  const mapNode = mapById.get(activeId);
  reader.classList.toggle('compare', language === 'both');
  reading.replaceChildren();
  const heading = element('h2');
  heading.id = 'article-heading';
  heading.dataset.anchor = 'heading';
  pairText(heading, note ? labels.note : { en: en.title, zh: zh.title }, 'article-title');
  reading.append(heading);
  addBody(reading, { en: en.body, zh: zh.body });
  reading.querySelector('.article-body').dataset.anchor = 'body';
  $('.state-bar').hidden = note;
  if (!note) {
    appendStudyTools(activeId);
    updateStateButtons();
  }
  reading.scrollTop = 0;
  if (position) {
    const block = Array.from(reading.querySelectorAll('[data-anchor]')).find(
      (item) => item.dataset.anchor === position.key,
    );
    if (block) {
      const box = block.getBoundingClientRect();
      reading.scrollTop =
        box.top - reading.getBoundingClientRect().top + (Number(position.offset) || 0) * box.height;
    }
  }
  if (nodeSearchText) highlightReader(nodeSearchText);
}

function openReader(id, position) {
  nodeSearchText = '';
  tiles.get(activeId)?.classList.remove('current');
  activeId = id;
  tiles.get(id).classList.add('current');
  reader.showModal();
  renderReader(position);
}

function initReader() {
  $('#close').before(makeReadTools());
  for (const [value, data] of Object.entries(stateLabels)) {
    const button = element('button');
    button.dataset.value = value;
    button.append(icon(data.icon), element('span'));
    button.addEventListener('click', () => changeStatus(activeId, value));
    actions.append(button);
  }
  $('#reset').addEventListener('click', () => changeStatus(activeId, null));
  $('#close').addEventListener('click', () => leaveReader());
  reader.addEventListener('cancel', (event) => {
    event.preventDefault();
    leaveReader();
  });
  reader.addEventListener('click', (event) => {
    if (event.target === reader && event.clientX < reader.getBoundingClientRect().left)
      leaveReader();
  });
  reader.addEventListener('close', () => {
    if (reader.open) return;
    tiles.get(activeId)?.classList.remove('current');
    activeId = null;
  });
}

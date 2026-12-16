'use strict';

// Resolve the field guide once, with the same topic IDs used by the reader.
const overviewTree = (() => {
  const topics = new Map(atlas[rootMap].map.nodes.map((n) => [n.id, n]));
  const groups = fieldSections.map((section) => ({
    ...section,
    rows: section.rows.map((row) => ({ topic: topics.get(row.key), children: [], maps: row.maps })),
  }));
  return { intro: { ...groups[0], ...groups[0].short }, groups: groups.slice(1) };
})();
const directions = overviewTree.groups;

const overviewUI = (() => {
  const make = element;
  const tx = (zh, en) => (language === 'en' ? en : zh);
  const paths = {
    types: 'M4 5h16M4 5v3m16-3v3M12 5v14m-4 0h8',
    tasks:
      'M9 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-4M9 2h6v4H9zM8 13l3 3 6-6',
    fork: 'M5 7a2 2 0 1 0 0-4 2 2 0 1 0 0 4ZM19 7a2 2 0 1 0 0-4 2 2 0 1 0 0 4ZM12 21a2 2 0 1 0 0-4 2 2 0 1 0 0 4ZM5 7v2q0 3 4 3h6q4 0 4-3V7m-7 5v5',
    folder:
      'M2 7V5a1 1 0 0 1 1-1h6l3 3h9a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7ZM2 10h20',
    shield: 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM9 12l2 2 4-5',
    search: 'M17 17l4 4 M18 10.5a7.5 7.5 0 1 0 -15 0 7.5 7.5 0 1 0 15 0Z',
    map: 'M3 5 9 3l6 2 6-2v16l-6 2-6-2-6 2z M9 3v16m6-14v16',
    tree: 'M9 3h6v5H9z M12 8v5M5 16v-3h14v3M2 16h6v5H2zM16 16h6v5h-6z',
    next: 'M9 5l7 7-7 7',
    list: 'M4 6h.1M4 12h.1M4 18h.1M8 6h12M8 12h12M8 18h12',
    history: 'M3 12a9 9 0 1 1 2 6 M3 5v7h6 M12 7v5l3 2',
    save: 'M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3M12 3v12m-5-5 5 5 5-5',
    pin: 'M9 3h6l-1 7 4 4v2H6v-2l4-4zM12 16v6',
    focus:
      'M12 2v3m0 14v3M2 12h3m14 0h3 M20 12a8 8 0 1 0 -16 0a8 8 0 1 0 16 0ZM14 12a2 2 0 1 0-4 0 2 2 0 0 0 4 0Z',
    code: 'M8 6 2 12l6 6M16 6l6 6-6 6M14 3l-4 18',
    stack: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5 M2 17l10 5 10-5',
    data: 'M4 6a8 3.5 0 1 0 16 0a8 3.5 0 1 0 -16 0ZM4 6v12a8 3.5 0 0 0 16 0V6M4 12a8 3.5 0 0 0 16 0',
    ai: 'M10 3c1 7 2 8 8 9-6 1-7 2-8 9-1-7-2-8-8-9 6-1 7-2 8-9ZM19 2v6M16 5h6M19 17v4M17 19h4',
    cloud: 'M7 19a5 5 0 0 1-1.4-9.8A7 7 0 0 1 19 10a4.6 4.6 0 0 1-1 9Z',
    pulse: 'M2 12h4l3-8 5 16 3-8h5',
    people:
      'M14 7a4 4 0 1 0-8 0 4 4 0 1 0 8 0ZM2 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1M17 4a4 4 0 0 1 0 7M19 14a6 6 0 0 1 3 6',
  };
  function glyph(name) {
    if (!paths[name]) return icon(name);
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', paths[name]);
    svg.append(path);
    return svg;
  }
  function button(style, text, action, symbol) {
    const b = make('button', 'ov-' + style);
    b.type = 'button';
    if (symbol) b.append(glyph(symbol));
    if (text) b.append(make('span', '', text));
    b.addEventListener('click', action);
    return b;
  }
  function dual(data, cls = 'ov-pair') {
    const s = make('span', cls);
    pairText(s, data, 'ov-label');
    return s;
  }
  function titleFor(slug) {
    return slug === rootMap ? { zh: 'FDE', en: 'FDE' } : atlas[slug].map.name;
  }
  const setting = 'atlas.direction.v1';
  const current = Number(readSetting(setting));
  let chosen =
    Number.isInteger(current) && current >= -1 && current < directions.length ? current : 0;
  let tab = 'recent',
    limit = 3,
    slide = null,
    returnTop = 0;
  const host = () => document.getElementById('overview');
  const progress = new Map();
  function tally(slug) {
    if (!progress.has(slug)) progress.set(slug, getMapProgress(slug));
    return progress.get(slug);
  }
  function count(s) {
    const p = tally(s);
    return p.done + ' / ' + p.total;
  }
  function bar(slug) {
    const p = tally(slug),
      meter = make('progress', 'ov-meter');
    meter.max = p.total;
    meter.value = p.done;
    meter.setAttribute('aria-label', local(titleFor(slug)) + ' · ' + local(labels.progress));
    return meter;
  }
  function status(slug, id) {
    const value = readSetting(basePrefix + (slug === rootMap ? '' : slug + '.') + id);
    return Object.hasOwn(stateLabels, value) ? value : '';
  }
  function decorate(b, state) {
    if (!state) return;
    const mark = make('span', 'ov-status ' + state);
    mark.append(glyph(stateLabels[state].icon));
    mark.title = local(stateLabels[state]);
    mark.setAttribute('aria-label', mark.title);
    b.append(mark);
  }
  function header(onMap = false) {
    const mast = make('header', 'ov-mast'),
      inner = make('div', 'ov-rail ov-head');
    const logo = make('div', 'ov-brand');
    if (onMap) {
      const home = button('home-link', '', goHome);
      nameControl(home, tx('返回学习总览', 'Back to overview'));
      logo.append(home);
    }
    const emblem = make('span', 'mark');
    const source = $('#brand-icon').content.firstElementChild;
    if (source) emblem.append(source.cloneNode(true));
    else emblem.append(glyph('tree'));
    const name = make('div');
    name.append(
      make('h1', '', 'FDE Atlas'),
      make('p', '', tx('前线部署工程师', 'Forward Deployed Engineer')),
    );
    logo.append(emblem, name);
    const search = button(
      'search',
      tx('搜索路线、课程和正文', 'Search paths and lessons'),
      () => openSearch(),
      'search',
    );
    search.setAttribute('aria-haspopup', 'dialog');
    search.append(make('kbd', '', navigator.platform.includes('Mac') ? '⌘ K' : 'Ctrl K'));
    const opts = make('div', 'ov-langs');
    opts.setAttribute('role', 'group');
    opts.setAttribute('aria-label', local(labels.locale));
    for (const [k, v] of Object.entries(locales)) {
      const b = button('language', v, () => switchLanguage(k));
      b.lang = k === 'en' ? 'en' : 'zh-CN';
      b.dataset.lang = k;
      b.setAttribute('aria-pressed', String(language === k));
      opts.append(b);
    }
    const backup = button(
      'backup',
      tx('备份与恢复', 'Backup & restore'),
      () => transferProgress(),
      'save',
    );
    nameControl(backup, tx('备份与恢复学习进度', 'Back up or restore progress'));
    inner.append(logo, search, opts, backup);
    mast.append(inner);
    return mast;
  }
  function relativeTime(value) {
    if (!value) return '';
    const minutes = Math.max(0, Math.floor((Date.now() - value) / 60000));
    if (minutes < 1) return tx('刚刚', 'Just now');
    if (minutes < 60) return tx(minutes + ' 分钟前', minutes + ' min ago');
    if (minutes < 1440)
      return tx(Math.floor(minutes / 60) + ' 小时前', Math.floor(minutes / 60) + ' hr ago');
    return new Date(value).toLocaleDateString(language === 'en' ? 'en-US' : 'zh-CN');
  }
  function visitCard(v) {
    const data = atlas[v.slug],
      card = make('article', 'ov-visit');
    const nav = make('div', 'ov-space');
    const left = make('div', 'ov-time');
    left.append(make('b', '', local(titleFor(v.slug))), make('span', '', relativeTime(v.time)));
    const pin = button('icon', '', () => togglePin(v), 'pin');
    nameControl(pin, v.pinned ? tx('取消固定', 'Unpin') : tx('固定到首页', 'Pin to overview'));
    pin.setAttribute('aria-pressed', String(!!v.pinned));
    nav.append(left, pin);
    const open = button('resume', '', () => resumeVisit(v));
    const title =
      v.id && data.en[v.id] ? { zh: data.zh[v.id].title, en: data.en[v.id].title } : data.map.name;
    const heading = dual(title, 'ov-resumeName');
    decorate(heading, v.status);
    open.append(heading);
    const detail = '';

    open.title = [local(title), detail].filter(Boolean).join(' · ');
    const foot = make('div', 'ov-space');
    const locate = button('text', tx('在图中定位', 'Locate'), () => locateVisit(v), 'focus');
    const more = button('more', tx('继续学习', 'Resume'), () => resumeVisit(v));
    more.append(glyph('next'));
    foot.append(locate, more);
    const summary = make('div', 'ov-stats');
    summary.append(bar(v.slug), make('span', '', count(v.slug)));
    card.append(nav, open, summary, foot);
    return card;
  }
  function visits() {
    const all = {
      recent: getVisits('recent'),
      learning: getVisits('learning'),
      pinned: getVisits('pinned'),
    };
    const names = {
      recent: tx('最近看过', 'Recent'),
      learning: tx('学习中', 'Learning'),
      pinned: tx('已固定', 'Pinned'),
    };
    if (!Object.values(all).some((r) => r.length)) return null;
    if (!all[tab].length) tab = Object.keys(all).find((k) => all[k].length);
    const section = make('section', 'ov-recent');
    const head = make('div', 'ov-space ov-recent-head');
    const heading = make('h2', 'ov-heading');
    heading.append(glyph('history'), tx('继续学习', 'Continue learning'));
    const tabs = make('div', 'ov-filters');
    for (const [key, title] of Object.entries(names)) {
      const b = button('tab', title, () => {
        tab = key;
        limit = 3;
        render();
      });
      b.setAttribute('aria-pressed', String(tab === key));
      b.disabled = !all[key].length;
      b.append(make('span', 'ov-count', all[key].length));
      tabs.append(b);
    }
    head.append(heading, tabs);
    const row = make('div', 'ov-deck');
    const items = all[tab];
    for (const v of items.slice(0, limit)) row.append(visitCard(v));
    section.append(head, row);
    if (items.length > 3) {
      const actions = make('div', 'ov-pager');
      if (items.length > limit)
        actions.append(
          button(
            'text',
            tx(
              '再显示 ' + Math.min(12, items.length - limit) + ' 项',
              'Show ' + Math.min(12, items.length - limit) + ' more',
            ),
            () => {
              limit += 12;
              render();
            },
          ),
        );
      if (limit > 3)
        actions.append(
          button('text', tx('收起', 'Show less'), () => {
            limit = 3;
            render();
            host().scrollTop = 0;
          }),
        );
      section.append(actions);
    }
    return section;
  }
  function card(slug, source = null) {
    const outer = make('div', 'ov-card');
    const open = button('map', '', () => jumpTo(slug));
    open.dataset.map = slug;
    open.title = tx('打开专题', 'Open path') + ' · ' + local(atlas[slug].map.name);
    if (source) open.dataset.id = source.id;
    open.append(dual(source || titleFor(slug)), make('small', 'ov-numbers', count(slug)));
    const dir = button('icon', '', () => openPanel(slug), 'list');
    dir.dataset.directory = slug;
    dir.setAttribute('aria-haspopup', 'dialog');
    nameControl(
      dir,
      local(titleFor(slug)) + ' · ' + tx('专题目录与关联路线图', 'Lessons and related paths'),
    );
    outer.append(open, dir);
    if (tally(slug).done) outer.append(bar(slug));
    return outer;
  }
  function nodeButton(n, cls) {
    const b = button(cls, '', () => jumpTo(rootMap, n.id));
    b.dataset.node = n.id;
    b.append(dual(n));
    decorate(b, status(rootMap, n.id));
    b.title = local(n);
    return b;
  }
  function branchTable(group) {
    const table = make('section', 'ov-table');
    const top = make('div', 'ov-thead');
    top.append(dual(group, 'ov-caption'));
    if (group.maps.length) {
      const drawer = make('span', 'ov-hint');
      drawer.append(glyph('list'), tx('专题目录与关联图', 'Lessons and related paths'));
      top.append(drawer);
    }
    table.append(top);
    for (const groupRow of group.rows) {
      const { topic, children, maps } = groupRow;
      const row = make('div', 'ov-row');
      const cluster = make('section', 'ov-cluster');
      if (topic.type === 'label') cluster.append(dual(topic, 'ov-row-label'));
      else {
        const main = nodeButton(topic, 'main-node');

        main.append(glyph('next'));
        cluster.append(main);
        const body = atlas[rootMap][language === 'en' ? 'en' : 'zh'][topic.id].body;
        cluster.append(make('p', 'case-excerpt', body.split(/(?<=。)|(?<=\.) /)[0]));
      }
      if (children.length) {
        const leaves = make('div', 'ov-leaves');
        for (const n of children) leaves.append(nodeButton(n, 'sub-node'));
        cluster.append(leaves);
      }
      row.append(cluster);
      if (maps.length) {
        const cross = make('div', 'ov-cross'),
          cards = make('div', 'ov-cards');
        cross.setAttribute('aria-hidden', 'true');
        for (const slug of maps) cards.append(card(slug));
        row.append(cross, cards);
      } else row.classList.add('ov-no-maps');
      table.append(row);
    }
    return table;
  }
  function choose(i) {
    chosen = i;
    writeSetting(setting, String(i));
    const tree = host().querySelector('.ov-tree');
    tree.replaceWith(topology());
    const current = host().querySelector('[data-branch="' + i + '"]');
    current.focus({ preventScroll: true });
    const head = host().querySelector('.ov-thead');
    if (head.getBoundingClientRect().bottom > host().getBoundingClientRect().bottom - 84)
      head.scrollIntoView({ block: 'center' });
    rememberView();
  }
  function topology() {
    const tree = make('section', 'ov-tree');
    const graph = make('div', 'ov-graph'),
      main = make('div', 'ov-trunk');
    const intro = button('intro', local(overviewTree.intro), () => choose(-1), 'book');
    intro.dataset.branch = -1;
    intro.setAttribute('aria-pressed', String(chosen === -1));
    const root = button('root', tx('FDE 现场手册', 'Field guide'), () => jumpTo(rootMap), 'map');
    root.dataset.map = rootMap;
    root.append(make('span', 'ov-root-count', count(rootMap)), glyph('next'));
    const info = button('outline', tx('手册目录', 'Guide index'), () => openPanel(rootMap), 'list');
    info.dataset.directory = rootMap;
    info.setAttribute('aria-haspopup', 'dialog');
    main.append(intro, root, info);
    const list = make('div', 'ov-branches');
    directions.forEach((g, i) => {
      const b = button('branch', '', () => choose(i), g.icon);
      b.dataset.branch = i;
      b.title = local(g);
      b.setAttribute('aria-pressed', String(i === chosen));
      const n = g.maps.length;
      const line = make('span', 'ov-branch-text');
      line.append(
        dual(g.short),
        make('small', '', tx(n + ' 个专题', n + (n === 1 ? ' path' : ' paths'))),
      );
      b.append(line);
      if (
        g.maps.some((s) => tally(s).learning > 0) ||
        g.ids.some((id) => status(rootMap, id) === 'learning')
      ) {
        const dot = make('span', 'ov-active');
        dot.title = local(stateLabels.learning);
        dot.setAttribute('aria-label', dot.title);
        b.append(dot);
      }
      list.append(b);
    });
    list.style.setProperty('--columns', directions.length);
    graph.append(main, list);
    tree.append(graph, branchTable(chosen === -1 ? overviewTree.intro : directions[chosen]));
    return tree;
  }
  function linked(slug) {
    const result = new Set(),
      data = atlas[slug];
    function add(href) {
      const t = mapTarget(resourceURL(href));
      if (t && t !== slug) result.add(t);
    }
    for (const n of data.map.nodes) {
      if (n.href) add(n.href);
      for (const l of n.links || []) add(l.href);
    }
    for (const r of Object.values(data.resources)) for (const a of r.free) add(a.href);
    return [...result];
  }
  function openPanel(slug, restore = false) {
    const wrap = host().hidden ? viewport : host();
    progress.clear();
    const panel = wrap.querySelector('.ov-panel') || make('dialog', 'ov-panel');
    const inMap = wrap === viewport;
    if (!inMap && !restore) slide = { slug, scroll: 0 };
    const panelState = inMap ? { slug, scroll: 0 } : slide;
    function dismiss() {
      if (!inMap) slide = null;
      panel.close();
    }
    const meta = atlas[slug],
      head = make('div', 'ov-panel-head ov-space'),
      names = make('div');
    const title = make('h2', 'ov-heading');
    title.id = inMap ? 'map-panel-title' : 'ov-panel-title';
    title.append(dual(meta.map.name));
    names.append(title);
    const countLine = make('p', 'ov-progress-label', local(labels.progress) + '  ' + count(slug));
    names.append(countLine);
    const exit = button('icon', '', dismiss, 'close');
    nameControl(exit, local(labels.close));
    head.append(names, exit);
    const body = make('div', 'ov-panel-body');
    const targets = linked(slug);
    if (targets.length) {
      const related = make('details', 'ov-related');
      related.open = !!panelState.related;
      related.addEventListener('toggle', () => {
        if (related.isConnected) panelState.related = related.open;
      });
      const summary = make(
        'summary',
        '',
        tx('关联路线图', 'Related paths') + ' · ' + targets.length,
      );
      const group = make('div', 'ov-leaves');
      for (const k of targets) {
        const link = button('sub-node', local(titleFor(k)), () => jumpTo(k));
        link.dataset.map = k;
        group.append(link);
      }
      related.append(summary, group);
      body.append(related);
    }
    const items = make('div', 'ov-panel-list');
    const nodes = new Map(meta.map.nodes.map((n) => [n.id, n]));
    for (const g of mapGroups(slug, nodes)) {
      const heading = button('panel-group', '', () => {
        if (inMap && currentMap === slug) {
          dismiss();
          selectBranch(g.index, true);
        } else navigate({ map: slug, branch: g.index });
      });
      heading.append(dual(g), glyph('next'));
      items.append(heading);
      for (const id of g.ids) {
        const n = nodes.get(id),
          btn = button('topic', '', () => jumpTo(slug, id));
        btn.dataset.node = id;
        const sign = make('span', 'ov-node-mark');
        if (n.type === 'topic') btn.classList.add('ov-lead');
        btn.append(sign, dual(n));
        decorate(btn, status(slug, id));
        items.append(btn);
      }
    }
    body.append(items);
    const foot = make('div', 'ov-panel-foot');
    if (inMap && currentMap === slug)
      foot.append(button('open-map', tx('返回当前专题', 'Back to topic list'), dismiss, 'map'));
    else foot.append(button('open-map', tx('打开专题', 'Open path'), () => jumpTo(slug), 'map'));
    panel.setAttribute('aria-labelledby', title.id);
    panel.replaceChildren(head, bar(slug), body, foot);
    if (!panel.isConnected) {
      wrap.append(panel);
      panel.addEventListener('cancel', () => {
        if (!inMap) slide = null;
      });
      panel.addEventListener('click', (ev) => {
        if (ev.target !== panel) return;
        const r = panel.getBoundingClientRect();
        if (
          ev.clientX < r.left ||
          ev.clientX > r.right ||
          ev.clientY < r.top ||
          ev.clientY > r.bottom
        ) {
          dismiss();
        }
      });
    }
    if (!panel.open) panel.showModal();
    body.scrollTop = panelState.scroll;
  }
  function close(clear = false) {
    const wrap = host(),
      panel = wrap.querySelector('.ov-panel');
    if (!wrap.hidden) returnTop = wrap.scrollTop;
    if (clear) slide = null;
    if (panel?.open) {
      if (slide) slide.scroll = panel.querySelector('.ov-panel-body').scrollTop;
      panel.close();
    }
  }
  function render() {
    const wrap = host();
    const top = wrap.hidden ? returnTop : wrap.scrollTop || returnTop;
    close();
    progress.clear();
    const main = make('div', 'ov-rail ov-body');
    const recent = visits();
    if (recent) main.append(recent);
    const row = make('div', 'ov-space ov-step');
    const heading = make('h2', 'ov-heading');
    heading.append(glyph('tree'), tx('学习路线', 'Learning paths'));
    row.append(
      heading,
      make(
        'p',
        'ov-note',
        tx(
          stats.paths + ' 个专题 · ' + stats.lessons + ' 节双语课',
          stats.paths + ' paths · ' + stats.lessons + ' bilingual lessons',
        ),
      ),
    );
    row.classList.add('atlas-path-header');
    const directory = button(
      'text',
      tx('官网路线索引', 'Roadmap index') + ' · ' + references.length,
      () => openSearch({ kind: 'directory' }),
      'list',
    );
    directory.classList.add('atlas-directory');
    directory.setAttribute('aria-haspopup', 'dialog');
    row.append(directory);
    if (!recent) main.append(atlasWelcome());
    main.append(row, topology(), atlasFooter());
    wrap.replaceChildren(header(), main);
    wrap.scrollTop = top;
    if (slide && !wrap.hidden) openPanel(slide.slug, true);
  }
  function restoreHome(s) {
    if (Number.isInteger(s.direction) && s.direction >= -1 && s.direction < directions.length) {
      chosen = s.direction;
      writeSetting(setting, String(chosen));
    }
    slide = s.directory && Object.hasOwn(atlas, s.directory.slug) ? { ...s.directory } : null;
  }
  function homeState() {
    const panel = host().querySelector('.ov-panel[open] .ov-panel-body');
    return {
      direction: chosen,
      directory: panel && slide ? { ...slide, scroll: panel.scrollTop } : null,
    };
  }
  function closePanel() {
    viewport.querySelector('.ov-panel[open]')?.close();
  }
  return {
    render,
    close,
    header,
    button,
    glyph,
    dual,
    card,
    titleFor,
    openPanel,
    closePanel,
    restoreHome,
    homeState,
    selection: () => chosen,
    clearProgress: () => progress.clear(),
  };
})();
function renderOverview() {
  overviewUI.render();
}
function closeOverview(clear = false) {
  overviewUI.close(clear);
}

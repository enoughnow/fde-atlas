'use strict';

const $ = (selector) => document.querySelector(selector);
const svgNS = 'http://www.w3.org/2000/svg';
const rootMap = 'forward-deployed-engineer';
let currentMap = rootMap;
let {
  map: roadmapData,
  en: contentEN,
  zh: contentZH,
  resources: learningResources,
} = atlas[currentMap];
const locales = { zh: '中文', en: 'English', both: '中英 / Both' };
const stateLabels = {
  learning: { en: 'Learning', zh: '学习中', icon: 'book' },
  done: { en: 'Done', zh: '已完成', icon: 'check' },
  skip: { en: 'Skip', zh: '跳过', icon: 'skip' },
};
const labels = {
  progress: { zh: '学习进度', en: 'Progress' },
  reset: { zh: '重置当前节点为未开始', en: 'Reset this topic to not started' },
  unset: { zh: '未开始', en: 'Not started' },
  skipped: { zh: '已跳过', en: 'Skipped' },
  state: { zh: '学习状态', en: 'Learning status' },
  locale: { zh: '阅读语言', en: 'Reading language' },
  title: { zh: 'FDE Atlas · 前线部署工程师', en: 'FDE Atlas · Forward Deployed Engineer' },
  note: { zh: '路线图说明', en: 'Roadmap note' },
  original: { zh: '英文原文', en: 'English' },
  close: { zh: '关闭', en: 'Close' },
  free: { zh: '免费资源', en: 'Free Resources' },
  book: { zh: '书籍', en: 'Book' },
  home: { zh: '回到 FDE 现场手册', en: 'FDE home' },
  back: { zh: '返回', en: 'Back' },
  browse: { zh: '全局搜索', en: 'Search' },
  query: {
    zh: '按中英文搜索路线、标题或课程正文',
    en: 'Search paths, titles and lessons in English or Chinese',
  },
  nothing: { zh: '未找到匹配的学习内容', en: 'No results found' },
  external: { zh: '外部网站', en: 'External site' },
  included: { zh: '在本页打开', en: 'Open in this page' },
  article: { zh: '文章', en: 'Article' },
  video: { zh: '视频', en: 'Video' },
  official: { zh: '官方资料', en: 'Official' },
  course: { zh: '课程', en: 'Course' },
  opensource: { zh: '开源项目', en: 'Open Source' },
  route: { zh: '路线图', en: 'Roadmap' },
  storageError: {
    zh: '本次更改暂时只在此页保留。关闭前请先导出备份。',
    en: 'Changes are only in this tab. Export a backup before closing.',
  },
};

const defaultLanguage = (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
let language = defaultLanguage;
function local(pair) {
  return language === 'en' ? pair.en : pair.zh;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(name) {
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(svgNS, 'use');
  use.setAttribute('href', '#i-' + name);
  svg.append(use);
  return svg;
}

function pairText(host, pair, className = 'label-text') {
  const text = element('span', className, local(pair));
  text.lang = language === 'en' ? 'en' : 'zh-CN';
  host.append(text);
  if (language === 'both' && pair.zh.trim() !== pair.en.trim()) {
    const second = element('span', className + ' alternate', pair.en);
    second.lang = 'en';
    host.append(second);
  }
}

function resourceURL(href) {
  return href;
}
function mapTarget(href) {
  const slug = href?.startsWith('#') ? href.slice(1) : '';
  return Object.hasOwn(atlas, slug) ? slug : '';
}
function resourceLink(href, className) {
  const link = element('a', className),
    slug = mapTarget(href);
  if (!slug) return link;
  link.href = '#' + slug;
  link.dataset.map = slug;
  link.title = local(labels.included);
  link.onclick = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    goMap(slug);
  };
  return link;
}

function nameControl(button, label) {
  button.title = label;
  button.setAttribute('aria-label', label);
}

function buildLanguageSelectors(onSelect) {
  for (const group of document.querySelectorAll('.locales')) {
    for (const [value, label] of Object.entries(locales)) {
      const button = element('button', '', label);
      button.lang = value === 'en' ? 'en' : 'zh-CN';
      button.dataset.lang = value;
      button.addEventListener('click', () => onSelect(value));
      group.append(button);
    }
  }
}

function updateInterface() {
  document.documentElement.lang = language === 'en' ? 'en' : 'zh-CN';
  document.title =
    currentMap === rootMap || !$('#overview').hidden
      ? local(labels.title)
      : local(roadmapData.name) + ' · ' + local(labels.title);
  $('#viewport').setAttribute('aria-label', document.title);
  $('#catalog-title').textContent = local(labels.browse);
  nameControl($('#dismiss'), local(labels.close));
  $('#query').placeholder = local(labels.query);
  $('#query').setAttribute('aria-label', local(labels.query));
  for (const warning of document.querySelectorAll('.storage-notice'))
    warning.textContent = local(labels.storageError);
  for (const group of document.querySelectorAll('.locales')) {
    group.setAttribute('aria-label', local(labels.locale));
    for (const button of group.children) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === language));
    }
  }
  nameControl($('#reset'), local(labels.reset));
  nameControl($('#close'), local(labels.close));
}

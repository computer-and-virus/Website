const CFG = {
  owner: 'computer-and-virus', repo: 'Website', branch: 'main',
  pagesBase: '', buildDate: '2026-12-01T00:00:00'
};
if (!CFG.pagesBase) CFG.pagesBase = `https://${CFG.owner}.github.io/${CFG.repo}/`;

const DICT = {
  zh: { 
    title: "作业答案共享网站", search_ph: "多关键词搜索 (按 / 聚焦)", btn_recent: "🔥 最近更新", all_types: "全部类型", 
    nav_all: "全部文件", nav_root: "根目录 (全部)", nav_action: "快捷操作", nav_fav: "只看收藏", nav_settings: "个性化设置", 
    btn_clear: "清空筛选", btn_multi: "☑️ 多选", btn_fill: "🖼️ 铺满", btn_contain: "🖼️ 留白", btn_grid: "🔳 网格", btn_list: "🔲 列表",
    sort_time_desc: "时间 最新→最旧", sort_time_asc: "时间 最旧→最新", sort_name_asc: "名称 A→Z", sort_name_desc: "名称 Z→A",
    local_time: "本地", uptime: "已运行", no_data: "没有找到匹配的文件", batch_copy: "批量复制", batch_dl: "批量下载", batch_cancel: "取消",
    settings_title: "个性化设置", settings_bg: "背景图片 URL (留空为默认)", settings_default_theme: "默认夜间模式", 
    settings_default_view: "默认列表视图", settings_hide_sidebar: "收起左侧边栏", btn_save: "保存设置", btn_cancel: "取消", btn_close: "关闭",
    btn_pdf_view: "单页/双页", btn_full: "全屏", btn_new: "新标签页", btn_dl: "下载", btn_close_esc: "关闭 (Esc)",
    btn_prev: "◀ 上一张", btn_next: "下一张 ▶", btn_zoom_in: "➕ 放大", btn_zoom_out: "➖ 缩小", btn_rotate: "🔄 旋转", btn_reset: "♻️ 重置",
    status_text: "共 {t} 个文件 (文档 {d} | 图片 {i} | 音视频 {v})", batch_selected: "已选择 {n} 项"
  },
  en: { 
    title: "Homework Answers Share", search_ph: "Multi-keyword search (Press /)", btn_recent: "🔥 Recent", all_types: "All Types", 
    nav_all: "All Files", nav_root: "Root (All)", nav_action: "Actions", nav_fav: "Favorites", nav_settings: "Settings", 
    btn_clear: "Clear Filters", btn_multi: "☑️ Multi", btn_fill: "🖼️ Fill", btn_contain: "🖼️ Fit", btn_grid: "🔳 Grid", btn_list: "🔲 List",
    sort_time_desc: "Time New→Old", sort_time_asc: "Time Old→New", sort_name_asc: "Name A→Z", sort_name_desc: "Name Z→A",
    local_time: "Local", uptime: "Uptime", no_data: "No matching files found", batch_copy: "Copy", batch_dl: "Download", batch_cancel: "Cancel",
    settings_title: "Settings", settings_bg: "Background Image URL (Empty for default)", settings_default_theme: "Default Dark Mode", 
    settings_default_view: "Default List View", settings_hide_sidebar: "Hide Sidebar", btn_save: "Save", btn_cancel: "Cancel", btn_close: "Close",
    btn_pdf_view: "Single/Double Page", btn_full: "Fullscreen", btn_new: "New Tab", btn_dl: "Download", btn_close_esc: "Close (Esc)",
    btn_prev: "◀ Prev", btn_next: "Next ▶", btn_zoom_in: "➕ In", btn_zoom_out: "➖ Out", btn_rotate: "🔄 Rotate", btn_reset: "♻️ Reset",
    status_text: "{t} files (Docs {d} | Imgs {i} | A/V {v})", batch_selected: "Selected {n} items"
  }
};

const IMAGE_EXT = ['png','jpg','jpeg','gif','webp','svg','bmp'];
const VIDEO_EXT = ['mp4','webm','ogg','ogv'];
const AUDIO_EXT = ['mp3','wav','oga','m4a','flac'];
const PDF_EXT = ['pdf'];
const TEXT_EXT = ['txt','json','csv','html','css','js','ts','py','java','c','cpp'];
const NO_PREVIEW_EXT = ['doc','docx','xls','xlsx','ppt','pptx','zip','rar','7z','tar','gz','exe'];

let allFiles = [], filteredFiles = [];
let activeTags = new Set();
let isRecentOnly = false, isFavOnly = false, isMultiSelect = false;
let favorites = JSON.parse(localStorage.getItem('favorites') || '[]');
let selectedFiles = new Set();
let currentLang = localStorage.getItem('lang') || 'zh';
let viewMode = localStorage.getItem('viewMode') || 'grid';
let isImageContain = localStorage.getItem('isImageContain') === 'true';
let previewIndex = -1, activeSidebarPath = '', currentPdfView = 'page-width';
let fileStats = { total: 0, docs: 0, imgs: 0, vids: 0 };

// ===== 国际化与 UI 同步 =====
function applyLang() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (DICT[currentLang][key]) el.textContent = DICT[currentLang][key];
  });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => {
    const key = el.getAttribute('data-i18n-ph');
    if (DICT[currentLang][key]) el.placeholder = DICT[currentLang][key];
  });
  document.title = DICT[currentLang].title;
  document.getElementById('site-title').textContent = DICT[currentLang].title;
  document.getElementById('btn-lang').textContent = currentLang === 'zh' ? 'EN' : '中';
  
  updateStatusText();
  updateViewUI();
  updateBatchBar();
  renderExtFilter();
  renderGrid();
}
document.getElementById('btn-lang').onclick = () => {
  currentLang = currentLang === 'zh' ? 'en' : 'zh';
  localStorage.setItem('lang', currentLang);
  applyLang();
};

// ===== 主题与视图 =====
const themeToggle = document.getElementById('theme-toggle');
document.documentElement.setAttribute('data-theme', localStorage.getItem('theme') || 'light');
themeToggle.onclick = () => {
  const t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', t);
  localStorage.setItem('theme', t);
};

const gridEl = document.getElementById('grid');
function updateViewUI() {
  gridEl.className = viewMode === 'grid' ? 'view-grid' : 'view-list';
  if (viewMode === 'grid' && isImageContain) gridEl.classList.add('contain');
  
  document.getElementById('view-text').textContent = viewMode === 'grid' ? DICT[currentLang].btn_list : DICT[currentLang].btn_grid;
  document.getElementById('btn-image-fit').classList.toggle('hidden', viewMode !== 'grid');
  document.getElementById('fit-text').textContent = isImageContain ? DICT[currentLang].btn_contain : DICT[currentLang].btn_fill;
}
document.getElementById('view-toggle').onclick = () => { 
  viewMode = viewMode === 'grid' ? 'list' : 'grid'; 
  localStorage.setItem('viewMode', viewMode); 
  updateViewUI(); 
  renderGrid();
};
document.getElementById('btn-image-fit').onclick = () => { 
  isImageContain = !isImageContain; 
  localStorage.setItem('isImageContain', isImageContain); 
  updateViewUI(); 
  renderGrid();
};

// 状态文本更新
function updateStatusText() {
  const el = document.getElementById('status');
  if (!el) return;
  if (fileStats.total === 0 && allFiles.length === 0) {
    el.textContent = DICT[currentLang].loading;
  } else {
    el.textContent = DICT[currentLang].status_text
      .replace('{t}', fileStats.total)
      .replace('{d}', fileStats.docs)
      .replace('{i}', fileStats.imgs)
      .replace('{v}', fileStats.vids);
  }
}

// ===== 工具函数 =====
function extOf(name) { const i = name.lastIndexOf('.'); return i === -1 ? '' : name.slice(i + 1).toLowerCase(); }
function encodePath(path) { return path.split('/').map(encodeURIComponent).join('/'); }
function formatSize(bytes) { if (bytes < 1024) return bytes + ' B'; if (bytes < 1048576) return (bytes/1024).toFixed(1) + ' KB'; return (bytes/1048576).toFixed(1) + ' MB'; }
function formatTime(ms) { return new Date(ms).toLocaleString(currentLang === 'zh' ? 'zh-CN' : 'en-US', { year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' }); }
function categoryOf(ext) { if (IMAGE_EXT.includes(ext)) return 'image'; if (VIDEO_EXT.includes(ext)) return 'video'; if (AUDIO_EXT.includes(ext)) return 'audio'; if (PDF_EXT.includes(ext)) return 'pdf'; if (TEXT_EXT.includes(ext)) return 'text'; return 'other'; }
function escapeRegExp(string) { return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function highlightText(text, q) { if (!q) return text; const kws = q.split(/\s+/).filter(k => k); if (kws.length === 0) return text; const regex = new RegExp(`(${kws.map(escapeRegExp).join('|')})`, 'gi'); return text.replace(regex, '<span class="highlight">$1</span>'); }
function renderMarkdown(text) { return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/^### (.*$)/gim, '<h3>$1</h3>').replace(/^## (.*$)/gim, '<h2>$1</h2>').replace(/^# (.*$)/gim, '<h1>$1</h1>').replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>').replace(/```([\s\S]*?)```/gim, '<pre>$1</pre>').replace(/\n/g, '<br>'); }

// ===== 侧边栏 =====
function renderSidebar() {
  const treeList = document.getElementById('tree-list');
  treeList.innerHTML = `<li class="nav-item ${activeSidebarPath === '' ? 'active' : ''}" data-path="" onclick="filterBySidebar('', this)"><span class="nav-icon">📁</span> <span>${DICT[currentLang].nav_root}</span></li>`;
  const dirs = new Set();
  allFiles.forEach(f => f.tags.forEach(t => dirs.add(t)));
  [...dirs].sort().forEach(d => {
    const li = document.createElement('li');
    li.className = `nav-item ${activeSidebarPath === d ? 'active' : ''}`;
    li.innerHTML = `<span class="nav-icon">📂</span> <span>${d}</span>`;
    li.onclick = function() { filterBySidebar(d, this); };
    treeList.appendChild(li);
  });
}
window.filterBySidebar = (path, el) => {
  activeSidebarPath = path;
  activeTags.clear();
  if (path) activeTags.add(path);
  document.querySelectorAll('#tree-list .nav-item').forEach(n => n.classList.remove('active'));
  el.classList.add('active');
  triggerRender();
};

// ===== 渲染网格 =====
function renderTagBar() {
  const bar = document.getElementById('tag-bar');
  const clearBtn = document.getElementById('clear-tags');
  bar.innerHTML = '';
  Array.from(activeTags).forEach(t => {
    const btn = document.createElement('button'); btn.className = 'tag-btn active'; btn.textContent = t;
    btn.onclick = () => { activeTags.delete(t); renderTagBar(); triggerRender(); };
    bar.appendChild(btn);
  });
  clearBtn.classList.toggle('hidden', activeTags.size === 0 && !isRecentOnly && !isFavOnly);
}

function renderExtFilter() {
  const sel = document.getElementById('ext-filter');
  const current = sel.value;
  sel.innerHTML = `<option value="">${DICT[currentLang].all_types}</option>`;
  [...new Set(allFiles.map(f => extOf(f.name)).filter(Boolean))].sort().forEach(e => {
    const opt = document.createElement('option'); opt.value = e; opt.textContent = e.toUpperCase(); sel.appendChild(opt);
  });
  sel.value = current;
}

function renderGrid() {
  gridEl.innerHTML = '';
  filteredFiles = applyFilters();
  const q = document.getElementById('search').value.trim();
  
  if (filteredFiles.length === 0) {
    gridEl.innerHTML = `<div class="empty-state">
      <svg viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
      <p>${DICT[currentLang].no_data}</p></div>`;
    return;
  }

  const svgPrev = `<svg viewBox="0 0 24 24"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>`;
  const svgCopy = `<svg viewBox="0 0 24 24"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>`;
  const svgDl = `<svg viewBox="0 0 24 24"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>`;

  filteredFiles.forEach((f, index) => {
    const cat = categoryOf(f.ext || extOf(f.name));
    const isFav = favorites.includes(f.path);
    const isSel = selectedFiles.has(f.path);
    const card = document.createElement('div'); 
    card.className = `card ${isSel ? 'selected' : ''}`;
    
    if (isMultiSelect) {
      card.onclick = (e) => { 
        if (e.target.tagName !== 'A' && e.target.tagName !== 'BUTTON' && !e.target.closest('button')) {
          e.stopPropagation(); toggleSelect(f.path); 
        }
      };
    }

    if (isMultiSelect) {
      const cw = document.createElement('div'); cw.className = 'checkbox-wrap';
      cw.innerHTML = `<input type="checkbox" ${isSel ? 'checked' : ''}>`;
      card.appendChild(cw);
    } else {
      const sb = document.createElement('button'); sb.className = `star-btn ${isFav ? 'active' : ''}`; sb.innerHTML = isFav ? '⭐' : '☆';
      sb.onclick = (e) => { e.stopPropagation(); toggleFav(f.path); };
      card.appendChild(sb);
    }

    const thumb = document.createElement('div'); thumb.className = 'card-thumb';
    if (cat === 'image') {
      const icon = document.createElement('span'); icon.className = `type-icon image`; icon.textContent = '🖼️'; thumb.appendChild(icon);
      thumb.onclick = () => { 
        if (isMultiSelect) { toggleSelect(f.path); return; }
        thumb.innerHTML = '<div class="spinner"></div>'; 
        const img = document.createElement('img'); 
        img.src = f.url; 
        img.style.objectFit = isImageContain ? 'contain' : 'cover';
        img.onload = () => { thumb.innerHTML=''; thumb.appendChild(img); }; 
      };
    } else {
      const icon = document.createElement('span'); icon.className = `type-icon ${cat}`; icon.textContent = cat==='pdf'?'📄':cat==='video'?'🎬':cat==='text'?'📝':'📦'; 
      thumb.appendChild(icon); 
      thumb.onclick = () => { if (isMultiSelect) toggleSelect(f.path); else openPreview(index); };
    }

    const body = document.createElement('div'); body.className = 'card-body';
    const nameEl = document.createElement('div'); nameEl.className = 'card-name'; nameEl.innerHTML = highlightText(f.name, q); nameEl.title = f.name;
    
    const meta = document.createElement('div'); meta.className = 'card-meta';
    const info = document.createElement('div'); info.className = 'card-info';
    info.innerHTML = `<span>${formatSize(f.size)}</span> <span>${formatTime(f.time)}</span>`;
    
    const actions = document.createElement('div'); actions.className = 'card-actions';
    if (!NO_PREVIEW_EXT.includes(extOf(f.name))) { 
      const pv = document.createElement('button'); pv.innerHTML = svgPrev; pv.title = '预览'; pv.onclick = () => { if(isMultiSelect) toggleSelect(f.path); else openPreview(index); }; actions.appendChild(pv); 
    }
    const cp = document.createElement('button'); cp.innerHTML = svgCopy; cp.title = '复制';
    cp.onclick = (e) => { e.stopPropagation(); navigator.clipboard.writeText(`[${f.name}](${f.url})`).then(()=>{ cp.innerHTML='✅'; setTimeout(()=>cp.innerHTML=svgCopy,2000); }); }; 
    actions.appendChild(cp);
    const dl = document.createElement('a'); dl.href = f.url; dl.download = f.name; dl.innerHTML = svgDl; dl.title = '下载'; actions.appendChild(dl);

    meta.appendChild(info); meta.appendChild(actions);
    body.appendChild(nameEl); body.appendChild(meta);
    card.appendChild(thumb); card.appendChild(body); gridEl.appendChild(card);
  });
}

function applyFilters() {
  const q = document.getElementById('search').value.trim().toLowerCase();
  const kws = q.split(/\s+/).filter(k => k);
  const ext = document.getElementById('ext-filter').value;
  let list = allFiles.slice();
  
  if (kws.length > 0) list = list.filter(f => kws.every(kw => f.name.toLowerCase().includes(kw)));
  if (ext) list = list.filter(f => extOf(f.name) === ext);
  if (activeTags.size > 0) list = list.filter(f => Array.from(activeTags).every(t => f.tags.includes(t)));
  if (isRecentOnly) list = list.filter(f => f.time >= Date.now() - 7*86400000);
  if (isFavOnly) list = list.filter(f => favorites.includes(f.path));
  
  list.sort((a, b) => {
    const s = document.getElementById('sort').value;
    if (s === 'time-desc') return b.time - a.time;
    if (s === 'time-asc') return a.time - b.time;
    if (s === 'name-asc') return a.name.localeCompare(b.name);
    if (s === 'name-desc') return b.name.localeCompare(a.name);
    return 0;
  });
  return list;
}

function triggerRender() { renderGrid(); }

// ===== 多选与批量 =====
function updateBatchBar() {
  if (!isMultiSelect) {
    document.getElementById('batch-bar').classList.add('hidden');
    document.getElementById('btn-multi-select').classList.remove('active');
  } else {
    document.getElementById('batch-bar').classList.remove('hidden');
    document.getElementById('btn-multi-select').classList.add('active');
    document.getElementById('batch-count').textContent = DICT[currentLang].batch_selected.replace('{n}', selectedFiles.size);
  }
}
document.getElementById('btn-multi-select').onclick = () => {
  isMultiSelect = !isMultiSelect;
  selectedFiles.clear();
  updateBatchBar();
  renderGrid();
};
document.getElementById('btn-batch-cancel').onclick = () => { 
  isMultiSelect = false; 
  selectedFiles.clear(); 
  updateBatchBar();
  renderGrid();
};
function toggleSelect(path) { 
  if (selectedFiles.has(path)) selectedFiles.delete(path); else selectedFiles.add(path);
  updateBatchBar();
  renderGrid();
}
document.getElementById('btn-batch-copy').onclick = () => {
  if (selectedFiles.size === 0) return;
  const md = allFiles.filter(f => selectedFiles.has(f.path)).map(f => `[${f.name}](${f.url})`).join('\n');
  navigator.clipboard.writeText(md).then(() => alert('已复制'));
};
document.getElementById('btn-batch-download').onclick = () => {
  if (selectedFiles.size === 0) return;
  const sel = allFiles.filter(f => selectedFiles.has(f.path));
  sel.forEach((f, i) => setTimeout(() => { const a = document.createElement('a'); a.href = f.url; a.download = f.name; a.click(); }, i * 500));
};

document.getElementById('btn-recent').onclick = () => {
  isRecentOnly = !isRecentOnly;
  document.getElementById('btn-recent').classList.toggle('active', isRecentOnly);
  triggerRender();
};
function toggleFav(path) { if (favorites.includes(path)) favorites = favorites.filter(p => p !== path); else favorites.push(path); localStorage.setItem('favorites', JSON.stringify(favorites)); renderGrid(); }
document.getElementById('btn-fav-filter').onclick = () => { isFavOnly = !isFavOnly; document.getElementById('btn-fav-filter').classList.toggle('active', isFavOnly); triggerRender(); };

// ===== 预览器 =====
function openPreview(index) {
  if (index < 0 || index >= filteredFiles.length) return;
  previewIndex = index;
  const f = filteredFiles[index], cat = categoryOf(f.ext || extOf(f.name));
  const body = document.getElementById('preview-body'), title = document.getElementById('preview-title'), dl = document.getElementById('btn-download');
  
  body.innerHTML = ''; title.textContent = f.name; dl.href = f.url; dl.download = f.name;
  document.getElementById('preview').classList.remove('hidden');
  ['btn-zoom-in','btn-zoom-out','btn-rotate','btn-reset','btn-open-new','btn-pdf-view'].forEach(id => document.getElementById(id).classList.add('hidden'));
  document.getElementById('btn-prev').style.visibility = index === 0 ? 'hidden' : 'visible';
  document.getElementById('btn-next').style.visibility = index === filteredFiles.length - 1 ? 'hidden' : 'visible';

  const audioWave = document.getElementById('audio-wave');
  audioWave.classList.add('hidden');

  if (cat === 'image') {
    ['btn-zoom-in','btn-zoom-out','btn-rotate','btn-reset'].forEach(id => document.getElementById(id).classList.remove('hidden'));
    const img = document.createElement('img'); img.src = f.url; img.draggable = false; body.appendChild(img);
  } else if (cat === 'video') {
    const v = document.createElement('video'); v.src = f.url; v.controls = true; v.autoplay = true; body.appendChild(v);
  } else if (cat === 'audio') {
    audioWave.classList.remove('hidden');
    const a = document.createElement('audio'); a.src = f.url; a.controls = true; a.autoplay = true; body.appendChild(a);
  } else if (cat === 'pdf') {
    document.getElementById('btn-open-new').classList.remove('hidden');
    document.getElementById('btn-pdf-view').classList.remove('hidden');
    const ifr = document.createElement('iframe'); ifr.src = f.url + (currentPdfView === 'page-width' ? '#view=FitH' : ''); ifr.id = 'pdf-frame'; ifr.style.width = '100%'; ifr.style.height = '100%'; ifr.style.border = '0'; body.appendChild(ifr);
  } else if (cat === 'text') {
    const pre = document.createElement('pre'); pre.textContent = '...'; body.appendChild(pre);
    fetch(f.url).then(r => r.text()).then(t => {
      if (extOf(f.name) === 'md') { pre.outerHTML = `<div class="md-body">${renderMarkdown(t)}</div>`; }
      else { pre.textContent = t; }
    });
  } else {
    body.innerHTML = '<div style="color:#fff;font-size:16px;">Not supported.</div>';
  }
}

document.getElementById('btn-close').onclick = () => { document.getElementById('preview-body').innerHTML = ''; document.getElementById('preview').classList.add('hidden'); previewIndex = -1; };
document.getElementById('btn-prev').onclick = () => openPreview(previewIndex - 1);
document.getElementById('btn-next').onclick = () => openPreview(previewIndex + 1);
document.getElementById('btn-pdf-view').onclick = () => {
  currentPdfView = currentPdfView === 'page-width' ? 'single' : 'page-width';
  const ifr = document.getElementById('pdf-frame');
  if (ifr) ifr.src = ifr.src.split('#')[0] + (currentPdfView === 'page-width' ? '#view=FitH' : '');
};

// ===== 个性化设置 =====
const settingsModal = document.getElementById('settings-modal');
document.getElementById('btn-settings').onclick = () => {
  document.getElementById('input-bg-url').value = localStorage.getItem('bgUrl') || '';
  document.getElementById('chk-default-dark').checked = localStorage.getItem('theme') === 'dark';
  document.getElementById('chk-default-view').checked = localStorage.getItem('viewMode') === 'list';
  document.getElementById('chk-hide-sidebar').checked = localStorage.getItem('hideSidebar') === 'true';
  settingsModal.classList.remove('hidden');
};
document.getElementById('btn-close-settings').onclick = () => settingsModal.classList.add('hidden');
document.getElementById('btn-save-settings').onclick = () => {
  const url = document.getElementById('input-bg-url').value.trim();
  if (url) { document.body.style.backgroundImage = `url(${url})`; document.body.classList.add('has-bg'); localStorage.setItem('bgUrl', url); }
  else { document.body.style.backgroundImage = ''; document.body.classList.remove('has-bg'); localStorage.removeItem('bgUrl'); }
  
  localStorage.setItem('theme', document.getElementById('chk-default-dark').checked ? 'dark' : 'light');
  localStorage.setItem('viewMode', document.getElementById('chk-default-view').checked ? 'list' : 'grid');
  localStorage.setItem('hideSidebar', document.getElementById('chk-hide-sidebar').checked);
  location.reload();
};
if (localStorage.getItem('bgUrl')) { document.body.style.backgroundImage = `url(${localStorage.getItem('bgUrl')})`; document.body.classList.add('has-bg'); }
if (localStorage.getItem('hideSidebar') === 'true') { document.querySelector('.app-layout').classList.add('sidebar-hidden'); }

// ===== 全局事件 =====
document.getElementById('search').oninput = (e) => { document.getElementById('btn-clear-search').classList.toggle('hidden', e.target.value.length === 0); triggerRender(); };
document.getElementById('btn-clear-search').onclick = () => { document.getElementById('search').value = ''; document.getElementById('btn-clear-search').classList.add('hidden'); triggerRender(); };
document.getElementById('ext-filter').onchange = triggerRender;
document.getElementById('sort').onchange = triggerRender;
document.getElementById('clear-tags').onclick = () => { activeTags.clear(); isRecentOnly = false; isFavOnly = false; document.getElementById('search').value = ''; renderTagBar(); renderGrid(); };

document.addEventListener('keydown', e => {
  if (e.key === '/' && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); document.getElementById('search').focus(); }
  if (e.key === 'Escape') {
    if (!document.getElementById('preview').classList.contains('hidden')) { document.getElementById('btn-close').click(); }
    else if (document.activeElement.tagName === 'INPUT') { document.getElementById('btn-clear-search').click(); }
    else if (isMultiSelect) { document.getElementById('btn-batch-cancel').click(); }
  }
});

// 时间更新
setInterval(() => {
  const now = new Date();
  const timeStr = now.toLocaleString(currentLang === 'zh' ? 'zh-CN' : 'en-US', { hour12: false });
  document.getElementById('local-time').innerHTML = `🕒 ${DICT[currentLang].local_time}: ${timeStr}`;
  const diff = now - new Date(CFG.buildDate);
  if (diff > 0) {
    const d = Math.floor(diff / 86400000), h = Math.floor((diff / 3600000) % 24), m = Math.floor((diff / 60000) % 60), s = Math.floor((diff / 1000) % 60);
    document.getElementById('uptime').innerHTML = `⏱️ ${DICT[currentLang].uptime}: ${d}d ${h}h ${m}m ${s}s`;
  }
}, 1000);

// ===== 初始化 =====
async function init() {
  updateViewUI(); applyLang();
  try {
    const res = await fetch('answers-index.json?t=' + Date.now());
    const data = await res.json();
    allFiles = data.files.map(f => ({ ...f, url: CFG.pagesBase + encodePath(f.path) }));
    
    let docs = 0, imgs = 0, vids = 0;
    allFiles.forEach(f => { 
      const c = categoryOf(extOf(f.name)); 
      if (c === 'image') imgs++; 
      else if (c === 'video' || c === 'audio') vids++;
      else docs++; 
    });
    fileStats = { total: allFiles.length, docs, imgs, vids };
    
    updateStatusText();
    renderSidebar(); renderTagBar(); renderGrid();
    document.getElementById('skeleton-container').classList.add('hidden');
  } catch (e) { 
    document.getElementById('status').textContent = 'Error loading data'; 
  }
}
init();

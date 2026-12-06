const CFG = {
  owner: 'computer-and-virus',
  repo: 'Website',
  branch: 'main',
  pagesBase: '',
  buildDate: '2026-12-01T00:00:00'
};
if (!CFG.pagesBase) CFG.pagesBase = `https://${CFG.owner}.github.io/${CFG.repo}/`;

const IMAGE_EXT = ['png','jpg','jpeg','gif','webp','svg','bmp','ico','avif'];
const VIDEO_EXT = ['mp4','webm','ogg','ogv'];
const AUDIO_EXT = ['mp3','wav','oga','m4a','flac'];
const PDF_EXT = ['pdf'];
const TEXT_EXT = ['txt','md','json','csv','html','htm','css','js','ts','xml','yaml','yml','log','ini','sh','py','java','c','cpp','h','rb','go','rs','sql'];
const NO_PREVIEW_EXT = ['doc','docx','xls','xlsx','ppt','pptx','zip','rar','7z','tar','gz','exe','bin','iso','dmg'];

let allFiles = [];
let filteredFiles = [];
let activeTags = new Set();
let isRecentOnly = false;
let showAllTags = sessionStorage.getItem('showAllTags') === 'true';
let previewIndex = -1;
let previewState = { scale: 1, rotate: 0, tx: 0, ty: 0, isImage: false, isDragging: false, startX: 0, startY: 0 };
let debounceTimer = null;
let isCompactGrid = localStorage.getItem('isCompactGrid') === 'true';

// ===== 时间更新逻辑 =====
function updateTimeWidgets() {
  const now = new Date();
  const localTimeEl = document.getElementById('local-time');
  const uptimeEl = document.getElementById('uptime');
  
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const date = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  localTimeEl.textContent = `🕒 ${year}/${month}/${date} ${hours}:${minutes}:${seconds}`;

  const diff = now - new Date(CFG.buildDate);
  if (diff > 0) {
    const d = Math.floor(diff / (1000 * 60 * 60 * 24));
    const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const m = Math.floor((diff / (1000 * 60)) % 60);
    const s = Math.floor((diff / 1000) % 60);
    uptimeEl.textContent = `⏱️ 已运行：${d}天 ${h}时 ${m}分 ${s}秒`;
  } else {
    uptimeEl.textContent = `⏱️ 欢迎访问！`;
  }
}
setInterval(updateTimeWidgets, 1000);
updateTimeWidgets();

// ===== 主题与自定义颜色 =====
const themeToggle = document.getElementById('theme-toggle');
const currentTheme = localStorage.getItem('theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
document.documentElement.setAttribute('data-theme', currentTheme);
themeToggle.textContent = currentTheme === 'dark' ? '☀️' : '🌙';
themeToggle.onclick = () => {
  const t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', t);
  localStorage.setItem('theme', t);
  themeToggle.textContent = t === 'dark' ? '☀️' : '🌙';
};

// 自定义主题色
const colorDots = document.querySelectorAll('.color-dot');
function applyCustomColor(color) {
  const colors = {
    blue: { primary: '#0969da', tagBg: 'rgba(9,105,218,0.1)', tagText: '#0969da' },
    green: { primary: '#1a7f37', tagBg: 'rgba(26,127,55,0.1)', tagText: '#1a7f37' },
    purple: { primary: '#8250df', tagBg: 'rgba(130,80,223,0.1)', tagText: '#8250df' },
    red: { primary: '#cf222e', tagBg: 'rgba(207,34,46,0.1)', tagText: '#cf222e' }
  };
  const c = colors[color] || colors.blue;
  document.body.style.setProperty('--custom-primary', c.primary);
  document.body.style.setProperty('--custom-tag-bg', c.tagBg);
  document.body.style.setProperty('--custom-tag-text', c.tagText);
  localStorage.setItem('themeColor', color);
  colorDots.forEach(d => d.classList.toggle('active', d.dataset.color === color));
}
const savedColor = localStorage.getItem('themeColor') || 'blue';
applyCustomColor(savedColor);
colorDots.forEach(dot => { dot.onclick = () => applyCustomColor(dot.dataset.color); });

// ===== 视图模式与密度 =====
const gridEl = document.getElementById('grid');
const viewToggle = document.getElementById('view-toggle');
const densityBtn = document.getElementById('btn-density');
let viewMode = localStorage.getItem('viewMode') || 'grid';

function applyViewMode() {
  gridEl.className = viewMode === 'grid' ? 'view-grid' : 'view-list';
  if (viewMode === 'grid' && isCompactGrid) gridEl.classList.add('compact');
  viewToggle.textContent = viewMode === 'grid' ? '🔲 列表' : '🔳 网格';
  densityBtn.style.display = viewMode === 'grid' ? 'block' : 'none';
  densityBtn.textContent = isCompactGrid ? '◫ 大图' : '◫ 紧凑';
}
viewToggle.onclick = () => {
  viewMode = viewMode === 'grid' ? 'list' : 'grid';
  localStorage.setItem('viewMode', viewMode);
  applyViewMode();
};
densityBtn.onclick = () => {
  isCompactGrid = !isCompactGrid;
  localStorage.setItem('isCompactGrid', isCompactGrid);
  applyViewMode();
};
applyViewMode();

// ===== 工具函数 =====
function extOf(name) { const i = name.lastIndexOf('.'); return i === -1 ? '' : name.slice(i + 1).toLowerCase(); }
function encodePath(path) { return path.split('/').map(encodeURIComponent).join('/'); }
function formatSize(bytes) { if (bytes < 1024) return bytes + ' B'; if (bytes < 1024*1024) return (bytes/1024).toFixed(1) + ' KB'; return (bytes/1024/1024).toFixed(1) + ' MB'; }
function formatTime(ms) { const d = new Date(ms); return d.toLocaleString('zh-CN', { year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' }); }
function categoryOf(ext) { if (IMAGE_EXT.includes(ext)) return 'image'; if (VIDEO_EXT.includes(ext)) return 'video'; if (AUDIO_EXT.includes(ext)) return 'audio'; if (PDF_EXT.includes(ext)) return 'pdf'; if (TEXT_EXT.includes(ext)) return 'text'; return 'other'; }
function getIconInfo(cat) {
  const map = { pdf: { emoji: '📄', cls: 'pdf' }, video: { emoji: '🎬', cls: 'video' }, audio: { emoji: '🎵', cls: 'video' }, image: { emoji: '🖼️', cls: 'image' }, text: { emoji: '📝', cls: 'text' }, other: { emoji: '📦', cls: 'other' } };
  return map[cat] || map.other;
}

// ===== UI 渲染 =====
function renderTagBar() {
  const bar = document.getElementById('tag-bar');
  const clearBtn = document.getElementById('clear-tags');
  const expandBtn = document.getElementById('btn-expand-tags');
  const copyListBtn = document.getElementById('btn-copy-list');
  
  const tagSet = new Set();
  allFiles.forEach(f => f.tags.forEach(t => tagSet.add(t)));
  const tags = [...tagSet].sort();
  
  bar.innerHTML = '';
  const displayTags = (showAllTags || tags.length <= 10) ? tags : tags.slice(0, 9);
  
  displayTags.forEach(t => {
    const btn = document.createElement('button');
    btn.className = 'tag-btn' + (activeTags.has(t) ? ' active' : '');
    btn.textContent = t;
    btn.onclick = () => {
      if (activeTags.has(t)) activeTags.delete(t); else activeTags.add(t);
      renderTagBar(); triggerRender();
    };
    bar.appendChild(btn);
  });

  if (tags.length > 10) {
    expandBtn.classList.remove('hidden');
    expandBtn.textContent = showAllTags ? '收起标签' : '展开更多标签';
    expandBtn.onclick = () => { showAllTags = !showAllTags; sessionStorage.setItem('showAllTags', showAllTags); renderTagBar(); };
  } else {
    expandBtn.classList.add('hidden');
  }
  
  clearBtn.classList.toggle('hidden', activeTags.size === 0 && !isRecentOnly);
  copyListBtn.classList.toggle('hidden', activeTags.size === 0 && !isRecentOnly);
}

function renderExtFilter() {
  const sel = document.getElementById('ext-filter');
  const current = sel.value;
  const exts = [...new Set(allFiles.map(f => extOf(f.name)).filter(Boolean))].sort();
  sel.innerHTML = '<option value="">全部类型</option>';
  exts.forEach(e => {
    const opt = document.createElement('option'); opt.value = e; opt.textContent = e.toUpperCase(); sel.appendChild(opt);
  });
  sel.value = exts.includes(current) ? current : '';
}

function syncURL() {
  const params = new URLSearchParams();
  const q = document.getElementById('search').value.trim();
  if (q) params.set('q', q);
  if (activeTags.size > 0) params.set('tags', Array.from(activeTags).join(','));
  if (isRecentOnly) params.set('recent', '1');
  const newUrl = window.location.pathname + (params.toString() ? '?' + params.toString() : '');
  window.history.replaceState({}, '', newUrl);
}

function restoreFromURL() {
  const params = new URLSearchParams(window.location.search);
  if (params.has('q')) document.getElementById('search').value = params.get('q');
  if (params.has('tags')) params.get('tags').split(',').forEach(t => activeTags.add(t));
  if (params.get('recent') === '1') { isRecentOnly = true; document.getElementById('btn-recent').classList.add('active'); }
}

// 获取日期分组
function getDateGroup(timeMs) {
  const now = new Date();
  const d = new Date(timeMs);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.floor((today - target) / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return '今天';
  if (diffDays === 1) return '昨天';
  if (diffDays < 7) return '本周内';
  return '更早';
}

function renderGrid() {
  gridEl.innerHTML = '';
  filteredFiles = applyFilters();
  const sortMode = document.getElementById('sort').value;
  const isTimeSort = sortMode.startsWith('time');
  
  if (filteredFiles.length === 0) {
    gridEl.innerHTML = `
      <div class="empty-state">
        <svg viewBox="0 0 24 24"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
        <p>没有找到匹配的文件</p>
        <button onclick="clearAllFilters()">清除所有筛选条件</button>
      </div>`;
    return;
  }
  
  const svgPreview = `<svg viewBox="0 0 24 24"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>`;
  const svgCopy = `<svg viewBox="0 0 24 24"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>`;
  const svgDownload = `<svg viewBox="0 0 24 24"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>`;

  let currentGroup = '';

  filteredFiles.forEach((f, index) => {
    // 日期分组逻辑
    if (isTimeSort) {
      const groupName = getDateGroup(f.time);
      if (groupName !== currentGroup) {
        gridEl.insertAdjacentHTML('beforeend', `<div class="date-group-header">${groupName}</div>`);
        currentGroup = groupName;
      }
    }

    const cat = categoryOf(f.ext || extOf(f.name));
    const iconInfo = getIconInfo(cat);
    const card = document.createElement('div'); card.className = 'card';
    
    // 缩略图
    const thumb = document.createElement('div'); thumb.className = 'card-thumb';
    if (cat === 'image') {
      const icon = document.createElement('span'); icon.className = `type-icon ${iconInfo.cls}`; icon.textContent = iconInfo.emoji;
      thumb.appendChild(icon);
      thumb.onclick = (e) => {
        e.stopPropagation();
        thumb.innerHTML = '<div class="spinner"></div>';
        const img = document.createElement('img'); 
        img.src = f.url; 
        img.className = 'img-fade-in';
        img.loading = 'lazy'; 
        img.onload = () => { thumb.innerHTML = ''; thumb.appendChild(img); };
        img.onerror = () => { thumb.innerHTML = `<span class="type-icon ${iconInfo.cls}">${iconInfo.emoji}</span>`; };
      };
    } else {
      const icon = document.createElement('span'); icon.className = `type-icon ${iconInfo.cls}`; icon.textContent = iconInfo.emoji; 
      thumb.appendChild(icon); thumb.onclick = () => openPreview(index);
    }

    // 主体内容
    const body = document.createElement('div'); body.className = 'card-body';
    const nameEl = document.createElement('div'); nameEl.className = 'card-name'; nameEl.textContent = f.name; nameEl.title = f.name;
    
    const tagsEl = document.createElement('div'); tagsEl.className = 'card-tags';
    f.tags.forEach(t => { const s = document.createElement('span'); s.className = 'card-tag'; s.textContent = t; tagsEl.appendChild(s); });

    const meta = document.createElement('div'); meta.className = 'card-meta';
    
    // 点击触发信息面板
    const info = document.createElement('div'); info.className = 'card-info';
    info.innerHTML = `<span>📦 ${formatSize(f.size)}</span> <span>🕒 ${formatTime(f.time)}</span>`;
    info.onclick = () => openInfoModal(f, cat);
    
    const actions = document.createElement('div'); actions.className = 'card-actions';
    if (!NO_PREVIEW_EXT.includes(extOf(f.name))) {
      const pv = document.createElement('button'); pv.innerHTML = `${svgPreview} 预览`; 
      pv.onclick = () => openPreview(index); actions.appendChild(pv);
    }
    const cp = document.createElement('button'); cp.innerHTML = `${svgCopy} 复制`;
    cp.onclick = (e) => { 
      e.stopPropagation(); 
      const md = `[${f.name}](${f.url})`;
      navigator.clipboard.writeText(md).then(() => { cp.innerHTML = `${svgCopy} 已复制`; setTimeout(() => cp.innerHTML = `${svgCopy} 复制`, 2000); }); 
    }; 
    actions.appendChild(cp);
    const dl = document.createElement('a'); dl.href = f.url; dl.download = f.name; dl.innerHTML = `${svgDownload} 下载`;
    actions.appendChild(dl);

    meta.appendChild(info); meta.appendChild(actions);
    body.appendChild(nameEl); body.appendChild(tagsEl); body.appendChild(meta);
    card.appendChild(thumb); card.appendChild(body); gridEl.appendChild(card);
  });
}

function applyFilters() {
  const rawQ = document.getElementById('search').value.trim().toLowerCase();
  const qKeywords = rawQ.split(/\s+/).filter(k => k);
  const ext = document.getElementById('ext-filter').value;
  const sort = document.getElementById('sort').value;
  let list = allFiles.slice();
  
  if (qKeywords.length > 0) {
    list = list.filter(f => {
      const name = f.name.toLowerCase();
      return qKeywords.every(kw => name.includes(kw));
    });
  }
  if (ext) list = list.filter(f => extOf(f.name) === ext);
  if (activeTags.size > 0) list = list.filter(f => Array.from(activeTags).every(t => f.tags.includes(t)));
  if (isRecentOnly) {
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    list = list.filter(f => f.time >= sevenDaysAgo);
  }

  list.sort((a, b) => {
    if (sort === 'time-desc') return b.time - a.time;
    if (sort === 'time-asc') return a.time - b.time;
    if (sort === 'name-asc') return a.name.localeCompare(b.name);
    if (sort === 'name-desc') return b.name.localeCompare(a.name);
    if (sort === 'size-desc') return b.size - a.size;
    if (sort === 'size-asc') return a.size - b.size;
    return 0;
  });
  return list;
}

function triggerRender() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    renderGrid();
    syncURL();
  }, 300);
}

window.clearAllFilters = () => {
  document.getElementById('search').value = '';
  document.getElementById('ext-filter').value = '';
  activeTags.clear();
  isRecentOnly = false;
  document.getElementById('btn-recent').classList.remove('active');
  document.getElementById('btn-clear-search').classList.add('hidden');
  renderTagBar();
  triggerRender();
};

// ===== 信息面板弹窗 =====
const infoModal = document.getElementById('info-modal');
function openInfoModal(f, cat) {
  document.getElementById('modal-title').textContent = f.name;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(f.url)}`;
  document.getElementById('modal-body').innerHTML = `
    <div style="margin-bottom:8px;"><strong>路径：</strong>${f.path}</div>
    <div style="margin-bottom:8px;"><strong>分类：</strong>${f.tags.join(', ') || '无'}</div>
    <div style="margin-bottom:8px;"><strong>类型：</strong>${cat.toUpperCase()}</div>
    <div style="margin-bottom:8px;"><strong>大小：</strong>${formatSize(f.size)}</div>
    <div style="margin-bottom:8px;"><strong>时间：</strong>${formatTime(f.time)}</div>
    <div style="text-align:center; margin-top:16px;">
      <img src="${qrUrl}" alt="QR Code">
      <p style="font-size:12px;margin-top:4px;">扫码在手机上打开</p>
    </div>
  `;
  infoModal.classList.remove('hidden');
}
document.getElementById('modal-close').onclick = () => infoModal.classList.add('hidden');
infoModal.onclick = (e) => { if (e.target === infoModal) infoModal.classList.add('hidden'); };

// ===== 预览逻辑 =====
function resetPreviewState() {
  previewState = { scale: 1, rotate: 0, tx: 0, ty: 0, isImage: false, isDragging: false, startX: 0, startY: 0 };
  const img = document.querySelector('#preview-body img');
  if (img) img.style.transform = '';
}

function renderFilmstrip() {
  const strip = document.getElementById('filmstrip');
  const images = filteredFiles.filter(f => categoryOf(f.ext || extOf(f.name)) === 'image');
  
  if (images.length <= 1 || categoryOf(filteredFiles[previewIndex].ext || extOf(filteredFiles[previewIndex].name)) !== 'image') {
    strip.classList.add('hidden');
    return;
  }
  
  strip.classList.remove('hidden');
  strip.innerHTML = '';
  images.forEach(imgFile => {
    const idx = filteredFiles.findIndex(f => f.path === imgFile.path);
    const div = document.createElement('div');
    div.className = 'filmstrip-item' + (idx === previewIndex ? ' active' : '');
    div.innerHTML = `<img src="${imgFile.url}" loading="lazy">`;
    div.onclick = () => { if (idx !== previewIndex) openPreview(idx); };
    strip.appendChild(div);
  });
  
  // 滚动到当前激活项
  const activeItem = strip.querySelector('.filmstrip-item.active');
  if (activeItem) activeItem.scrollIntoView({ block: 'nearest', inline: 'center' });
}

function openPreview(index) {
  if (index < 0 || index >= filteredFiles.length) return;
  previewIndex = index;
  const f = filteredFiles[index];
  const cat = categoryOf(f.ext || extOf(f.name));
  
  const body = document.getElementById('preview-body');
  const title = document.getElementById('preview-title');
  const dl = document.getElementById('btn-download');
  const openNew = document.getElementById('btn-open-new');
  const rateSelect = document.getElementById('playback-rate');
  const fullscreenBtn = document.getElementById('btn-fullscreen');
  
  body.innerHTML = ''; 
  resetPreviewState();
  rateSelect.value = '1';
  rateSelect.classList.add('hidden');
  fullscreenBtn.classList.add('hidden');
  
  title.textContent = f.name; dl.href = f.url; dl.download = f.name; openNew.href = f.url;
  document.getElementById('preview').classList.remove('hidden');
  ['btn-zoom-in','btn-zoom-out','btn-rotate','btn-reset','btn-open-new'].forEach(id => document.getElementById(id).classList.add('hidden'));
  document.getElementById('btn-prev').style.visibility = index === 0 ? 'hidden' : 'visible';
  document.getElementById('btn-next').style.visibility = index === filteredFiles.length - 1 ? 'hidden' : 'visible';
  
  renderFilmstrip();

  if (cat === 'image') {
    previewState.isImage = true;
    ['btn-zoom-in','btn-zoom-out','btn-rotate','btn-reset'].forEach(id => document.getElementById(id).classList.remove('hidden'));
    const img = document.createElement('img'); img.src = f.url; img.alt = f.name; body.appendChild(img);
    img.ondblclick = () => {
      if (previewState.scale === 1) { previewState.scale = 2.5; } else { previewState.scale = 1; previewState.tx = 0; previewState.ty = 0; }
      updateImageTransform();
    };
    img.onmousedown = (e) => {
      previewState.isDragging = true;
      previewState.startX = e.clientX - previewState.tx;
      previewState.startY = e.clientY - previewState.ty;
      img.style.cursor = 'grabbing';
    };
    img.ondragstart = (e) => e.preventDefault(); // 防止拖拽选中
    window.onmousemove = (e) => {
      if (!previewState.isDragging) return;
      previewState.tx = e.clientX - previewState.startX;
      previewState.ty = e.clientY - previewState.startY;
      updateImageTransform();
    };
    window.onmouseup = () => { previewState.isDragging = false; const img = document.querySelector('#preview-body img'); if(img) img.style.cursor = 'grab'; };
    img.onwheel = (e) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      previewState.scale = Math.min(Math.max(previewState.scale * delta, 0.2), 10);
      updateImageTransform();
    };
  } else if (cat === 'video' || cat === 'audio') {
    rateSelect.classList.remove('hidden');
    let media;
    if (cat === 'video') {
      media = document.createElement('video'); media.src = f.url; media.controls = true; media.autoplay = true;
    } else {
      media = document.createElement('audio'); media.src = f.url; media.controls = true; media.autoplay = true;
    }
    body.appendChild(media);
    rateSelect.onchange = (e) => { media.playbackRate = parseFloat(e.target.value); };
  } else if (cat === 'pdf') {
    openNew.classList.remove('hidden');
    fullscreenBtn.classList.remove('hidden');
    const ifr = document.createElement('iframe'); ifr.src = f.url; ifr.title = f.name; ifr.id = 'pdf-frame'; body.appendChild(ifr);
    fullscreenBtn.onclick = () => {
      if (ifr.requestFullscreen) ifr.requestFullscreen();
      else if (ifr.webkitRequestFullscreen) ifr.webkitRequestFullscreen();
      else if (ifr.msRequestFullscreen) ifr.msRequestFullscreen();
    };
  } else if (cat === 'text') {
    if (f.size > 2 * 1024 * 1024) { body.innerHTML = '<div style="color:#fff;font-size:16px;">文件过大 (> 2MB)，请下载查看。</div>'; return; }
    const pre = document.createElement('pre'); pre.textContent = '加载中...'; body.appendChild(pre);
    fetch(f.url).then(res => res.text()).then(text => { pre.textContent = text; }).catch(e => { pre.textContent = '加载失败：' + e.message; });
  } else {
    body.innerHTML = '<div style="color:#fff;font-size:16px;">此类型不支持在线预览，请下载查看。</div>';
  }
}

function closePreview() {
  const body = document.getElementById('preview-body');
  body.innerHTML = ''; // 彻底清理停止媒体
  document.getElementById('filmstrip').classList.add('hidden');
  resetPreviewState();
  document.getElementById('preview').classList.add('hidden');
  previewIndex = -1;
}

function updateImageTransform() {
  const img = document.querySelector('#preview-body img');
  if (img) img.style.transform = `translate(${previewState.tx}px, ${previewState.ty}px) scale(${previewState.scale}) rotate(${previewState.rotate}deg)`;
}

function navigatePreview(step) {
  const newIndex = previewIndex + step;
  if (newIndex >= 0 && newIndex < filteredFiles.length) { openPreview(newIndex); }
}

// ===== 事件绑定 =====
document.getElementById('search').oninput = (e) => {
  const clearBtn = document.getElementById('btn-clear-search');
  if (e.target.value.length > 0) clearBtn.classList.remove('hidden');
  else clearBtn.classList.add('hidden');
  triggerRender();
};

document.getElementById('btn-clear-search').onclick = () => {
  document.getElementById('search').value = '';
  document.getElementById('btn-clear-search').classList.add('hidden');
  triggerRender();
};

document.getElementById('ext-filter').onchange = triggerRender;
document.getElementById('sort').onchange = triggerRender;

document.getElementById('btn-recent').onclick = () => {
  isRecentOnly = !isRecentOnly;
  document.getElementById('btn-recent').classList.toggle('active', isRecentOnly);
  triggerRender();
};

document.getElementById('clear-tags').onclick = window.clearAllFilters;

// 复制当前列表
document.getElementById('btn-copy-list').onclick = () => {
  if (filteredFiles.length === 0) return;
  const mdList = filteredFiles.map(f => `- [${f.name}](${f.url})`).join('\n');
  navigator.clipboard.writeText(mdList).then(() => {
    const btn = document.getElementById('btn-copy-list');
    const orig = btn.textContent;
    btn.textContent = '已复制!';
    setTimeout(() => btn.textContent = orig, 2000);
  });
};

document.getElementById('btn-close').onclick = closePreview;
document.getElementById('btn-prev').onclick = () => navigatePreview(-1);
document.getElementById('btn-next').onclick = () => navigatePreview(1);

document.getElementById('btn-zoom-in').onclick = () => { previewState.scale = Math.min(previewState.scale * 1.25, 10); updateImageTransform(); };
document.getElementById('btn-zoom-out').onclick = () => { previewState.scale = Math.max(previewState.scale / 1.25, 0.2); updateImageTransform(); };
document.getElementById('btn-rotate').onclick = () => { previewState.rotate = (previewState.rotate + 90) % 360; updateImageTransform(); };
document.getElementById('btn-reset').onclick = () => { previewState.scale = 1; previewState.rotate = 0; previewState.tx = 0; previewState.ty = 0; updateImageTransform(); };

document.addEventListener('keydown', e => {
  // 搜索快捷键
  if (e.key === '/' && document.activeElement !== document.getElementById('search') && document.getElementById('preview').classList.contains('hidden')) {
    e.preventDefault(); document.getElementById('search').focus();
  }
  if (document.getElementById('preview').classList.contains('hidden')) return;
  
  // 预览快捷键
  if (e.key === 'Escape') closePreview();
  
  const media = document.querySelector('#preview-body video, #preview-body audio');
  if (media) {
    // 音视频快捷键
    if (e.code === 'Space') {
      e.preventDefault();
      if (media.paused) media.play(); else media.pause();
    }
    if (e.key === 'ArrowLeft') { media.currentTime = Math.max(0, media.currentTime - 5); }
    if (e.key === 'ArrowRight') { media.currentTime = Math.min(media.duration || 0, media.currentTime + 5); }
  } else {
    // 图片切换快捷键
    if (e.key === 'ArrowLeft') navigatePreview(-1);
    if (e.key === 'ArrowRight') navigatePreview(1);
  }
  
  if (!previewState.isImage) return;
  if (e.key === '+' || e.key === '=') { previewState.scale = Math.min(previewState.scale * 1.25, 10); updateImageTransform(); }
  if (e.key === '-') { previewState.scale = Math.max(previewState.scale / 1.25, 0.2); updateImageTransform(); }
  if (e.key === 'r' || e.key === 'R') { previewState.rotate = (previewState.rotate + 90) % 360; updateImageTransform(); }
});

// 回到顶部
const backToTopBtn = document.getElementById('btn-back-top');
window.onscroll = () => {
  if (document.body.scrollTop > 300 || document.documentElement.scrollTop > 300) backToTopBtn.classList.add('show');
  else backToTopBtn.classList.remove('show');
};
backToTopBtn.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });

// ===== 启动 =====
async function init() {
  const status = document.getElementById('status');
  const skeleton = document.getElementById('skeleton-container');
  
  skeleton.classList.remove('hidden');
  gridEl.classList.add('hidden');
  restoreFromURL();

  try {
    const res = await fetch('answers-index.json?t=' + Date.now());
    if (!res.ok) throw new Error('未找到 answers-index.json。');
    const data = await res.json();
    
    allFiles = data.files.map(f => ({ ...f, url: CFG.pagesBase + encodePath(f.path) }));
    
    let docs = 0, imgs = 0, vids = 0;
    allFiles.forEach(f => {
      const cat = categoryOf(f.ext || extOf(f.name));
      if (cat === 'image') imgs++;
      else if (cat === 'video' || cat === 'audio') vids++;
      else docs++;
    });
    
    status.textContent = `共 ${allFiles.length} 个文件（文档 ${docs} | 图片 ${imgs} | 音视频 ${vids}）`;
    
    renderExtFilter(); 
    renderTagBar(); 
    renderGrid(); 
    
  } catch (e) {
    status.textContent = '加载失败：' + e.message;
    gridEl.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;color:#cf222e;">加载失败，请确认 <b>answers-index.json</b> 是否已生成。</div>';
  } finally {
    skeleton.classList.add('hidden');
    gridEl.classList.remove('hidden');
  }
}

init();

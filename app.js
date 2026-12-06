const CFG = {
  owner: 'computer-and-virus',
  repo: 'Website',
  branch: 'main',
  pagesBase: '',
  buildDate: '2026-12-01T00:00:00' // 设定你的建站时间，用于计算运行时长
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

// ===== 时间更新逻辑 =====
function updateTimeWidgets() {
  const now = new Date();
  const localTimeEl = document.getElementById('local-time');
  const uptimeEl = document.getElementById('uptime');
  
  // 本地时间 (YYYY/MM/DD HH:mm:ss)
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const date = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  localTimeEl.textContent = `🕒 ${year}/${month}/${date} ${hours}:${minutes}:${seconds}`;

  // 运行时间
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

// ===== 主题与视图 =====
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

const gridEl = document.getElementById('grid');
const viewToggle = document.getElementById('view-toggle');
let viewMode = localStorage.getItem('viewMode') || 'grid';
function applyViewMode() {
  gridEl.className = viewMode === 'grid' ? 'view-grid' : 'view-list';
  viewToggle.textContent = viewMode === 'grid' ? '🔲 列表' : '🔳 网格';
}
viewToggle.onclick = () => {
  viewMode = viewMode === 'grid' ? 'list' : 'grid';
  localStorage.setItem('viewMode', viewMode);
  applyViewMode();
};
applyViewMode();

// ===== 工具函数 =====
function extOf(name) { const i = name.lastIndexOf('.'); return i === -1 ? '' : name.slice(i + 1).toLowerCase(); }
function encodePath(path) { return path.split('/').map(encodeURIComponent).join('/'); }
function formatSize(bytes) { if (bytes < 1024) return bytes + ' B'; if (bytes < 1024*1024) return (bytes/1024).toFixed(1) + ' KB'; return (bytes/1024/1024).toFixed(1) + ' MB'; }
function formatTime(ms) { const d = new Date(ms); return d.toLocaleString('zh-CN', { year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' }); }
function categoryOf(ext) { if (IMAGE_EXT.includes(ext)) return 'image'; if (VIDEO_EXT.includes(ext)) return 'video'; if (AUDIO_EXT.includes(ext)) return 'audio'; if (PDF_EXT.includes(ext)) return 'pdf'; if (TEXT_EXT.includes(ext)) return 'text'; return 'other'; }

// 图标映射（彩色）
function getIconInfo(cat) {
  const map = {
    pdf: { emoji: '📄', cls: 'pdf' },
    video: { emoji: '🎬', cls: 'video' },
    audio: { emoji: '🎵', cls: 'video' }, // 音频共用紫色
    image: { emoji: '🖼️', cls: 'image' },
    text: { emoji: '📝', cls: 'text' },
    other: { emoji: '📦', cls: 'other' }
  };
  return map[cat] || map.other;
}

// ===== UI 渲染 =====
function renderTagBar() {
  const bar = document.getElementById('tag-bar');
  const clearBtn = document.getElementById('clear-tags');
  const expandBtn = document.getElementById('btn-expand-tags');
  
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
    expandBtn.onclick = () => { 
      showAllTags = !showAllTags; 
      sessionStorage.setItem('showAllTags', showAllTags);
      renderTagBar(); 
    };
  } else {
    expandBtn.classList.add('hidden');
  }
  
  clearBtn.classList.toggle('hidden', activeTags.size === 0 && !isRecentOnly);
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

function renderGrid() {
  gridEl.innerHTML = '';
  filteredFiles = applyFilters();
  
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

  filteredFiles.forEach((f, index) => {
    const cat = categoryOf(f.ext || extOf(f.name));
    const iconInfo = getIconInfo(cat);
    const card = document.createElement('div'); card.className = 'card';
    
    const thumb = document.createElement('div'); thumb.className = 'card-thumb';
    if (cat === 'image') {
      const icon = document.createElement('span'); icon.className = `type-icon ${iconInfo.cls}`; icon.textContent = iconInfo.emoji;
      thumb.appendChild(icon);
      thumb.onclick = (e) => {
        e.stopPropagation();
        const img = document.createElement('img'); img.src = f.url; img.loading = 'lazy'; thumb.innerHTML = ''; thumb.appendChild(img);
      };
    } else {
      const icon = document.createElement('span'); icon.className = `type-icon ${iconInfo.cls}`; icon.textContent = iconInfo.emoji; 
      thumb.appendChild(icon); thumb.onclick = () => openPreview(index);
    }

    const body = document.createElement('div'); body.className = 'card-body';
    const nameEl = document.createElement('div'); nameEl.className = 'card-name'; nameEl.textContent = f.name; nameEl.title = f.name;
    const tagsEl = document.createElement('div'); tagsEl.className = 'card-tags';
    f.tags.forEach(t => { const s = document.createElement('span'); s.className = 'card-tag'; s.textContent = t; tagsEl.appendChild(s); });

    const meta = document.createElement('div'); meta.className = 'card-meta';
    const info = document.createElement('div'); info.className = 'card-info';
    info.innerHTML = `<span>📦 ${formatSize(f.size)}</span> <span>🕒 ${formatTime(f.time)}</span>`;
    
    const actions = document.createElement('div'); actions.className = 'card-actions';
    if (!NO_PREVIEW_EXT.includes(extOf(f.name))) {
      const pv = document.createElement('button'); pv.innerHTML = `${svgPreview} 预览`; 
      pv.onclick = () => openPreview(index); actions.appendChild(pv);
    }
    const cp = document.createElement('button'); cp.innerHTML = `${svgCopy} 复制 Markdown`;
    cp.onclick = (e) => { 
      e.stopPropagation(); 
      const md = `[${f.name}](${f.url})`;
      navigator.clipboard.writeText(md).then(() => { 
        cp.innerHTML = `${svgCopy} 已复制!`; 
        setTimeout(() => cp.innerHTML = `${svgCopy} 复制 Markdown`, 2000); 
      }); 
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
  const q = document.getElementById('search').value.trim().toLowerCase();
  const ext = document.getElementById('ext-filter').value;
  const sort = document.getElementById('sort').value;
  let list = allFiles.slice();
  
  if (q) list = list.filter(f => f.name.toLowerCase().includes(q));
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

// ===== 预览逻辑 =====
function resetPreviewState() {
  previewState = { scale: 1, rotate: 0, tx: 0, ty: 0, isImage: false, isDragging: false, startX: 0, startY: 0 };
  const img = document.querySelector('#preview-body img');
  if (img) img.style.transform = '';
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
  
  body.innerHTML = ''; 
  resetPreviewState();
  rateSelect.value = '1'; // 重置倍速
  rateSelect.classList.add('hidden');
  
  title.textContent = f.name; dl.href = f.url; dl.download = f.name; openNew.href = f.url;
  document.getElementById('preview').classList.remove('hidden');
  ['btn-zoom-in','btn-zoom-out','btn-rotate','btn-reset','btn-open-new'].forEach(id => document.getElementById(id).classList.add('hidden'));
  document.getElementById('btn-prev').style.visibility = index === 0 ? 'hidden' : 'visible';
  document.getElementById('btn-next').style.visibility = index === filteredFiles.length - 1 ? 'hidden' : 'visible';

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
    // 绑定倍速事件
    rateSelect.onchange = (e) => { media.playbackRate = parseFloat(e.target.value); };
  } else if (cat === 'pdf') {
    openNew.classList.remove('hidden');
    const ifr = document.createElement('iframe'); ifr.src = f.url; ifr.title = f.name; body.appendChild(ifr);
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

document.getElementById('btn-close').onclick = closePreview;
document.getElementById('btn-prev').onclick = () => navigatePreview(-1);
document.getElementById('btn-next').onclick = () => navigatePreview(1);

document.getElementById('btn-zoom-in').onclick = () => { previewState.scale = Math.min(previewState.scale * 1.25, 10); updateImageTransform(); };
document.getElementById('btn-zoom-out').onclick = () => { previewState.scale = Math.max(previewState.scale / 1.25, 0.2); updateImageTransform(); };
document.getElementById('btn-rotate').onclick = () => { previewState.rotate = (previewState.rotate + 90) % 360; updateImageTransform(); };
document.getElementById('btn-reset').onclick = () => { previewState.scale = 1; previewState.rotate = 0; previewState.tx = 0; previewState.ty = 0; updateImageTransform(); };

document.addEventListener('keydown', e => {
  if (e.key === '/' && document.activeElement !== document.getElementById('search') && document.getElementById('preview').classList.contains('hidden')) {
    e.preventDefault(); document.getElementById('search').focus();
  }
  if (document.getElementById('preview').classList.contains('hidden')) return;
  
  if (e.key === 'Escape') closePreview();
  if (e.key === 'ArrowLeft') navigatePreview(-1);
  if (e.key === 'ArrowRight') navigatePreview(1);
  
  if (!previewState.isImage) return;
  if (e.key === '+' || e.key === '=') { previewState.scale = Math.min(previewState.scale * 1.25, 10); updateImageTransform(); }
  if (e.key === '-') { previewState.scale = Math.max(previewState.scale / 1.25, 0.2); updateImageTransform(); }
  if (e.key === 'r' || e.key === 'R') { previewState.rotate = (previewState.rotate + 90) % 360; updateImageTransform(); }
});

// 回到顶部按钮显隐
const backToTopBtn = document.getElementById('btn-back-top');
window.onscroll = () => {
  if (document.body.scrollTop > 300 || document.documentElement.scrollTop > 300) {
    backToTopBtn.classList.add('show');
  } else {
    backToTopBtn.classList.remove('show');
  }
};
backToTopBtn.onclick = () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

// ===== 启动 =====
async function init() {
  const status = document.getElementById('status');
  const skeleton = document.getElementById('skeleton-container');
  
  skeleton.classList.remove('hidden');
  gridEl.classList.add('hidden');
  restoreFromURL();

  try {
    const res = await fetch('answers-index.json?t=' + Date.now());
    if (!res.ok) throw new Error('未找到 answers-index.json，请确认 Actions 是否运行成功。');
    const data = await res.json();
    
    allFiles = data.files.map(f => ({ ...f, url: CFG.pagesBase + encodePath(f.path) }));
    
    // 统计数据类型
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

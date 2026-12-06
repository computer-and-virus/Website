const CFG = {
  owner: 'computer-and-virus',
  repo: 'Website',
  branch: 'main',
  pagesBase: ''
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
let showAllTags = false;
let previewIndex = -1;
let previewState = { scale: 1, rotate: 0, tx: 0, ty: 0, isImage: false, isDragging: false, startX: 0, startY: 0 };
let debounceTimer = null;

// ===== 初始化与主题 =====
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

// ===== 视图切换 =====
const gridEl = document.getElementById('grid');
const viewToggle = document.getElementById('view-toggle');
let viewMode = localStorage.getItem('viewMode') || 'grid';
function applyViewMode() {
  if (viewMode === 'grid') {
    gridEl.className = 'view-grid';
    viewToggle.textContent = '🔲 列表';
  } else {
    gridEl.className = 'view-list';
    viewToggle.textContent = '🔳 网格';
  }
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
function typeIcon(cat) { return { image:'🖼️', video:'🎬', audio:'🎵', pdf:'📄', text:'📝', other:'📦' }[cat] || '📦'; }
function categoryOf(ext) { if (IMAGE_EXT.includes(ext)) return 'image'; if (VIDEO_EXT.includes(ext)) return 'video'; if (AUDIO_EXT.includes(ext)) return 'audio'; if (PDF_EXT.includes(ext)) return 'pdf'; if (TEXT_EXT.includes(ext)) return 'text'; return 'other'; }

// ===== 渲染逻辑 =====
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
    expandBtn.onclick = () => { showAllTags = !showAllTags; renderTagBar(); };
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

// ===== URL 同步 =====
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

// ===== 渲染网格 =====
function renderGrid() {
  gridEl.innerHTML = '';
  filteredFiles = applyFilters();
  
  if (filteredFiles.length === 0) {
    gridEl.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:var(--gray-text);padding:40px">没有匹配的文件</div>';
    return;
  }
  
  // 使用 SVG 替换 emoji
  const svgPreview = `<svg viewBox="0 0 24 24"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>`;
  const svgCopy = `<svg viewBox="0 0 24 24"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>`;
  const svgDownload = `<svg viewBox="0 0 24 24"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>`;

  filteredFiles.forEach((f, index) => {
    const cat = categoryOf(f.ext || extOf(f.name));
    const card = document.createElement('div'); card.className = 'card';
    
    // 缩略图
    const thumb = document.createElement('div'); thumb.className = 'card-thumb';
    if (cat === 'image') {
      const icon = document.createElement('span'); icon.className = 'type-icon'; icon.textContent = '🖼️';
      thumb.appendChild(icon);
      thumb.onclick = (e) => {
        e.stopPropagation();
        const img = document.createElement('img'); img.src = f.url; img.loading = 'lazy'; thumb.innerHTML = ''; thumb.appendChild(img);
      };
    } else {
      const icon = document.createElement('span'); icon.className = 'type-icon'; icon.textContent = typeIcon(cat); thumb.appendChild(icon); thumb.onclick = () => openPreview(index);
    }

    // 主体内容
    const body = document.createElement('div'); body.className = 'card-body';
    
    // 标题
    const nameEl = document.createElement('div'); nameEl.className = 'card-name'; nameEl.textContent = f.name; nameEl.title = f.name;
    
    // 标签胶囊
    const tagsEl = document.createElement('div'); tagsEl.className = 'card-tags';
    f.tags.forEach(t => { const s = document.createElement('span'); s.className = 'card-tag'; s.textContent = t; tagsEl.appendChild(s); });

    // 底部信息与按钮
    const meta = document.createElement('div'); meta.className = 'card-meta';
    
    const info = document.createElement('div'); info.className = 'card-info';
    info.innerHTML = `<span>📦 ${formatSize(f.size)}</span> <span>🕒 ${formatTime(f.time)}</span>`;
    
    const actions = document.createElement('div'); actions.className = 'card-actions';
    
    // 预览按钮
    if (!NO_PREVIEW_EXT.includes(extOf(f.name))) {
      const pv = document.createElement('button'); pv.innerHTML = `${svgPreview} 预览`; 
      pv.onclick = () => openPreview(index); actions.appendChild(pv);
    }
    
    // 复制按钮
    const cp = document.createElement('button'); cp.innerHTML = `${svgCopy} 链接`;
    cp.onclick = (e) => { 
      e.stopPropagation(); 
      navigator.clipboard.writeText(f.url).then(() => { 
        cp.innerHTML = `${svgCopy} 已复制`; 
        setTimeout(() => cp.innerHTML = `${svgCopy} 链接`, 2000); 
      }); 
    }; 
    actions.appendChild(cp);
    
    // 下载按钮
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

// 防抖渲染
function triggerRender() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    renderGrid();
    syncURL();
  }, 300);
}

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
  
  // 彻底清理上一个节点（防止视频/音频重叠播放）
  body.innerHTML = ''; 
  resetPreviewState();
  
  title.textContent = f.name; dl.href = f.url; dl.download = f.name; openNew.href = f.url;
  document.getElementById('preview').classList.remove('hidden');
  ['btn-zoom-in','btn-zoom-out','btn-rotate','btn-reset','btn-open-new'].forEach(id => document.getElementById(id).classList.add('hidden'));
  document.getElementById('btn-prev').style.visibility = index === 0 ? 'hidden' : 'visible';
  document.getElementById('btn-next').style.visibility = index === filteredFiles.length - 1 ? 'hidden' : 'visible';

  if (cat === 'image') {
    previewState.isImage = true;
    ['btn-zoom-in','btn-zoom-out','btn-rotate','btn-reset'].forEach(id => document.getElementById(id).classList.remove('hidden'));
    const img = document.createElement('img'); img.src = f.url; img.alt = f.name; body.appendChild(img);
    
    // 双击放大/还原
    img.ondblclick = () => {
      if (previewState.scale === 1) { previewState.scale = 2.5; } else { previewState.scale = 1; previewState.tx = 0; previewState.ty = 0; }
      updateImageTransform();
    };
    // 拖拽平移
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
    // 滚轮缩放
    img.onwheel = (e) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      previewState.scale = Math.min(Math.max(previewState.scale * delta, 0.2), 10);
      updateImageTransform();
    };
  } else if (cat === 'video') {
    const v = document.createElement('video'); v.src = f.url; v.controls = true; v.autoplay = true; body.appendChild(v);
  } else if (cat === 'audio') {
    const a = document.createElement('audio'); a.src = f.url; a.controls = true; a.autoplay = true; body.appendChild(a);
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
  body.innerHTML = ''; // 暴力清理以停止媒体播放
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
document.getElementById('search').oninput = triggerRender;
document.getElementById('ext-filter').onchange = triggerRender;
document.getElementById('sort').onchange = triggerRender;

document.getElementById('btn-recent').onclick = () => {
  isRecentOnly = !isRecentOnly;
  document.getElementById('btn-recent').classList.toggle('active', isRecentOnly);
  triggerRender();
};

document.getElementById('clear-tags').onclick = () => {
  activeTags.clear(); isRecentOnly = false;
  document.getElementById('btn-recent').classList.remove('active');
  renderTagBar(); triggerRender();
};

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

// ===== 启动 =====
async function init() {
  const status = document.getElementById('status');
  const skeleton = document.getElementById('skeleton-container');
  
  skeleton.classList.remove('hidden');
  gridEl.classList.add('hidden');
  restoreFromURL(); // 从 URL 恢复状态

  try {
    const res = await fetch('answers-index.json?t=' + Date.now());
    if (!res.ok) throw new Error('未找到 answers-index.json，请确认 Actions 是否运行成功。');
    const data = await res.json();
    
    allFiles = data.files.map(f => ({ ...f, url: CFG.pagesBase + encodePath(f.path) }));
    status.textContent = `共 ${allFiles.length} 个文件`;
    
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

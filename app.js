const CFG = {
  owner: 'computer-and-virus',
  repo: 'Website',
  branch: 'main',
  pagesBase: '' // 留空自动推断
};

if (!CFG.pagesBase) CFG.pagesBase = `https://${CFG.owner}.github.io/${CFG.repo}/`;

const IMAGE_EXT = ['png','jpg','jpeg','gif','webp','svg','bmp','ico','avif'];
const VIDEO_EXT = ['mp4','webm','ogg','ogv'];
const AUDIO_EXT = ['mp3','wav','oga','m4a','flac'];
const PDF_EXT = ['pdf'];
const TEXT_EXT = ['txt','md','json','csv','html','htm','css','js','ts','xml','yaml','yml','log','ini','sh','py','java','c','cpp','h','rb','go','rs','sql'];
const NO_PREVIEW_EXT = ['doc','docx','xls','xlsx','ppt','pptx','zip','rar','7z','tar','gz','exe','bin','iso','dmg'];

let allFiles = [];
let activeTags = new Set();
let previewState = { scale: 1, rotate: 0, tx: 0, ty: 0, isImage: false, isDragging: false, startX: 0, startY: 0 };

// ===== 主题切换 =====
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
  const tagSet = new Set();
  allFiles.forEach(f => f.tags.forEach(t => tagSet.add(t)));
  const tags = [...tagSet].sort();
  bar.innerHTML = '';
  tags.forEach(t => {
    const btn = document.createElement('button');
    btn.className = 'tag-btn' + (activeTags.has(t) ? ' active' : '');
    btn.textContent = t;
    btn.onclick = () => {
      if (activeTags.has(t)) activeTags.delete(t); else activeTags.add(t);
      renderTagBar(); renderGrid();
    };
    bar.appendChild(btn);
  });
  clearBtn.classList.toggle('hidden', activeTags.size === 0);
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

function applyFilters() {
  const q = document.getElementById('search').value.trim().toLowerCase();
  const ext = document.getElementById('ext-filter').value;
  const sort = document.getElementById('sort').value;
  let list = allFiles.slice();
  
  if (q) list = list.filter(f => f.name.toLowerCase().includes(q));
  if (ext) list = list.filter(f => extOf(f.name) === ext);
  if (activeTags.size > 0) list = list.filter(f => Array.from(activeTags).every(t => f.tags.includes(t)));

  list.sort((a, b) => {
    if (sort === 'time-desc') return b.time - a.time;
    if (sort === 'time-asc') return a.time - b.time;
    if (sort === 'name-asc') return a.name.localeCompare(b.name);
    if (sort === 'name-desc') return b.name.localeCompare(a.name);
    if (sort === 'size-desc') return b.size - a.size;
    if (sort === 'size-asc') return a.size - b.size;
  });
  return list;
}

function renderGrid() {
  const grid = document.getElementById('grid');
  const list = applyFilters();
  grid.innerHTML = '';
  if (list.length === 0) { grid.innerHTML = '<div class="empty-hint" style="grid-column:1/-1;text-align:center;color:var(--gray-text);padding:40px">没有匹配的文件</div>'; return; }
  
  for (const f of list) {
    const cat = categoryOf(f.ext || extOf(f.name));
    const card = document.createElement('div'); card.className = 'card';
    
    const thumb = document.createElement('div'); thumb.className = 'card-thumb';
    if (cat === 'image') {
      const icon = document.createElement('span'); icon.className = 'type-icon'; icon.textContent = '🖼️';
      thumb.appendChild(icon);
      thumb.onclick = () => { const img = document.createElement('img'); img.src = f.url; img.loading = 'lazy'; thumb.innerHTML = ''; thumb.appendChild(img); };
    } else {
      const icon = document.createElement('span'); icon.className = 'type-icon'; icon.textContent = typeIcon(cat); thumb.appendChild(icon); thumb.onclick = () => openPreview(f, cat);
    }

    const body = document.createElement('div'); body.className = 'card-body';
    const nameEl = document.createElement('div'); nameEl.className = 'card-name'; nameEl.textContent = f.name;
    const tagsEl = document.createElement('div'); tagsEl.className = 'card-tags';
    f.tags.forEach(t => { const s = document.createElement('span'); s.className = 'card-tag'; s.textContent = t; tagsEl.appendChild(s); });

    const meta = document.createElement('div'); meta.className = 'card-meta';
    const info = document.createElement('div'); 
    info.innerHTML = `<span>${formatSize(f.size)}</span> <span class="card-time">${formatTime(f.time)}</span>`;
    
    const actions = document.createElement('div'); actions.className = 'card-actions';
    if (!NO_PREVIEW_EXT.includes(extOf(f.name))) {
      const pv = document.createElement('button'); pv.textContent = '预览'; pv.onclick = () => openPreview(f, cat); actions.appendChild(pv);
    }
    const cp = document.createElement('button'); cp.textContent = '复制链接'; 
    cp.onclick = () => { navigator.clipboard.writeText(f.url).then(() => { cp.textContent = '已复制!'; setTimeout(() => cp.textContent = '复制链接', 2000); }); }; 
    actions.appendChild(cp);
    
    const dl = document.createElement('a'); dl.href = f.url; dl.download = f.name; dl.textContent = '下载'; actions.appendChild(dl);

    meta.appendChild(info); meta.appendChild(actions);
    body.appendChild(nameEl); body.appendChild(tagsEl); body.appendChild(meta);
    card.appendChild(thumb); card.appendChild(body); grid.appendChild(card);
  }
}

// ===== 预览逻辑 =====
function resetPreviewState() {
  previewState = { scale: 1, rotate: 0, tx: 0, ty: 0, isImage: false, isDragging: false, startX: 0, startY: 0 };
  const img = document.querySelector('#preview-body img');
  if (img) img.style.transform = '';
}

async function openPreview(f, cat) {
  const body = document.getElementById('preview-body');
  const title = document.getElementById('preview-title');
  const dl = document.getElementById('btn-download');
  const openNew = document.getElementById('btn-open-new');
  
  body.innerHTML = ''; resetPreviewState();
  title.textContent = f.name; dl.href = f.url; dl.download = f.name; openNew.href = f.url;
  document.getElementById('preview').classList.remove('hidden');
  ['btn-zoom-in','btn-zoom-out','btn-rotate','btn-reset','btn-open-new'].forEach(id => document.getElementById(id).classList.add('hidden'));

  if (cat === 'image') {
    previewState.isImage = true;
    ['btn-zoom-in','btn-zoom-out','btn-rotate','btn-reset'].forEach(id => document.getElementById(id).classList.remove('hidden'));
    const img = document.createElement('img'); img.src = f.url; img.alt = f.name; body.appendChild(img);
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
  } else if (cat === 'video') {
    const v = document.createElement('video'); v.src = f.url; v.controls = true; body.appendChild(v);
  } else if (cat === 'audio') {
    const a = document.createElement('audio'); a.src = f.url; a.controls = true; body.appendChild(a);
  } else if (cat === 'pdf') {
    openNew.classList.remove('hidden');
    const ifr = document.createElement('iframe'); ifr.src = f.url; ifr.title = f.name; body.appendChild(ifr);
  } else if (cat === 'text') {
    if (f.size > 2 * 1024 * 1024) { body.innerHTML = '<div style="color:#fff;font-size:16px;">文件过大 (> 2MB)，请下载查看。</div>'; return; }
    const pre = document.createElement('pre'); pre.textContent = '加载中...'; body.appendChild(pre);
    try {
      const res = await fetch(f.url); const text = await res.text(); pre.textContent = text;
    } catch (e) { pre.textContent = '加载失败：' + e.message + '\n可直接下载查看。'; }
  } else {
    body.innerHTML = '<div style="color:#fff;font-size:16px;">此类型不支持在线预览，请下载查看。</div>';
  }
}

function closePreview() {
  document.getElementById('preview-body').innerHTML = '';
  resetPreviewState();
  document.getElementById('preview').classList.add('hidden');
}

function updateImageTransform() {
  const img = document.querySelector('#preview-body img');
  if (img) img.style.transform = `translate(${previewState.tx}px, ${previewState.ty}px) scale(${previewState.scale}) rotate(${previewState.rotate}deg)`;
}

// ===== 初始化 =====
async function init() {
  const loading = document.getElementById('loading');
  const status = document.getElementById('status');
  loading.classList.remove('hidden');
  try {
    const res = await fetch('answers-index.json?t=' + Date.now());
    if (!res.ok) throw new Error('未找到 answers-index.json，请确认 Actions 是否运行成功。');
    const data = await res.json();
    
    allFiles = data.files.map(f => ({ ...f, url: CFG.pagesBase + encodePath(f.path) }));
    status.textContent = `共 ${allFiles.length} 个文件`;
    renderExtFilter(); renderTagBar(); renderGrid();
  } catch (e) {
    status.textContent = '加载失败：' + e.message;
    document.getElementById('grid').innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;color:#cf222e;">加载失败，请确认 <b>answers-index.json</b> 是否已生成。</div>';
  } finally {
    loading.classList.add('hidden');
  }
}

// ===== 事件绑定 =====
document.getElementById('search').oninput = renderGrid;
document.getElementById('ext-filter').onchange = renderGrid;
document.getElementById('sort').onchange = renderGrid;
document.getElementById('clear-tags').onclick = () => { activeTags.clear(); renderTagBar(); renderGrid(); };
document.getElementById('btn-close').onclick = closePreview;
document.getElementById('btn-zoom-in').onclick = () => { previewState.scale = Math.min(previewState.scale * 1.25, 10); updateImageTransform(); };
document.getElementById('btn-zoom-out').onclick = () => { previewState.scale = Math.max(previewState.scale / 1.25, 0.2); updateImageTransform(); };
document.getElementById('btn-rotate').onclick = () => { previewState.rotate = (previewState.rotate + 90) % 360; updateImageTransform(); };
document.getElementById('btn-reset').onclick = () => { previewState.scale = 1; previewState.rotate = 0; previewState.tx = 0; previewState.ty = 0; updateImageTransform(); };

document.addEventListener('keydown', e => {
  if (e.key === '/' && document.activeElement !== document.getElementById('search')) {
    e.preventDefault(); document.getElementById('search').focus();
  }
  if (document.getElementById('preview').classList.contains('hidden')) return;
  if (e.key === 'Escape') closePreview();
  if (!previewState.isImage) return;
  if (e.key === '+' || e.key === '=') { previewState.scale = Math.min(previewState.scale * 1.25, 10); updateImageTransform(); }
  if (e.key === '-') { previewState.scale = Math.max(previewState.scale / 1.25, 0.2); updateImageTransform(); }
  if (e.key === 'r' || e.key === 'R') { previewState.rotate = (previewState.rotate + 90) % 360; updateImageTransform(); }
});

init();

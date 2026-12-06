// ===== 配置区：只改这里 =====
const CFG = {
  owner: 'computer-and-virus',
  repo: 'Website',
  branch: 'main',
  answersDir: 'answers',
  pagesBase: '' // 留空则自动推断为 https://<owner>.github.io/<repo>/
};
// ============================

if (!CFG.pagesBase) {
  CFG.pagesBase = `https://${CFG.owner}.github.io/${CFG.repo}/`;
}

const CACHE_KEY = `hw_files_${CFG.owner}_${CFG.repo}_${CFG.branch}`;
const IMAGE_EXT = ['png','jpg','jpeg','gif','webp','svg','bmp','ico','avif'];
const VIDEO_EXT = ['mp4','webm','ogg','ogv'];
const AUDIO_EXT = ['mp3','wav','oga','m4a','flac'];
const PDF_EXT = ['pdf'];
const TEXT_EXT = ['txt','md','json','csv','html','htm','css','js','ts','xml','yaml','yml','log','ini','sh','py','java','c','cpp','h','rb','go','rs','sql'];
const NO_PREVIEW_EXT = ['doc','docx','xls','xlsx','ppt','pptx','zip','rar','7z','tar','gz','exe','bin','iso','dmg'];

let allFiles = [];
let activeTags = new Set();

function extOf(name) {
  const i = name.lastIndexOf('.');
  return i === -1 ? '' : name.slice(i + 1).toLowerCase();
}

function encodePath(path) {
  return path.split('/').map(encodeURIComponent).join('/');
}

function rawToPagesUrl(path) {
  return CFG.pagesBase + encodePath(path);
}

async function fetchTree() {
  const cached = sessionStorage.getItem(CACHE_KEY);
  if (cached) {
    try { return JSON.parse(cached); } catch (e) { sessionStorage.removeItem(CACHE_KEY); }
  }
  const api = `https://api.github.com/repos/${CFG.owner}/${CFG.repo}/git/trees/${CFG.branch}?recursive=1`;
  const res = await fetch(api, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error('GitHub API HTTP ' + res.status + (res.status === 403 ? '（可能触发限流，请稍后重试）' : ''));
  const data = await res.json();
  sessionStorage.setItem(CACHE_KEY, JSON.stringify(data));
  return data;
}

function parseFiles(tree) {
  const prefix = CFG.answersDir + '/';
  return tree.tree
    .filter(n => n.type === 'blob' && n.path.startsWith(prefix))
    .map(n => {
      const rel = n.path.slice(prefix.length);
      const parts = rel.split('/');
      const name = parts.pop();
      const tags = parts;
      return {
        path: n.path,
        name,
        tags,
        size: n.size || 0,
        ext: extOf(name),
        url: rawToPagesUrl(n.path)
      };
    })
    .filter(f => !f.name.startsWith('.'));
}

function categoryOf(ext) {
  if (IMAGE_EXT.includes(ext)) return 'image';
  if (VIDEO_EXT.includes(ext)) return 'video';
  if (AUDIO_EXT.includes(ext)) return 'audio';
  if (PDF_EXT.includes(ext)) return 'pdf';
  if (TEXT_EXT.includes(ext)) return 'text';
  return 'other';
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

function renderTagBar() {
  const bar = document.getElementById('tag-bar');
  const tagSet = new Set();
  allFiles.forEach(f => f.tags.forEach(t => tagSet.add(t)));
  const tags = [...tagSet].sort();
  bar.innerHTML = '';
  if (tags.length === 0) return;
  tags.forEach(t => {
    const btn = document.createElement('button');
    btn.className = 'tag-btn' + (activeTags.has(t) ? ' active' : '');
    btn.textContent = t;
    btn.onclick = () => {
      if (activeTags.has(t)) activeTags.delete(t); else activeTags.add(t);
      renderTagBar();
      renderGrid();
    };
    bar.appendChild(btn);
  });
}

function renderExtFilter() {
  const sel = document.getElementById('ext-filter');
  const current = sel.value;
  const exts = [...new Set(allFiles.map(f => f.ext).filter(Boolean))].sort();
  sel.innerHTML = '<option value="">全部类型</option>';
  exts.forEach(e => {
    const opt = document.createElement('option');
    opt.value = e;
    opt.textContent = e.toUpperCase();
    sel.appendChild(opt);
  });
  sel.value = exts.includes(current) ? current : '';
}

function applyFilters() {
  const q = document.getElementById('search').value.trim().toLowerCase();
  const ext = document.getElementById('ext-filter').value;
  const sort = document.getElementById('sort').value;

  let list = allFiles.slice();
  if (q) list = list.filter(f => f.name.toLowerCase().includes(q));
  if (ext) list = list.filter(f => f.ext === ext);
  if (activeTags.size > 0) list = list.filter(f => Array.from(activeTags).every(t => f.tags.includes(t)));

  if (sort === 'name-asc') list.sort((a,b) => a.name.localeCompare(b.name));
  if (sort === 'name-desc') list.sort((a,b) => b.name.localeCompare(a.name));
  if (sort === 'size-desc') list.sort((a,b) => b.size - a.size);
  if (sort === 'size-asc') list.sort((a,b) => a.size - b.size);
  return list;
}

function typeIcon(cat) {
  return { image:'🖼', video:'🎬', audio:'🎵', pdf:'📄', text:'📝', other:'📦' }[cat] || '📦';
}

function renderGrid() {
  const grid = document.getElementById('grid');
  const list = applyFilters();
  grid.innerHTML = '';
  if (list.length === 0) {
    grid.innerHTML = '<div class="empty-hint">没有匹配的文件</div>';
    return;
  }
  for (const f of list) {
    const cat = categoryOf(f.ext);
    const card = document.createElement('div');
    card.className = 'card';

    const thumb = document.createElement('div');
    thumb.className = 'card-thumb';
    // 图片：默认只显示占位，点击后才加载缩略图
    if (cat === 'image') {
      const icon = document.createElement('span');
      icon.className = 'type-icon';
      icon.textContent = '🖼';
      thumb.appendChild(icon);
      thumb.onclick = () => {
        const img = document.createElement('img');
        img.src = f.url;
        img.alt = f.name;
        img.loading = 'lazy';
        thumb.innerHTML = '';
        thumb.appendChild(img);
      };
    } else {
      const icon = document.createElement('span');
      icon.className = 'type-icon';
      icon.textContent = typeIcon(cat);
      thumb.appendChild(icon);
      thumb.onclick = () => openPreview(f);
    }

    const body = document.createElement('div');
    body.className = 'card-body';

    const nameEl = document.createElement('div');
    nameEl.className = 'card-name';
    nameEl.textContent = f.name;

    const tagsEl = document.createElement('div');
    tagsEl.className = 'card-tags';
    f.tags.forEach(t => {
      const s = document.createElement('span');
      s.className = 'card-tag';
      s.textContent = t;
      tagsEl.appendChild(s);
    });

    const meta = document.createElement('div');
    meta.className = 'card-meta';
    const sizeEl = document.createElement('span');
    sizeEl.textContent = formatSize(f.size);
    const actions = document.createElement('div');
    actions.className = 'card-actions';

    if (!NO_PREVIEW_EXT.includes(f.ext)) {
      const pv = document.createElement('button');
      pv.textContent = '预览';
      pv.onclick = () => openPreview(f);
      actions.appendChild(pv);
    }
    const dl = document.createElement('a');
    dl.href = f.url;
    dl.download = f.name;
    dl.textContent = '下载';
    actions.appendChild(dl);

    meta.appendChild(sizeEl);
    meta.appendChild(actions);
    body.appendChild(nameEl);
    body.appendChild(tagsEl);
    body.appendChild(meta);
    card.appendChild(thumb);
    card.appendChild(body);
    grid.appendChild(card);
  }
}

// ===== 预览 =====
let previewState = { scale: 1, rotate: 0, isImage: false };

function resetPreviewState() {
  previewState = { scale: 1, rotate: 0, isImage: false };
  const body = document.getElementById('preview-body');
  const img = body.querySelector('img');
  if (img) img.style.transform = '';
}

async function openPreview(f) {
  const cat = categoryOf(f.ext);
  const body = document.getElementById('preview-body');
  const title = document.getElementById('preview-title');
  const dl = document.getElementById('btn-download');
  body.innerHTML = '';
  resetPreviewState();
  title.textContent = f.name;
  dl.href = f.url;
  dl.download = f.name;
  document.getElementById('preview').classList.remove('hidden');
  document.getElementById('btn-zoom-in').style.display = 'none';
  document.getElementById('btn-zoom-out').style.display = 'none';
  document.getElementById('btn-rotate').style.display = 'none';
  document.getElementById('btn-reset').style.display = 'none';

  if (cat === 'image') {
    previewState.isImage = true;
    ['btn-zoom-in','btn-zoom-out','btn-rotate','btn-reset'].forEach(id => document.getElementById(id).style.display = '');
    const img = document.createElement('img');
    img.src = f.url;
    img.alt = f.name;
    body.appendChild(img);
  } else if (cat === 'video') {
    const v = document.createElement('video');
    v.src = f.url;
    v.controls = true;
    v.autoplay = false;
    body.appendChild(v);
  } else if (cat === 'audio') {
    const a = document.createElement('audio');
    a.src = f.url;
    a.controls = true;
    body.appendChild(a);
  } else if (cat === 'pdf') {
    const ifr = document.createElement('iframe');
    ifr.src = f.url;
    ifr.title = f.name;
    body.appendChild(ifr);
  } else if (cat === 'text') {
    const pre = document.createElement('pre');
    pre.textContent = '加载中...';
    body.appendChild(pre);
    try {
      const res = await fetch(f.url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      pre.textContent = text;
    } catch (e) {
      pre.textContent = '加载失败：' + e.message + '\n可直接下载查看。';
    }
  } else {
    body.innerHTML = '<div style="color:#fff;text-align:center">此类型不支持在线预览，请下载查看。</div>';
  }
}

function closePreview() {
  const body = document.getElementById('preview-body');
  body.innerHTML = '';
  resetPreviewState();
  document.getElementById('preview').classList.add('hidden');
}

function updateImageTransform() {
  const img = document.querySelector('#preview-body img');
  if (!img) return;
  img.style.transform = `scale(${previewState.scale}) rotate(${previewState.rotate}deg)`;
}

// ===== 初始化 =====
async function init() {
  const status = document.getElementById('status');
  try {
    const tree = await fetchTree();
    allFiles = parseFiles(tree);
    status.textContent = `共 ${allFiles.length} 个文件`;
    renderExtFilter();
    renderTagBar();
    renderGrid();
  } catch (e) {
    status.textContent = '加载失败：' + e.message;
    document.getElementById('grid').innerHTML =
      '<div class="empty-hint">加载失败，请检查配置或稍后重试。<br><button onclick="location.reload()">重试</button></div>';
  }
}

document.getElementById('search').oninput = renderGrid;
document.getElementById('ext-filter').onchange = renderGrid;
document.getElementById('sort').onchange = renderGrid;
document.getElementById('btn-close').onclick = closePreview;
document.getElementById('btn-zoom-in').onclick = () => { previewState.scale = Math.min(previewState.scale * 1.25, 5); updateImageTransform(); };
document.getElementById('btn-zoom-out').onclick = () => { previewState.scale = Math.max(previewState.scale / 1.25, 0.2); updateImageTransform(); };
document.getElementById('btn-rotate').onclick = () => { previewState.rotate = (previewState.rotate + 90) % 360; updateImageTransform(); };
document.getElementById('btn-reset').onclick = () => { previewState.scale = 1; previewState.rotate = 0; updateImageTransform(); };

document.addEventListener('keydown', e => {
  if (document.getElementById('preview').classList.contains('hidden')) return;
  if (e.key === 'Escape') closePreview();
  if (!previewState.isImage) return;
  if (e.key === '+' || e.key === '=') { previewState.scale = Math.min(previewState.scale * 1.25, 5); updateImageTransform(); }
  if (e.key === '-') { previewState.scale = Math.max(previewState.scale / 1.25, 0.2); updateImageTransform(); }
  if (e.key === 'r' || e.key === 'R') { previewState.rotate = (previewState.rotate + 90) % 360; updateImageTransform(); }
});

init();

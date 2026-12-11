const galleries = new Map();
let photoIndex = 0;
let pendingUpload = false;
const photoTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const photoLimit = 12;
const lightbox = get('lightbox');
const upload = get('photo-files');
const status = get('photo-status');

function openPhotoDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('eepx-project-photos', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('galleries');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const database = openPhotoDatabase();
async function accessGallery(id, photos) {
  const db = await database;
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('galleries', photos ? 'readwrite' : 'readonly');
    const store = transaction.objectStore('galleries');
    const request = photos ? store.put(photos, id) : store.get(id);
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function refreshCover(project) {
  const photo = galleries.get(project.id)?.[0];
  for (const node of document.querySelectorAll('[data-cover="' + project.id + '"]')) setPhoto(node, project, photo);
}

async function pullPhotos() {
  try {
    await Promise.all(projects.map(async project => {
      const saved = await accessGallery(project.id) ?? [];
      galleries.set(project.id, saved.map(photo => ({ ...photo, url: URL.createObjectURL(photo.blob) })));
      refreshCover(project);
    }));
    refreshPhotos();
    upload.disabled = false;
  } catch {
    status.textContent = '当前浏览器无法保存照片，请用支持本地存储的 Chrome 或 Edge 打开。';
  }
}

function refreshPhotos() {
  const localPhotos = galleries.get(current.id) ?? [];
  const photos = visiblePhotos();
  const cover = get('project-cover');
  setPhoto(cover, current, photos[0]);
  const coverImage = cover.querySelector('img');
  if (photos.length && coverImage) {
    const button = document.createElement('button');
    button.className = 'cover-button';
    button.type = 'button';
    button.setAttribute('aria-label', '放大查看项目照片');
    button.append(coverImage);
    button.addEventListener('click', () => showPhoto(0));
    cover.append(button);
  }
  get('project-thumbs').replaceChildren(...photos.map((photo, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', photo.caption || ('查看照片 ' + (index + 1)));
    const image = document.createElement('img');
    image.src = photo.url;
    image.alt = '';
    button.append(image);
    button.addEventListener('click', () => showPhoto(index));
    return button;
  }));
  get('photo-fields').replaceChildren(...localPhotos.map((photo, index) => {
    const row = document.createElement('form');
    const label = document.createElement('label');
    label.textContent = '照片 ' + (index + 1) + ' 图注';
    const field = document.createElement('input');
    field.type = 'text';
    field.maxLength = 100;
    field.value = photo.caption;
    const button = document.createElement('button');
    button.textContent = '保存';
    label.append(field);
    row.append(label, button);
    const project = current;
    row.addEventListener('submit', async event => {
      event.preventDefault();
      if (pendingUpload) return;
      const revision = (galleries.get(project.id) ?? []).map(item => item.url === photo.url ? { ...item, caption: field.value.trim() } : item);
      await persistPhotos(project, revision, '已保存图注。');
    });
    return row;
  }));
}

function visiblePhotos() {
  const local = galleries.get(current.id) ?? [];
  return local.length ? local : (current.photos ?? []);
}

async function refreshPublishedGallery(project) {
  if (document.documentElement.dataset.catalogSource !== 'nas' || project.id === 'hangzhou') return;
  const photos = await loadPublishedGallery(project.id);
  if (!photos.length || project.photos === photos) return;
  project.photos = photos;
  refreshCover(project);
  if (current.id === project.id) refreshPhotos();
}

async function persistPhotos(project, revision, message) {
  pendingUpload = true;
  upload.disabled = true;
  try {
    await accessGallery(project.id, revision.map(({ blob, caption }) => ({ blob, caption })));
    galleries.set(project.id, revision);
    refreshCover(project);
    if (current.id === project.id) {
      refreshPhotos();
      status.textContent = message;
    }
    return true;
  } catch {
    status.textContent = '照片保存失败，请检查浏览器存储空间后重试。';
    return false;
  } finally {
    pendingUpload = false;
    upload.disabled = false;
  }
}

upload.addEventListener('change', async () => {
  const project = current;
  const existing = galleries.get(project.id) ?? [];
  const files = Array.from(upload.files);
  upload.value = '';
  if (!files.length || pendingUpload) return;
  if (files.some(file => !photoTypes.has(file.type) || !file.size || file.size > 15 * 1024 * 1024)) {
    status.textContent = '请选择 JPG、PNG 或 WebP，单张不超过 15 MB。';
    return;
  }
  if (files.length + existing.length > photoLimit) {
    status.textContent = '每个项目最多 12 张照片。';
    return;
  }
  const additions = files.map(blob => ({ blob, caption: '', url: URL.createObjectURL(blob) }));
  if (!await persistPhotos(project, [...existing, ...additions], '已导入 ' + additions.length + ' 张实景照片。')) {
    for (const photo of additions) URL.revokeObjectURL(photo.url);
  }
});

function showPhoto(index) {
  const photos = visiblePhotos();
  if (!photos.length) return;
  photoIndex = (index + photos.length) % photos.length;
  const photo = photos[photoIndex];
  get('lightbox-image').src = photo.url;
  get('lightbox-image').alt = photo.caption || current.name + '实景';
  get('lightbox-caption').textContent = (photoIndex + 1) + ' / ' + photos.length + (photo.caption ? '　' + photo.caption : '');
  get('photo-back').disabled = photos.length < 2;
  get('photo-next').disabled = photos.length < 2;
  if (!lightbox.open) lightbox.showModal();
}

get('photo-back').addEventListener('click', () => showPhoto(photoIndex - 1));
get('photo-next').addEventListener('click', () => showPhoto(photoIndex + 1));
document.addEventListener('projectchange', () => {
  status.textContent = '';
  refreshPhotos();
  refreshPublishedGallery(current);
});
document.getElementById('case-list').addEventListener('galleryrender', () => projects.forEach(refreshCover));
upload.disabled = true;
refreshPhotos();
pullPhotos();

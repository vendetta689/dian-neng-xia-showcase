const lightbox = get('lightbox');
let photoIndex = 0;

function showPhoto(index) {
  const photos = current.photos ?? [];
  if (!photos.length) return;
  photoIndex = (index + photos.length) % photos.length;
  const photo = photos[photoIndex];
  get('lightbox-image').src = photo.url;
  get('lightbox-image').alt = photo.alt || photo.caption || current.name;
  get('lightbox-caption').textContent = photo.caption || (photoIndex + 1) + ' / ' + photos.length;
  get('photo-back').disabled = photos.length < 2;
  get('photo-next').disabled = photos.length < 2;
  if (!lightbox.open) lightbox.showModal();
}

function refreshPhotos() {
  const photos = current.photos ?? [];
  const cover = get('project-cover');
  setPhoto(cover, current);
  const coverImage = cover.querySelector('img');
  if (coverImage) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'cover-button';
    button.setAttribute('aria-label', '放大查看项目照片');
    button.append(coverImage);
    button.addEventListener('click', () => showPhoto(0));
    cover.append(button);
  }
  get('project-thumbs').replaceChildren(...photos.map((photo, index) => {
    const button = document.createElement('button');
    const image = document.createElement('img');
    button.type = 'button';
    button.setAttribute('aria-label', photo.caption || '查看照片 ' + (index + 1));
    image.src = photo.url;
    image.alt = '';
    button.append(image);
    button.addEventListener('click', () => showPhoto(index));
    return button;
  }));
}

async function refreshPublishedGallery(project) {
  if (document.documentElement.dataset.catalogSource !== 'nas' || project.id === 'hangzhou') return;
  const photos = await loadPublishedGallery(project.id);
  if (!photos.length || project.photos === photos) return;
  project.photos = photos;
  for (const tile of document.querySelectorAll('[data-cover]')) {
    if (tile.dataset.cover === project.id) setPhoto(tile, project);
  }
  if (current.id === project.id) refreshPhotos();
}

get('photo-back').addEventListener('click', () => showPhoto(photoIndex - 1));
get('photo-next').addEventListener('click', () => showPhoto(photoIndex + 1));
document.addEventListener('projectchange', () => {
  refreshPhotos();
  refreshPublishedGallery(current);
});
refreshPhotos();
refreshPublishedGallery(current);

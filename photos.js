const lightbox = get('lightbox');
const projectsById = new Map(projects.map(project => [project.id, project]));
const observedCovers = new Set();
const visibleCovers = new Set();
const coverRequests = new Map();
let photoIndex = 0;

const coverObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting && target.isConnected) {
      visibleCovers.add(target);
      refreshPublishedGallery(projectsById.get(target.dataset.cover));
    } else {
      visibleCovers.delete(target);
    }
  }
}, { rootMargin: '180px 0px' }) : null;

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

function refreshPublishedGallery(project, refresh = false) {
  if (!project || coverRequests.has(project.id)) return;
  coverRequests.set(project.id, loadPublishedCase(project.id, { refresh }).then(published => {
    if (!published) return;
    const previous = project.photos ?? [];
    const photos = published.photos;
    if (photos.length === previous.length && photos.every((photo, index) =>
      photo.url === previous[index].url && photo.caption === previous[index].caption)) return;
    project.photos = photos;
    for (const tile of observedCovers) {
      if (tile.isConnected && tile.dataset.cover === project.id) setPhoto(tile, project);
    }
    if (current.id === project.id) refreshPhotos();
  }).finally(() => coverRequests.delete(project.id)));
}

function observeProjectCovers(root) {
  for (const tile of observedCovers) {
    if (tile.isConnected) continue;
    coverObserver?.unobserve(tile);
    observedCovers.delete(tile);
    visibleCovers.delete(tile);
  }
  for (const tile of root.querySelectorAll('[data-cover]')) {
    if (observedCovers.has(tile)) continue;
    observedCovers.add(tile);
    if (coverObserver) coverObserver.observe(tile);
    else {
      visibleCovers.add(tile);
      refreshPublishedGallery(projectsById.get(tile.dataset.cover));
    }
  }
}

function refreshVisibleCovers() {
  const ids = new Set(current ? [current.id] : []);
  for (const tile of visibleCovers) if (tile.isConnected) ids.add(tile.dataset.cover);
  for (const id of ids) refreshPublishedGallery(projectsById.get(id), true);
}

get('photo-back').addEventListener('click', () => showPhoto(photoIndex - 1));
get('photo-next').addEventListener('click', () => showPhoto(photoIndex + 1));
document.addEventListener('projectchange', () => {
  refreshPhotos();
  refreshPublishedGallery(current);
});
const caseList = get('case-list');
caseList.addEventListener('galleryrender', () => observeProjectCovers(caseList));
observeProjectCovers(caseList);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshVisibleCovers();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) refreshVisibleCovers();
});
if (current) {
  refreshPhotos();
  refreshPublishedGallery(current);
}

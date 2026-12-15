const viewer = document.querySelector('#photo-viewer');
let selectedPhoto = 0;

if (document.documentElement.dataset.catalogSource === 'nas') {
  if (!isHangzhouPublished) location.replace('project.html?id=hangzhou');
  loadPublishedCase('hangzhou').then(project => {
    showPublishedFacts(project);
    const info = project?.details;
    if (info?.name) {
      document.querySelector('#case-title').textContent = info.name;
      document.title = info.name + '｜电能侠';
    }
    if (info?.address) document.querySelector('.key-facts dd').textContent = info.address;
    const descriptions = document.querySelectorAll('#operations .project-facts dd');
    ['land','partners','uses'].forEach((key,i) => {
      if (info?.[key] && descriptions[i]) descriptions[i].textContent = info[key];
    });
    if (project?.video) mountCaseVideo(document.querySelector('#main-photo'), project.video,
      jiuhePhotos[0], '九和路电动出行服务区');
  });
}

if (jiuhePhotos.length === 0) {
  for (const id of ['layout-photos', 'day-photos', 'night-photos']) document.getElementById(id).hidden = true;
}

function showPhoto(index) {
  selectedPhoto = (index + jiuhePhotos.length) % jiuhePhotos.length;
  const photo = jiuhePhotos[selectedPhoto];
  const image = document.querySelector('#viewer-image');
  image.src = photo.url;
  image.alt = photo.alt;
  document.querySelector('#viewer-label').textContent = photo.caption;
  document.querySelector('#photo-position').textContent = (selectedPhoto + 1) + ' / ' + jiuhePhotos.length;
  if (!viewer.open) viewer.showModal();
}

for (const [index, photo] of jiuhePhotos.entries()) {
  const figure = document.createElement('figure');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'photo-trigger';
  button.setAttribute('aria-label', '放大查看：' + photo.caption);
  const image = document.createElement('img');
  image.src = photo.url;
  image.alt = photo.alt;
  image.width = 1600;
  image.height = 900;
  image.loading = index === 0 ? 'eager' : 'lazy';
  image.fetchPriority = index === 0 ? 'high' : 'auto';
  const caption = document.createElement('figcaption');
  caption.textContent = photo.caption;
  button.append(image);
  button.addEventListener('click', () => showPhoto(index));
  figure.append(button, caption);
  const target = ['#main-photo', '#layout-photos', '#day-photos'][index] ?? '#night-photos';
  document.querySelector(target).append(figure);
}

document.querySelector('#viewer-prev').addEventListener('click', () => showPhoto(selectedPhoto - 1));
document.querySelector('#viewer-next').addEventListener('click', () => showPhoto(selectedPhoto + 1));
viewer.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  showPhoto(selectedPhoto + (event.key === 'ArrowLeft' ? -1 : 1));
});

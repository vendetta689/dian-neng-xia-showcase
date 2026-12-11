const find = id => document.getElementById(id);

function appendFact(listId, name, value) {
  if (!value) return;
  const row = document.createElement('div');
  const term = document.createElement('dt');
  const content = document.createElement('dd');
  term.textContent = name;
  content.textContent = value;
  row.append(term, content);
  find(listId).append(row);
}

function appendLink(id, url) {
  if (!url || !/^https?:\/\//i.test(url)) return;
  const link = find(id);
  link.href = url;
  link.hidden = false;
}

async function showCase() {
  const id = new URLSearchParams(location.search).get('id');
  const project = projects.find(item => item.id === id);
  if (!project) {
    find('case-title').textContent = '未找到场站';
    find('facts').hidden = true;
    return;
  }
  document.title = project.name + '｜电能侠';
  find('case-title').textContent = project.name;
  find('case-location').textContent = project.province + ' · ' + project.city;
  find('case-intro').textContent = project.intro;
  appendFact('case-facts', '地址', project.address);
  appendFact('case-facts', '项目状态', project.status);
  for (const [value, name] of project.metrics) appendFact('case-facts', name, value);
  appendFact('case-operations', '场地取得', project.land);
  appendFact('case-operations', '合作与运营', project.partners);
  appendFact('case-operations', '业态组合', project.uses.join('、'));
  appendFact('case-operations', '服务价值', project.value);
  appendLink('case-source', project.source === project.mapSource ? '' : project.source);
  appendLink('case-map', project.mapSource);

  const published = document.documentElement.dataset.catalogSource === 'nas'
    ? await loadPublishedGallery(project.id) : [];
  const photos = published.length ? published : (project.photos ?? []);
  if (!photos.length) return;
  const viewer = find('photo-viewer');
  let selected = 0;
  function openPhoto(index) {
    selected = (index + photos.length) % photos.length;
    const photo = photos[selected];
    find('viewer-image').src = photo.url;
    find('viewer-image').alt = photo.alt || photo.caption || project.name;
    find('viewer-label').textContent = photo.caption;
    find('photo-position').textContent = (selected + 1) + ' / ' + photos.length;
    if (!viewer.open) viewer.showModal();
  }
  find('viewer-prev').disabled = photos.length < 2;
  find('viewer-next').disabled = photos.length < 2;
  find('viewer-prev').addEventListener('click', () => openPhoto(selected - 1));
  find('viewer-next').addEventListener('click', () => openPhoto(selected + 1));
  for (const [index, photo] of photos.entries()) {
    const figure = document.createElement('figure');
    const button = document.createElement('button');
    const image = document.createElement('img');
    const caption = document.createElement('figcaption');
    button.type = 'button';
    button.className = 'photo-trigger';
    image.src = photo.url;
    image.alt = photo.alt || photo.caption || project.name + '现场照片';
    image.loading = index ? 'lazy' : 'eager';
    caption.textContent = photo.caption;
    button.addEventListener('click', () => openPhoto(index));
    button.append(image);
    figure.append(button, caption);
    find(index ? 'case-gallery' : 'main-photo').append(figure);
  }
  find('main-photo').hidden = false;
}

showCase().catch(console.error);

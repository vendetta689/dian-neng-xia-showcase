const get = (id) => document.getElementById(id);
const provinceSelect = get('province');
const citySelect = get('city');
const stageSelect = get('stage-filter');
if (!projects.some(project => project.stage === 'unknown')) stageSelect.querySelector('[value=unknown]')?.remove();
let current = projects[0];
provinceSelect.add(new Option('全部省份', 'all'));
for (const name of new Set(projects.map(project => project.province))) provinceSelect.add(new Option(name, name));
provinceSelect.addEventListener('change', () => {
  refreshCities();
  renderGallery();
});
citySelect.addEventListener('change', renderGallery);
stageSelect.addEventListener('change', renderGallery);

function choose(project) {
  current = project;
  get('project-location').textContent = project.address.includes(project.city) ? project.address : project.city + ' · ' + project.address;
  get('project-name').textContent = project.name;
  get('project-status').replaceChildren(makeStageTag(project), (project.status === stageLabels[project.stage] ? '' : ' · ' + project.status) +
    ' · ' + (project.precise ? '站点坐标' : '城市级示意'));
  get('project-intro').textContent = project.intro;
  get('project-land').textContent = project.land;
  get('project-partners').textContent = project.partners;
  get('project-value').textContent = project.value;
  get('project-uses').replaceChildren(...project.uses.map(use => {
    const tag = document.createElement('span');
    tag.textContent = use;
    return tag;
  }));
  if (!project.uses.length) get('project-uses').textContent = '配套业态待补充。';
  get('project-metrics').replaceChildren(...project.metrics.map(([number, label]) => {
    const metric = document.createElement('div');
    const value = document.createElement('strong');
    const caption = document.createElement('span');
    value.textContent = number;
    caption.textContent = label;
    metric.append(value, caption);
    return metric;
  }));
  get('project-details').href = project.detailUrl;
  const source = get('project-source');
  source.href = project.source || '#project';
  source.hidden = !project.source || project.source === project.mapSource;
  const locationLink = get('project-location-link');
  locationLink.hidden = !project.precise && project.id.endsWith('-pending');
  locationLink.href = project.mapSource || 'https://uri.amap.com/search?' + new URLSearchParams({
    keyword: project.name, city: project.city, callnative: '0',
  });
  document.dispatchEvent(new Event('projectchange'));
}

function refreshCities() {
  const local = projects.filter(project => provinceSelect.value === 'all' || project.province === provinceSelect.value);
  const cities = new Map(local.map(project => [project.cityCode, project.city]));
  citySelect.replaceChildren(new Option('全部市区', 'all'), ...Array.from(cities, ([code, name]) => new Option(name, code)));
}

function filterProjects() {
  return projects.filter(project =>
    (provinceSelect.value === 'all' || provinceSelect.value === project.province) &&
    (citySelect.value === 'all' || Number(citySelect.value) === project.cityCode) &&
    (stageSelect.value === 'all' || stageSelect.value === project.stage)
  );
}

function renderGallery() {
  const gallery = get('case-list');
  const results = filterProjects();
  gallery.replaceChildren(...results.map(makeCaseButton));
  get('result-count').textContent = results.length + ' 个场站';
  get('coverage-summary').textContent =
    new Set(results.map(project => project.provinceCode)).size + ' 个省级区域 · ' +
    new Set(results.map(project => project.cityCode)).size + ' 个市区';
  get('project').hidden = !results.length;
  if (results.length && !results.includes(current)) choose(results[0]);
  gallery.dispatchEvent(new Event('galleryrender'));
}

function makeCaseButton(project) {
  const link = document.createElement('a');
  link.href = project.detailUrl;
  link.className = 'case-link';
  link.dataset.project = project.id;
  const picture = document.createElement('div');
  picture.className = 'case-media';
  picture.dataset.cover = project.id;
  setPhoto(picture, project);
  const place = document.createElement('small');
  const name = document.createElement('strong');
  place.append(project.province + ' · ' + project.city + ' ', makeStageTag(project));
  name.textContent = project.name;
  link.append(picture, name, place);
  return link;
}

function makeStageTag(project) {
  const tag = document.createElement('span');
  tag.className = 'stage-tag';
  tag.dataset.stage = project.stage;
  tag.textContent = stageLabels[project.stage];
  return tag;
}

function openProject(project) {
  choose(project);
  if (location.hash !== '#project') history.pushState(null, '', '#project');
  get('project').scrollIntoView();
  get('project-name').focus({preventScroll: true});
}

function setPhoto(target, project, photo = project.photos?.[0]) {
  target.replaceChildren();
  if (photo) {
    const img = document.createElement('img');
    img.src = photo.url;
    img.alt = target.classList.contains('atlas-thumb') ? '' : (photo.alt || photo.caption || project.name + '现场照片');
    if (target.matches('.atlas-thumb, .case-media')) img.loading = 'lazy';
    img.addEventListener('error', () => img.remove(), { once: true });
    target.append(img);
  }
}

refreshCities();
renderGallery();
if (current) choose(current);
else get('project').hidden = true;

const models = [
  {
    name: '公园配套', goal: '结合公园既有停车空间，兼顾游园停车、日常补能和便民休憩。',
    uses: ['目的地充电', '便民休憩', '轻餐饮配套'],
    owners: [
      ['公园管理单位', '在有权管理的停车区域内，按程序取得配套使用权。', '配套服务委托', '管理方明确开放时间、景观和公共服务要求，电能侠负责设施建设与运营。'],
      ['文旅运营企业', '按协议使用现有配套停车位及服务空间。', '场地合作运营', '文旅运营方统筹游客服务，电能侠配置补能设施并负责运营维护。'],
    ],
  },
  {
    name: '地铁接驳', goal: '在换乘停车区补充充电服务，结合通勤停留时长配置充电能力。',
    uses: ['P+R 换乘停车', '通勤补能', '便民服务'],
    owners: [
      ['轨道交通运营方', '在权属明确的站外换乘停车区域取得协议使用权。', '站城配套合作', '轨道交通运营方协调站外衔接和客流动线，电能侠承担设备投入与运维。'],
      ['换乘停车场运营方', '按协议租用部分存量停车位。', '车位租赁与运营协同', '停车方管理停车秩序和进出场，电能侠负责设备运营及补能服务。'],
    ],
  },
  {
    name: '存量停车场提质', goal: '把存量车位改造成兼顾停车、快充和便民服务的公共空间。',
    uses: ['公共停车', '快充补能', '自助洗车', '司机休息'],
    owners: [
      ['城投或停车平台', '经约定程序取得部分车位的配套经营或使用权。', '存量资产联合提质', '平台明确车位比例和服务要求，电能侠承担约定的改造投入与后续运营。'],
      ['商业物业业主', '按使用期限租用场内适配车位。', '租赁改造与商业联动', '物业方负责停车管理和商业活动衔接，电能侠建设并运维补能设施。'],
    ],
  },
];
const owner = get('owner');
let modelIndex = 0;
models.forEach((model, index) => {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = 'scenario';
  input.value = index;
  input.checked = index === 0;
  const text = document.createElement('span');
  text.textContent = model.name;
  input.addEventListener('change', () => selectModel(index));
  label.append(input, text);
  get('scenarios').append(label);
});
owner.addEventListener('change', renderModel);

function selectModel(index) {
  modelIndex = index;
  owner.replaceChildren(...models[index].owners.map(([name], position) => new Option(name, position)));
  renderModel();
}

function renderModel() {
  const model = models[modelIndex];
  const [, land, mode, roles] = model.owners[Number(owner.value)];
  get('model-title').textContent = model.name;
  get('model-goal').textContent = model.goal;
  get('model-land').textContent = land;
  get('model-mode').textContent = mode;
  get('model-roles').textContent = roles;
  get('model-uses').replaceChildren(...model.uses.map(use => {
    const tag = document.createElement('span');
    tag.textContent = use;
    return tag;
  }));
}

selectModel(0);

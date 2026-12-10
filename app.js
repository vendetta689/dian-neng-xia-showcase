const featuredCases = [
  {
    id: 'hangzhou', province: '浙江', city: '杭州', district: '上城区', map: [120.21,30.28], address: '上城区九和路',
    name: '九和路电动出行服务区',
    intro: '城市综合补能场景。把多品牌超充、换电与光伏、储能、司机驿站布置在同一场地。',
    metrics: [['113', '充电车位'], ['782.19 kW', '分布式光伏'], ['8,352 kWh', '储能容量']],
    land: '具体场地取得方式待企业资料补充。',
    partners: '杭州充动数字能源有限公司投资建设运营，多家充电与换电品牌进驻。',
    uses: ['光伏发电', '储能调节', '品牌超充', '换电', '工会驿站'],
    value: '同站提供多品牌补能选择，配套驿站向司机和骑手提供休憩服务。',
    source: 'https://ori.hangzhou.com.cn/ornews/content/2026-08/24/content_9288358.htm',
    detailUrl: 'jiuhe-road.html', photos: jiuhePhotos,
  },
  {
    id: 'changzhou', province: '江苏', city: '常州', district: '武进区', map: [119.94,31.70], address: '武进区凤凰谷新能源广场',
    name: '武进凤凰谷光充站',
    intro: '新能源广场补能场景。光伏车棚覆盖充电与休息区域，结合展车互动和咖啡休憩。',
    metrics: [['37', '充电桩'], ['65', '充电枪'], ['425.64 kW', '光伏装机']],
    land: '场站位于凤凰谷新能源广场，具体场地取得方式待企业资料补充。',
    partners: '苏文电能打造场站，理想充电网络与场站达成战略合作。',
    uses: ['光伏发电', '电池储能', '充电', '换电', '电池检测', '展车互动', '咖啡休憩'],
    value: '将车主补能、车辆展示和休憩服务有机布置在同一站点。',
    source: 'https://www.wjyanghu.com/yhw/hotspot/wjxw/2024-12-18/151818.html',
  },
  {
    id: 'yancheng', province: '江苏', city: '盐城', district: '大丰区', map: [120.45,33.20], address: '大丰区常新路东侧、健康路北侧',
    name: '大丰光储充综合能源站',
    intro: '公共停车与能源补给结合的场景。场站同时配置充电车位、普通车位和便民设施，预留商业空间。',
    metrics: [['162', '规划停车位'], ['68', '规划充电车位'], ['710 kW', '光伏装机']],
    land: '场站位于常新路东侧、健康路北侧，具体场地取得方式待企业资料补充。',
    partners: '合作方分工及经营安排待企业资料补充。',
    uses: ['光伏发电', '储能调节', '快充', '公共停车', '自助洗车', '便民休息', '预留商业'],
    value: '兼顾新能源车补能与周边居民停车，配套休息区、公共卫生间和自助洗车。',
    source: 'https://www.dafeng.gov.cn/art/2026/10/17/art_11827_4461479.html',
  },
];

const regionShapes = new Map(
  [mapBoundaries.national, ...mapBoundaries.regional].flatMap(collection =>
    collection.features.map(feature => [Number(feature.properties.adcode), feature.properties.center]))
);
const projects = stationRows.map(([id, cityCode, name, address, poi, point, report]) => {
  const [province, city, provinceCode] = regionDirectory[cityCode];
  const featured = featuredCases.find(project => project.id === id);
  const mapSource = poi ? 'https://www.amap.com/place/' + poi : '';
  const status = featured
    ? (id === 'yancheng' ? '有试运营报道' : '有投运报道')
    : !report && !poi ? '项目资料收录 · 运营待核' : '公开目录收录 · 运营待核';
  return {
    name, province, city, intro: '已收录场站基础资料，具体运营状态以场站公示为准。',
    metrics: [], land: '场地取得方式待补充。', partners: '合作与运营分工待补充。',
    uses: [], value: '服务规模及实际成效待补充。',
    ...featured, ...caseNotes[id],
    id, provinceCode, cityCode, address, map: point ?? regionShapes.get(cityCode),
    status: caseNotes[id]?.status ?? status, mapSource, precise: Boolean(point),
    source: featured?.source ?? report ?? mapSource,
  };
});

const get = (id) => document.getElementById(id);
const provinceSelect = get('province');
const citySelect = get('city');
let current = projects[0];
provinceSelect.add(new Option('全部省份', 'all'));
for (const name of new Set(projects.map(project => project.province))) provinceSelect.add(new Option(name, name));
provinceSelect.addEventListener('change', () => {
  refreshCities();
  renderGallery();
});
citySelect.addEventListener('change', renderGallery);

function choose(project) {
  current = project;
  get('project-location').textContent = project.city + ' · ' + project.address;
  get('project-name').textContent = project.name;
  get('project-status').textContent = project.status + ' · ' + (project.precise ? '高德站点位置' : '城市级示意');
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
  const source = get('project-source');
  source.href = project.source || '#project';
  source.hidden = !project.source || project.source === project.mapSource;
  const locationLink = get('project-location-link');
  locationLink.hidden = project.id.endsWith('-pending');
  locationLink.href = project.mapSource || 'https://uri.amap.com/search?' + new URLSearchParams({
    keyword: project.name, city: project.city, callnative: '0',
  });
  document.dispatchEvent(new Event('projectchange'));
}

function refreshCities() {
  const local = projects.filter(project => provinceSelect.value === 'all' || project.province === provinceSelect.value);
  const cities = new Map(local.map(project => [project.cityCode, project.city]));
  citySelect.replaceChildren(new Option('全部城市', 'all'), ...Array.from(cities, ([code, name]) => new Option(name, code)));
}

function filterProjects() {
  return projects.filter(project =>
    (provinceSelect.value === 'all' || provinceSelect.value === project.province) &&
    (citySelect.value === 'all' || Number(citySelect.value) === project.cityCode)
  );
}

function renderGallery() {
  const gallery = get('case-list');
  gallery.replaceChildren(...filterProjects().map(makeCaseButton));
  gallery.dispatchEvent(new Event('galleryrender'));
}

function makeCaseButton(project) {
  const link = document.createElement('a');
  link.href = project.detailUrl ?? '#project';
  link.className = 'case-link';
  link.dataset.project = project.id;
  const picture = document.createElement('div');
  picture.className = 'case-media';
  picture.dataset.cover = project.id;
  setPhoto(picture, project);
  const place = document.createElement('small');
  const name = document.createElement('strong');
  place.textContent = project.province + ' · ' + project.city + ' / ' + project.status;
  name.textContent = project.name;
  link.append(picture, name, place);
  if (!project.detailUrl) {
    link.addEventListener('click', event => {
      event.preventDefault();
      openProject(project);
    });
  }
  return link;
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
    img.alt = photo.alt || photo.caption || project.name + '现场照片';
    target.append(img);
  }
  if (!photo) {
    const note = document.createElement('span');
    note.className = 'photo-note';
    note.textContent = '待补项目实景';
    target.append(note);
  }
}

refreshCities();
get('coverage-summary').textContent =
  new Set(projects.map(project => project.provinceCode)).size + ' 个省级区域 / ' +
  new Set(projects.map(project => project.cityCode)).size + ' 个城市';
renderGallery();
choose(current);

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

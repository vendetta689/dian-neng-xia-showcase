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
  (typeof mapBoundaries === 'undefined' ? [] : [mapBoundaries.national, ...mapBoundaries.regional]).flatMap(collection =>
    collection.features.map(feature => [Number(feature.properties.adcode), feature.properties.center]))
);
// The bundled boundaries predate the creation of Liangjiang.
regionShapes.set(500157, [106.55,29.61]);
const portfolioRows = document.getElementById('atlas')
  ? stationRows.filter(([id]) => !excludedFromAtlas.has(id))
  : stationRows;
const projects = portfolioRows.map(([id, cityCode, name, address, poi, point, report]) => {
  const [province, city, provinceCode] = regionDirectory[cityCode];
  const featured = featuredCases.find(project => project.id === id);
  const mapSource = point
    ? 'https://uri.amap.com/marker?' + new URLSearchParams({position: point.join(','), name, coordinate: 'gaode', callnative: '0'})
    : poi ? 'https://www.amap.com/place/' + poi : '';
  const status = featured
    ? (id === 'yancheng' ? '有试运营报道' : '有投运报道')
    : !report && !poi ? '项目资料收录 · 运营待核' : '公开目录收录 · 运营待核';
  const reportStatus = caseNotes[id]?.status ?? status;
  const suppliedStage = publishedStages[id];
  const stage = Object.hasOwn(stageLabels, suppliedStage) ? suppliedStage
    : reportStatus.includes('建设中') ? 'building'
    : /有(?:投运|运营|试运营)报道/.test(reportStatus) ? 'built' : 'unknown';
  return {
    province, city, intro: '已收录场站基础资料，具体运营状态以场站公示为准。',
    metrics: [], land: '场地取得方式待补充。', partners: '合作与运营分工待补充。',
    uses: [], value: '服务规模及实际成效待补充。',
    ...featured, ...caseNotes[id],
    id, name, provinceCode, cityCode, address, map: point ?? regionShapes.get(cityCode),
    detailUrl: featured?.detailUrl ?? 'project.html?id=' + encodeURIComponent(id),
    status: suppliedStage && stage !== 'unknown' ? stageLabels[stage] : reportStatus, stage, mapSource, precise: Boolean(point),
    source: featured?.source ?? report ?? mapSource,
  };
});

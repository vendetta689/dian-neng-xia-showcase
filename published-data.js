// Set this to the public HTTPS directory served by the NAS, with a trailing slash.
const publishedDataBase = 'https://media.dnxpower.xyz:8443/';
const showcaseEntries = document.currentScript.dataset.entry.split(' ');
const releaseQuery = new URL(document.currentScript.src).search;
const publishedGalleries = new Map();
const stageLabels = { built: '已投运', building: '建设中', unknown: '待确认' };
let publishedStages = typeof snapshotStages === 'undefined' ? {} : snapshotStages;
let isHangzhouPublished = true;

function loadPublishedCase(projectId, { refresh = false } = {}) {
  const folder = projectId === 'hangzhou' ? 'jiuhe-road' : projectId;
  if (!publishedDataBase || !/^[a-z0-9-]+$/.test(folder)) return Promise.resolve(null);
  if (refresh || !publishedGalleries.has(folder)) {
    const url = new URL('assets/' + folder + '/gallery.json', publishedDataBase);
    publishedGalleries.set(folder, fetch(url, {
      credentials: 'omit',
      cache: 'no-cache',
      signal: AbortSignal.timeout?.(3500),
    }).then(async response => {
      if (!response.ok) return null;
      const {photos, details, videos, facts} = await response.json();
      if (!Array.isArray(photos) || photos.length > 12 || !photos.every(photo => photo &&
        typeof photo.file === 'string' && /^[a-z0-9-]+\.(jpe?g|png|webp)$/.test(photo.file) &&
        typeof photo.caption === 'string' && photo.caption.length <= 100)) return null;
      const editable = ['name', 'address', 'status', 'intro', 'land', 'partners', 'uses', 'value', 'metrics'];
      const text = Object.fromEntries(editable.filter(key => typeof details?.[key] === 'string')
        .map(key => [key, details[key]]));
      const first = Array.isArray(videos) ? videos[0] : null;
      return {
        photos: photos.map(photo => ({
          url: new URL(photo.file, url).href,
          caption: photo.caption,
          alt: photo.caption,
        })),
        details: text,
        facts: Array.isArray(facts) ? facts.filter(pair => Array.isArray(pair) && pair.length === 2 &&
          pair.every(v => typeof v === 'string' && v.length <= 1800)).slice(0,50) : [],
        video: first && typeof first.file === 'string' && /^[a-z0-9-]+\.mp4$/.test(first.file)
          ? { url: new URL(first.file, url).href, caption: typeof first.caption === 'string' ? first.caption : '' }
          : null,
      };
    }).catch(() => null));
  }
  return publishedGalleries.get(folder);
}

function isPublishedStation(row, regions) {
  if (!Array.isArray(row) || row.length < 4 || row.length > 7) return false;
  const [id, cityCode, name, address, poi = '', point = null, report] = row;
  return typeof id === 'string' && /^[\w-]+$/.test(id) &&
    Number.isInteger(cityCode) && Object.hasOwn(regions, cityCode) &&
    [name, address, poi].every(value => typeof value === 'string') &&
    (point === null || (Array.isArray(point) && point.length === 2 &&
      point.every(Number.isFinite) && Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90)) &&
    (report === undefined || (typeof report === 'string' && /^https?:\/\//i.test(report)));
}

async function loadPublishedData() {
  if (!publishedDataBase) return 'snapshot';
  try {
    const base = new URL(publishedDataBase);
    if (base.protocol !== 'https:' &&
        !(base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname))) {
      throw new Error('The data directory must use HTTPS');
    }
    const response = await fetch(new URL('stations.json', base), {
      credentials: 'omit',
      cache: 'no-cache',
      signal: AbortSignal.timeout?.(4000),
    });
    if (!response.ok) throw new Error('Station catalog HTTP ' + response.status);
    const {version, regions, stations, stages, draftStations} = await response.json();
    if (version !== 1 || !regions || Array.isArray(regions) ||
        !Object.values(regions).every(region => Array.isArray(region) && region.length === 3 &&
          typeof region[0] === 'string' && typeof region[1] === 'string' && Number.isInteger(region[2])) ||
        !Array.isArray(stations) ||
        !stations.every(row => isPublishedStation(row, regions)) ||
        new Set(stations.map(row => row[0])).size !== stations.length) {
      throw new Error('Invalid station catalog');
    }
    const drafts = new Set(Array.isArray(draftStations) ? draftStations : []);
    const visibleStations = stations.filter(([id]) => !drafts.has(id));
    publishedStages = stages ?? {};
    isHangzhouPublished = visibleStations.some(([id]) => id === 'hangzhou');
    if (typeof stationRows !== 'undefined') {
      regionDirectory = regions;
      stationRows = visibleStations;
    }
    if (isHangzhouPublished && showcaseEntries.includes('jiuhe-road.js')) {
      const gallery = await loadPublishedCase('hangzhou');
      if (gallery) jiuhePhotos.splice(0, jiuhePhotos.length, ...gallery.photos);
    } else if (typeof jiuhePhotos !== 'undefined') {
      jiuhePhotos.length = 0;
    }
    return 'nas';
  } catch (error) {
    console.warn('Using the bundled showcase data.', error);
    return 'snapshot';
  }
}

function loadShowcaseEntry(path) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.async = false;
    script.src = path + releaseQuery;
    script.onload = resolve;
    script.onerror = () => reject(new Error('Unable to load ' + path));
    document.head.append(script);
  });
}

async function startShowcase() {
  document.documentElement.dataset.catalogSource = await loadPublishedData();
  await Promise.all(showcaseEntries.map(loadShowcaseEntry));
}

startShowcase().catch(error => console.error(error));

function showPublishedFacts(project) {
  if (!project?.facts?.length) return;
  const section = document.createElement('section');
  section.className = 'chapter';
  const heading = document.createElement('h2');
  heading.textContent = '项目档案';
  const list = document.createElement('dl');
  list.className = 'project-facts';
  for (const [name,value] of project.facts) {
    const row = document.createElement('div');
    const label = document.createElement('dt');
    const content = document.createElement('dd');
    label.textContent = name;
    content.textContent = value;
    row.append(label,content);
    list.append(row);
  }
  section.append(heading,list);
  document.getElementById('operations').before(section);
}

const atlasView = get('atlas');
const gridView = get('cases');
const motionAllowed = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const chinaView = L.latLngBounds([18, 73], [54, 135]);
const atlasMap = L.map('project-map', {
  zoomControl: false,
  attributionControl: false,
  minZoom: 2,
  maxZoom: 15,
  maxBounds: [[2, 55], [62, 150]],
  zoomSnap: 0.5,
  zoomDelta: 1,
  scrollWheelZoom: true,
  zoomAnimation: motionAllowed,
});

const countRegions = (key) => {
  const counts = new Map();
  for (const project of projects) counts.set(project[key], (counts.get(project[key]) ?? 0) + 1);
  return counts;
};
const provinceCounts = countRegions('provinceCode');
const cityCounts = countRegions('cityCode');

function makeCoverageLayer(geography, cityLevel) {
  const counts = cityLevel ? cityCounts : provinceCounts;
  return L.geoJSON(geography, {
    style(feature) {
      const code = Number(feature.properties.adcode);
      const count = counts.get(code);
      const districtOfMunicipality = cityLevel && cityCounts.has(Math.floor(code / 10000) * 10000);
      return {
        className: count ? 'covered-region' : '',
        color: count ? '#53769a' : feature.properties.name ? '#3b454e' : '#58636d',
        weight: count ? 1.0 : 0.75,
        fillColor: count ? '#5688bc' : '#222930',
        fillOpacity: !feature.properties.name || districtOfMunicipality ? 0 : count ? (cityLevel ? 0.23 : 0.33) : 1,
        dashArray: feature.properties.name ? null : '3 4',
      };
    },
    onEachFeature(feature, layer) {
      const code = Number(feature.properties.adcode);
      const count = counts.get(code);
      if (!count) return;
      layer.bindTooltip(feature.properties.name + ' · ' + count + ' 条记录', {className: 'coverage-tooltip', sticky: true});
      layer.on('click', () => {
        const match = projects.find(project => (cityLevel ? project.cityCode : project.provinceCode) === code);
        provinceSelect.value = match.province;
        refreshCities();
        if (cityLevel) citySelect.value = code;
        renderGallery();
      });
    },
  });
}

makeCoverageLayer(mapBoundaries.national, false).addTo(atlasMap);
const localBoundaries = makeCoverageLayer(mapBoundaries.regional, true);
const districtBoundaries = L.geoJSON(Object.values(mapBoundaries.districts ?? {}), {
  interactive: false,
  style: {className: 'district-boundary', color: '#7890a9', opacity: 0.46, weight: 0.8, fill: false, dashArray: '4 3'},
});
const cluster = L.markerClusterGroup({
  showCoverageOnHover: false,
  maxClusterRadius: 46,
  animate: motionAllowed,
  iconCreateFunction(group) {
    return L.divIcon({
      className: 'atlas-cluster',
      html: '<span>' + group.getChildCount() + '</span>',
      iconSize: [38, 38],
    });
  },
}).addTo(atlasMap);
const selectedLayer = L.layerGroup().addTo(atlasMap);

const markers = new Map();
let activeProject = null;
let selectionSequence = 0;
let pendingFilteredView = false;

function markerIcon(selected) {
  return L.divIcon({className: selected ? 'atlas-pin is-current' : 'atlas-pin', iconSize: [32, 32]});
}

function mountMarkers() {
  cluster.clearLayers();
  selectedLayer.clearLayers();
  markers.clear();
  for (const project of filterProjects()) {
    const [longitude, latitude] = project.map;
    const selected = activeProject?.id === project.id;
    const marker = L.marker([latitude, longitude], {
      icon: markerIcon(selected),
      title: project.name,
      alt: '定位' + project.name,
      keyboard: true,
      zIndexOffset: selected ? 500 : 0,
    });
    marker.on('click', () => selectAtlasProject(project, true));
    marker.on('add', () => marker.getElement()?.setAttribute('aria-label', '定位' + project.name));
    markers.set(project.id, marker);
    (selected ? selectedLayer : cluster).addLayer(marker);
  }
}

function selectAtlasProject(project, moveCamera) {
  const selection = ++selectionSequence;
  activeProject = project;
  choose(project);
  mountMarkers();
  renderRail();
  const marker = markers.get(project.id);
  if (!moveCamera || !marker) return;
  atlasMap.stop();
  atlasMap.closePopup();
  const location = marker.getLatLng();
  const targetZoom = project.precise ? 10.5 : 8;
  const projected = atlasMap.project(location, targetZoom);
  const target = atlasMap.unproject(projected.add([0, 68]), targetZoom);
  if (motionAllowed) atlasMap.flyTo(target, targetZoom, {duration: 0.65});
  else atlasMap.setView(target, targetZoom, {animate: false});
  const showPopup = () => {
    if (selection !== selectionSequence || activeProject?.id !== project.id) return;
    const content = document.createElement('div');
    const label = document.createElement('strong');
    label.textContent = project.name;
    const detail = document.createElement('span');
    detail.textContent = project.province + ' · ' + project.city + (project.precise ? '' : ' / 城市示意');
    content.append(label, detail);
    L.popup({closeButton: false, autoPan: false, offset: [0, -16], className: 'atlas-popup'})
      .setLatLng(location).setContent(content).openOn(atlasMap);
  };
  if (motionAllowed && !atlasMap.getCenter().equals(target)) atlasMap.once('moveend', showPopup);
  else showPopup();
}

function renderRail() {
  const list = get('atlas-list');
  const buttons = filterProjects().map(project => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'atlas-row';
    button.dataset.project = project.id;
    button.setAttribute('aria-pressed', String(activeProject?.id === project.id));
    const thumbnail = document.createElement('span');
    thumbnail.className = 'atlas-thumb';
    thumbnail.dataset.cover = project.id;
    paintAtlasPhoto(thumbnail, project);
    const labels = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = project.name;
    const place = document.createElement('small');
    place.textContent = project.province + ' · ' + project.city + ' / ' + project.status;
    labels.append(title, place);
    button.append(thumbnail, labels);
    button.addEventListener('click', () => {
      const preserveFocus = document.activeElement === button;
      selectAtlasProject(project, true);
      if (preserveFocus) list.querySelector('[data-project="' + project.id + '"]').focus({preventScroll: true});
    });
    return button;
  });
  list.replaceChildren(...buttons);
  const preview = get('atlas-preview');
  preview.hidden = !activeProject;
  preview.replaceChildren();
  if (!activeProject) return;
  const project = activeProject;
  const media = document.createElement('div');
  media.className = 'atlas-feature-image';
  media.dataset.cover = project.id;
  paintAtlasPhoto(media, project);
  const title = document.createElement('h2');
  title.textContent = project.name;
  const place = document.createElement('p');
  place.textContent = project.city + ' · ' + project.address;
  const state = document.createElement('p');
  state.textContent = project.status + (project.precise ? '' : ' / 城市级示意');
  const link = document.createElement('a');
  link.href = project.detailUrl ?? '#project';
  link.textContent = '查看项目详情';
  if (!project.detailUrl) {
    link.addEventListener('click', event => {
      event.preventDefault();
      openProject(project);
    });
  }
  preview.append(media, title, place, state, link);
}

function paintAtlasPhoto(target, project) {
  setPhoto(target, project, galleries.get(project.id)?.[0]);
  if (target.classList.contains('atlas-thumb')) {
    const image = target.querySelector('img');
    if (image) image.alt = '';
  }
}

function resetMap() {
  selectionSequence += 1;
  atlasMap.stop();
  atlasMap.closePopup();
  atlasMap.fitBounds(chinaView, {padding: [18, 18], animate: false});
}

function updateMapControls() {
  const zoom = atlasMap.getZoom();
  get('zoom-in').disabled = zoom >= atlasMap.getMaxZoom();
  get('zoom-out').disabled = zoom <= atlasMap.getMinZoom();
  if (zoom >= 5.5) localBoundaries.addTo(atlasMap);
  else localBoundaries.remove();
  if (zoom >= 9) districtBoundaries.addTo(atlasMap);
  else districtBoundaries.remove();
}

function switchView(mapVisible) {
  atlasView.hidden = !mapVisible;
  gridView.hidden = mapVisible;
  get('map-mode').setAttribute('aria-pressed', String(mapVisible));
  get('grid-mode').setAttribute('aria-pressed', String(!mapVisible));
  if (mapVisible) {
    atlasMap.invalidateSize({pan: false});
    if (pendingFilteredView) fitFilteredProjects(filterProjects());
  }
}

function fitFilteredProjects(results) {
  pendingFilteredView = false;
  if (results.length && results.length !== projects.length) {
    const view = L.latLngBounds(results.map(project => {
      const [longitude, latitude] = project.map;
      return [latitude, longitude];
    }));
    atlasMap.fitBounds(view, {padding: [65, 65], maxZoom: 8, animate: false});
  } else resetMap();
}

get('map-home').addEventListener('click', () => {
  provinceSelect.value = 'all';
  refreshCities();
  activeProject = null;
  renderGallery();
});
get('zoom-in').addEventListener('click', () => atlasMap.zoomIn());
get('zoom-out').addEventListener('click', () => atlasMap.zoomOut());
get('map-mode').addEventListener('click', () => switchView(true));
get('grid-mode').addEventListener('click', () => switchView(false));
get('map-nav').addEventListener('click', () => switchView(true));
get('grid-nav').addEventListener('click', () => switchView(false));
atlasMap.on('zoomend', updateMapControls);
get('case-list').addEventListener('galleryrender', () => {
  const results = filterProjects();
  get('result-count').textContent = results.length + ' 条场站记录';
  if (activeProject && !results.includes(activeProject)) {
    activeProject = null;
    selectionSequence += 1;
    atlasMap.closePopup();
  }
  mountMarkers();
  renderRail();
  if (atlasView.hidden) pendingFilteredView = true;
  else fitFilteredProjects(results);
});

resetMap();
mountMarkers();
renderRail();
updateMapControls();
get('result-count').textContent = projects.length + ' 条场站记录';

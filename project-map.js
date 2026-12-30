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
        color: count ? '#53687e' : feature.properties.name ? '#3a3a3a' : '#555',
        weight: count ? 1.0 : 0.75,
        fillColor: count ? '#6896c6' : '#242424',
        fillOpacity: !feature.properties.name || (districtOfMunicipality && !count) ? 0 : count ? (cityLevel ? 0.15 : 0.28) : 1,
        dashArray: feature.properties.name ? null : '3 4',
      };
    },
    onEachFeature(feature, layer) {
      const code = Number(feature.properties.adcode);
      const count = counts.get(code);
      if (!count) return;
      layer.bindTooltip(feature.properties.name, {className: 'coverage-tooltip', sticky: true});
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
  maxClusterRadius: zoom => zoom >= 5 ? 60 : 46,
  animate: false,
  iconCreateFunction(group) {
    const size = Math.round(Math.min(40, 10 + 5.5 * Math.sqrt(group.getChildCount()-1)));
    const icon = L.divIcon({className:'atlas-cluster', iconSize:[size,size]});
    icon.createIcon = function(previous) {
      const dot = L.DivIcon.prototype.createIcon.call(this, previous);
      dot.setAttribute('aria-label', '放大查看场站');
      return dot;
    };
    return icon;
  },
}).addTo(atlasMap);
const selectedLayer = L.layerGroup().addTo(atlasMap);

const markers = new Map();
// Draw callouts in screen pixels, keeping each origin at the projected coordinate.
const labelZoom = 5.5;
const svgNode = (tag, attrs = {}) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
};
const callouts = svgNode('svg', {class: 'atlas-callouts leaflet-zoom-hide'});
atlasMap.getPanes().markerPane.append(callouts);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

function drawCallouts() {
  callouts.replaceChildren();
  if (atlasView.hidden || atlasMap.getZoom() < labelZoom) return;
  const {x:w, y:h} = atlasMap.getSize();
  if (!w || !h) return;
  const origin = atlasMap.containerPointToLayerPoint([0,0]);
  callouts.setAttribute('width', w);
  callouts.setAttribute('height', h);
  callouts.style.transform = 'translate('+origin.x+'px,'+origin.y+'px)';
  const points = [];
  for (const [id, marker] of markers) {
    const {x,y} = atlasMap.latLngToContainerPoint(marker.getLatLng());
    if (x < 0 || x > w || y < 0 || y > h) continue;
    points.push({x,y,project:projectsById.get(id)});
  }
  if (!points.length) return;

  // Keep close and coincident stations ordered in two banks. A shared origin
  // still gets a separate line and a keyboard-accessible label for every site.
  const compact = w < 620;
  const top = compact ? 52 : 70, bottom = h - (compact ? 70 : 38);
  const edge = compact ? 8 : 20;
  const middle = points.reduce((n,p)=>n+p.x,0)/points.length;
  points.sort((a,b)=>a.x-b.x || a.y-b.y);
  let split = Math.floor(points.length/2) + (points.length%2 && middle>w/2 ? 1 : 0);
  // When a small group is near the edge, give it one unobstructed bank.
  if (points.length * 25 < bottom-top) {
    if (points.at(-1).x < w*.38) split=0;
    if (points[0].x > w*.62) split=points.length;
  }
  const capacity = Math.max(split,points.length-split);
  const step = Math.min(compact ? 27 : 34, (bottom-top)/Math.max(1,capacity-1));
  const font = Math.max(10,Math.min(compact ? 12 : 14,step-3));
  const lines = svgNode('g'), titles = svgNode('g');
  callouts.append(lines, titles);

  for (const side of [-1,1]) {
    const left = side < 0;
    const bank = (left ? points.slice(0,split) : points.slice(split)).sort((a,b)=>a.y-b.y);
    if (!bank.length) continue;
    // Pack only colliding rows, balancing the displacement above and below.
    const blocks = [];
    bank.forEach((point,i)=>{
      blocks.push({sum:point.y-i*step, n:1});
      while (blocks.length>1) {
        const a=blocks.at(-2), b=blocks.at(-1);
        if (a.sum/a.n <= b.sum/b.n) break;
        a.sum+=b.sum; a.n+=b.n; blocks.pop();
      }
    });
    const slots=[];
    for (const block of blocks) {
      const start=clamp(block.sum/block.n,top,bottom-(bank.length-1)*step);
      for(let k=0;k<block.n;k++)slots.push(Math.round(start+slots.length*step));
    }
    // Route to a common bank of endpoints. Swapping any pair of crossing
    // straight segments shortens their total length, including for skewed groups.
    const gutter=compact ? 14 : 26;
    const reserve=!left && !compact && slots.at(-1)>h-185 ? 54 : 0;
    let stepForHit=step;
    const measure=svgNode('text',{'font-size':font});
    titles.append(measure);
    const longest=Math.max(...bank.map(p=>{
      measure.textContent=p.project.name;
      return measure.getComputedTextLength();
    }));
    measure.remove();
    const limit = Math.min(w*.42-edge-reserve,compact?146:300,Math.ceil(longest));
    const outer=left?Math.min(...bank.map(p=>p.x)):Math.max(...bank.map(p=>p.x));
    const reach=compact?32:Math.min(155,68+bank.length*6);
    const rail=left ? clamp(outer-reach,edge+limit,w/2-10)
                    : clamp(outer+reach,w/2+10,w-edge-reserve-limit);
    const elbow=rail-side*gutter;
    // Reserve vertical clearance for pins near the screen edges. Try tighter
    // spacing only when this bank would otherwise run out of room.
    const blocked=points.filter(p=>(p.x-rail)*side>=-10 && (p.x-rail)*side<=limit+10);
    if (blocked.length) {
      const free=(y,direction)=>{
        while (blocked.some(p=>Math.abs(p.y-y)<font+2)) y+=direction;
        return y;
      };
      for(let gap=step;gap>=font+2;gap--){
        let next=top;
        const shifted=slots.map(row=>{
          const y=free(Math.max(row,next),1);
          next=y+gap;
          return y;
        });
        next=bottom;
        for(let i=shifted.length-1;i>=0;i--){
          shifted[i]=free(Math.min(shifted[i],next),-1);
          next=shifted[i]-gap;
        }
        if(shifted[0]>=top){
          stepForHit=gap;
          slots.splice(0,slots.length,...shifted);
          break;
        }
      }
    }
    const distance=(point,row)=>Math.hypot(point.x-elbow,point.y-row);
    for(let pass=0;pass<bank.length;pass++){
      let changed=false;
      for(let a=0;a<bank.length;a++)for(let b=a+1;b<bank.length;b++){
        const p=bank[a],q=bank[b];
        if(distance(p,slots[b])+distance(q,slots[a])+.01 < distance(p,slots[a])+distance(q,slots[b])){
          [bank[a],bank[b]]=[q,p];
          changed=true;
        }
      }
      if(!changed)break;
    }
    for (const [index,p] of bank.entries()) {
      const {project,x,y}=p;
      const row=slots[index];
      const selected = project.id === activeProject?.id;
      const group = svgNode('g', {
        class:'station-callout'+(selected?' is-current':''), tabindex:0, role:'button',
        'aria-label':'定位'+project.name+(project.precise?'':'（城市示意）'),
        'aria-pressed':selected, 'data-project':project.id,
      });
      const label=svgNode('text',{'text-anchor':left?'end':'start',y:row, 'font-size':font});
      label.textContent=project.name;
      group.append(label);
      titles.append(group);
      const full=label.getComputedTextLength();
      const width=Math.min(full,limit);
      if(full>limit){
        label.setAttribute('textLength',width);
        label.setAttribute('lengthAdjust','spacingAndGlyphs');
      }
      label.setAttribute('x',rail);
      const box = svgNode('rect',{x:left?rail-width-5:rail-5,y:row-stepForHit/2,width:width+10,height:stepForHit});
      group.prepend(box);
      const tip=rail-side*7;
      const leader=svgNode('g',{class:'station-leader'+(selected?' is-current':'')});
      leader.append(svgNode('polyline',{points:x+','+y+' '+elbow+','+row+' '+tip+','+row}),
        svgNode('circle',{cx:x,cy:y,r:selected?5:3.5,class:project.precise?'precise':'indicative'}));
      lines.append(leader);
      const highlight=on=>{
        leader.classList.toggle('highlight',on);
        group.classList.toggle('highlight',on);
        if(on && leader !== lines.lastChild) lines.append(leader);
      };
      for (const node of [group,leader]) {
        node.addEventListener('mouseenter',()=>highlight(true));
        node.addEventListener('mouseleave',()=>highlight(false));
        L.DomEvent.disableClickPropagation(node);
        node.addEventListener('click',()=>selectAtlasProject(project,true));
      }
      group.addEventListener('focus',()=>highlight(true));
      group.addEventListener('blur',()=>highlight(false));
      group.addEventListener('keydown',e=>{
        if(e.key==='Enter'||e.key===' '){
          L.DomEvent.stop(e);
          selectAtlasProject(project,true);
        }
      });
    }
  }
}

function syncMarkerMode(){
  if (!Number.isFinite(atlasMap.getZoom())) return;
  const detailed=atlasMap.getZoom()>=labelZoom;
  atlasView.classList.toggle('has-callouts',detailed);
  for(const layer of [cluster,selectedLayer]){
    if(detailed)layer.remove();
    else if(!atlasMap.hasLayer(layer))layer.addTo(atlasMap);
  }
  drawCallouts();
}

let activeProject = null;
let pendingFilteredView = false;

function markerIcon(selected) {
  return L.divIcon({className: selected ? 'atlas-pin is-current' : 'atlas-pin', iconSize: [32, 32]});
}

function mountMarkers() {
  cluster.clearLayers();
  selectedLayer.clearLayers();
  markers.clear();
  for (const project of filterProjects().filter(project => Array.isArray(project.map))) {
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
  syncMarkerMode();
}

function selectAtlasProject(project, moveCamera) {
  activeProject = project;
  choose(project);
  mountMarkers();
  renderRail();
  if (get('atlas-preview').offsetParent && getComputedStyle(get('atlas-preview')).position === 'static') {
    get('atlas-list').parentElement.scrollTop = 0;
  }
  const marker = markers.get(project.id);
  if (!moveCamera || !marker) return;
  atlasMap.stop();
  atlasMap.closePopup();
  const target = marker.getLatLng();
  const targetZoom = Math.max(atlasMap.getZoom(), project.precise ? 10.5 : 8);
  if (motionAllowed) atlasMap.flyTo(target, targetZoom, {duration: 0.65});
  else atlasMap.setView(target, targetZoom, {animate: false});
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
    setPhoto(thumbnail, project);
    const labels = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = project.name;
    const place = document.createElement('small');
    place.append(project.province + ' · ' + project.city + ' ', makeStageTag(project));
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
  observeProjectCovers(list);
  const preview = get('atlas-preview');
  const project = activeProject ?? filterProjects()[0];
  preview.hidden = !project;
  preview.replaceChildren();
  if (!project) return;
  const media = document.createElement('a');
  media.href = project.detailUrl;
  media.setAttribute('aria-label', '查看' + project.name);
  media.className = 'atlas-feature-image';
  media.dataset.cover = project.id;
  setPhoto(media, project);
  const title = document.createElement('h2');
  title.textContent = project.name;
  const place = document.createElement('p');
  place.textContent = project.address.includes(project.city) ? project.address : project.city + ' · ' + project.address;
  const state = document.createElement('p');
  state.append(makeStageTag(project), project.precise ? '' : ' · 城市级示意');
  const link = document.createElement('a');
  link.className = 'preview-link';
  link.href = project.detailUrl;
  link.textContent = '查看项目详情';
  preview.append(media, title, place, state, link);
  observeProjectCovers(preview);
}

function resetMap() {
  atlasMap.stop();
  atlasMap.closePopup();
  atlasMap.fitBounds(chinaView, {padding: [18, 18], maxZoom: 5, animate: false});
}

function updateMapControls() {
  const zoom = atlasMap.getZoom();
  atlasView.classList.toggle('wide-extent', zoom < 4);
  get('zoom-in').disabled = zoom >= atlasMap.getMaxZoom();
  get('zoom-out').disabled = zoom <= atlasMap.getMinZoom();
  if (zoom >= labelZoom) localBoundaries.addTo(atlasMap);
  else localBoundaries.remove();
  if (zoom >= 9) districtBoundaries.addTo(atlasMap);
  else districtBoundaries.remove();
}

function switchView(mapVisible) {
  get('map-nav').toggleAttribute('data-active', mapVisible);
  get('grid-nav').toggleAttribute('data-active', !mapVisible);
  atlasView.hidden = !mapVisible;
  gridView.hidden = mapVisible;
  get('map-mode').setAttribute('aria-pressed', String(mapVisible));
  get('grid-mode').setAttribute('aria-pressed', String(!mapVisible));
  if (mapVisible) {
    atlasMap.invalidateSize({pan: false});
    if (pendingFilteredView) fitFilteredProjects(filterProjects());
    syncMarkerMode();
  }
}

function fitFilteredProjects(results) {
  pendingFilteredView = false;
  const located = results.filter(project => Array.isArray(project.map));
  if (located.length && results.length !== projects.length) {
    const view = L.latLngBounds(located.map(project => {
      const [longitude, latitude] = project.map;
      return [latitude, longitude];
    }));
    const padX=Math.min(245,atlasMap.getSize().x*.23);
    atlasMap.fitBounds(view, {padding: [padX, 65], maxZoom: citySelect.value==='all'?8:10, animate: false});
  } else resetMap();
}

get('map-home').addEventListener('click', () => {
  provinceSelect.value = 'all';
  stageSelect.value = 'all';
  refreshCities();
  activeProject = null;
  if (projects.length) choose(projects[0]);
  renderGallery();
});
get('zoom-in').addEventListener('click', () => {
  const zoom = atlasMap.getZoom()+1;
  const center = atlasMap.getCenter();
  const half = atlasMap.getSize().divideBy(2);
  const visible = [...markers.values()].map(m=>m.getLatLng()).filter(p=>atlasMap.getBounds().contains(p));
  // A zoom centered on inland China can otherwise leave every station offscreen.
  const staysVisible = visible.some(p=>{
    const delta = atlasMap.project(p,zoom).subtract(atlasMap.project(center,zoom));
    return Math.abs(delta.x)<half.x && Math.abs(delta.y)<half.y;
  });
  if(!visible.length || staysVisible) atlasMap.zoomIn();
  else atlasMap.setView(visible.sort((a,b)=>center.distanceTo(a)-center.distanceTo(b))[0],zoom);
});
get('zoom-out').addEventListener('click', () => atlasMap.zoomOut());
get('map-mode').addEventListener('click', () => switchView(true));
get('grid-mode').addEventListener('click', () => switchView(false));
get('map-nav').addEventListener('click', () => switchView(true));
get('grid-nav').addEventListener('click', () => switchView(false));
atlasMap.on('zoomend', updateMapControls);
atlasMap.on('zoomstart', () => {callouts.style.visibility='hidden'});
atlasMap.on('moveend', () => {
  syncMarkerMode();
  callouts.style.visibility='';
});
atlasMap.on('resize', () => {
  if (!atlasView.hidden && !activeProject && filterProjects().length === projects.length) resetMap();
});
get('case-list').addEventListener('galleryrender', () => {
  const results = filterProjects();

  if (activeProject && !results.includes(activeProject)) {
    activeProject = null;
    atlasMap.closePopup();
  }
  mountMarkers();
  renderRail();
  if (atlasView.hidden) pendingFilteredView = true;
  else fitFilteredProjects(results);
});

switchView(true);
resetMap();
mountMarkers();
renderRail();
updateMapControls();

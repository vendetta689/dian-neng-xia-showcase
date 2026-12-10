const jiuhePhotos = [
  ['aerial-main.jpg', '场站全景', '从空中俯瞰九和路场站、光伏车棚与相邻道路'],
  ['aerial-layout.jpg', '场地布局', '从另一侧俯瞰两片光伏车棚、车位和场内通道'],
  ['canopy-day.jpg', '日间充电区', '日间的车棚结构、充电设备与车位'],
  ['canopy-night-interior.jpg', '夜间车道与照明', '夜间灯光下的车棚内部、中央车道及两侧充电位'],
  ['canopy-night-exterior.jpg', '夜间场站外观', '从场站外部看夜间车棚轮廓和充电区'],
].map(([file, caption, alt]) => ({url: 'assets/jiuhe-road/' + file, caption, alt}));

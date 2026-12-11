function mountCaseVideo(container, item, poster, name) {
  const button = document.createElement('button');
  const badge = document.createElement('span');
  const dialog = document.createElement('dialog');
  const close = document.createElement('button');
  const player = document.createElement('video');
  button.type = 'button';
  button.className = 'photo-trigger case-play';
  badge.className = 'play-label';
  badge.textContent = '▶ 播放项目视频';
  if (poster) {
    const image = document.createElement('img');
    image.src = poster.url;
    image.alt = poster.alt || poster.caption || name;
    button.append(image);
  }
  close.textContent = '关闭';
  close.type = 'button';
  close.addEventListener('click', () => dialog.close());
  button.append(badge);
  dialog.className = 'case-video';
  dialog.setAttribute('aria-label', item.caption || name + '项目视频');
  player.controls = true;
  player.playsInline = true;
  player.preload = 'none';
  dialog.append(close, player);
  dialog.addEventListener('close', () => player.pause());
  button.addEventListener('click', () => {
    if (!player.getAttribute('src')) player.src = item.url;
    dialog.showModal();
    player.play().catch(() => {});
  });
  container.replaceChildren(button);
  container.hidden = false;
  document.body.append(dialog);
}

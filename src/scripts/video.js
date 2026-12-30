// Turns each video's link into a button that plays it where it stands.
// The video is only made at that moment, so nothing of it is requested before.
function play(button, link) {
  const still = button.querySelector('img');
  const video = document.createElement('video');
  video.controls = true;
  video.autoplay = true;
  video.playsInline = true;
  video.width = still.width;
  video.height = still.height;
  video.style.aspectRatio = `${still.getAttribute('width')} / ${still.getAttribute('height')}`;
  video.poster = still.src;
  video.src = link.href;
  const track = document.createElement('track');
  track.kind = 'captions';
  track.src = link.dataset.captions;
  track.srclang = 'en';
  track.label = 'English';
  track.default = true;
  video.append(track);
  // `default` alone doesn't turn a track on in Safari when it's added by script.
  track.track.mode = 'showing';
  button.replaceWith(video);
  video.focus();
  // If the browser won't start it, the controls are there to do it.
  video.play()?.catch(() => {});
}

for (const link of document.querySelectorAll('.player > a')) {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', link.getAttribute('aria-label'));
  button.append(...link.childNodes);
  button.addEventListener('click', () => play(button, link));
  link.replaceWith(button);
}

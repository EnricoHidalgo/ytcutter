// Interface única para o player do YouTube e para arquivos do PC.
// { kind, now(), seek(t), play(), pause(), paused(), mute(b), destroy() }

let ytApi = null;
function loadYT() {
  if (ytApi) return ytApi;
  ytApi = new Promise(ok => {
    window.onYouTubeIframeAPIReady = () => ok(window.YT);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(s);
  });
  return ytApi;
}

export async function ytPlayer(host, id, start = 0) {
  const YT = await loadYT();
  host.innerHTML = '<div></div>';
  return new Promise(ok => {
    const p = new YT.Player(host.firstChild, {
      videoId: id, width: '100%', height: '100%',
      playerVars: { controls: 0, disablekb: 1, rel: 0, modestbranding: 1, playsinline: 1, iv_load_policy: 3, fs: 0, start: Math.floor(start) },
      events: {
        onReady: () => ok({
          kind: 'yt',
          now: () => (p.getCurrentTime ? p.getCurrentTime() : 0),
          seek: t => p.seekTo(t, true),
          play: () => p.playVideo(),
          pause: () => p.pauseVideo(),
          paused: () => p.getPlayerState() !== 1,
          mute: m => (m ? p.mute() : p.unMute()),
          destroy: () => p.destroy(),
        }),
      },
    });
  });
}

export function filePlayer(host, url, isImage, onFail) {
  host.innerHTML = '';
  if (isImage) {
    const img = new Image();
    img.src = url; img.alt = '';
    img.onerror = onFail;
    host.appendChild(img);
    return { kind: 'image', now: () => 0, seek() {}, play() {}, pause() {}, paused: () => true, mute() {}, destroy() {} };
  }
  const v = document.createElement('video');
  v.src = url; v.playsInline = true; v.preload = 'auto'; v.muted = true;
  v.onerror = onFail;
  host.appendChild(v);
  return {
    kind: 'file', el: v,
    now: () => v.currentTime,
    seek: t => { v.currentTime = t; },
    play: () => v.play().catch(() => {}),
    pause: () => v.pause(),
    paused: () => v.paused,
    mute: m => { v.muted = m; },
    destroy() { v.pause(); v.removeAttribute("src"); v.load(); },
  };
}

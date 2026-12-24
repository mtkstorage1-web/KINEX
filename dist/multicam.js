// Zero-app local Wi-Fi WebRTC phone camera receiver for KINEX Motion Lab
(function () {
  const PEER_CDN = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
  const room = String(Math.floor(1000 + Math.random() * 9000));
  const hostId = 'kinex-host-' + room;
  const senderUrl = `${location.origin}/cam.html?room=${room}`;
  let peer = null;
  let started = false;
  const feeds = new Map();

  function loadPeerJS() {
    return new Promise((resolve, reject) => {
      if (window.Peer) return resolve();
      const s = document.createElement('script');
      s.src = PEER_CDN;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Could not load PeerJS'));
      document.head.appendChild(s);
    });
  }

  function mount() {
    if (document.getElementById('kinexWifiCams')) return;
    const panel = document.createElement('section');
    panel.id = 'kinexWifiCams';
    panel.style.cssText =
      'margin:16px auto;max-width:1280px;padding:14px 16px;border-radius:14px;background:#141a22;border:1px solid #283444;color:#f1f5f9;font:500 13px/1.4 system-ui,-apple-system,sans-serif';
    panel.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between">
        <div>
          <strong style="font-size:14px">Extra Wi-Fi Phone Cameras (no app needed)</strong>
          <div style="color:#9fb0c4;font-size:12px">
            Room <b style="color:#63ffdb">${room}</b> · Open
            <a href="${senderUrl}" target="_blank" rel="noopener" style="color:#ff744d">${senderUrl}</a>
            on any extra iPhone or Android on the same Wi-Fi.
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <button id="kwifiStart" style="padding:7px 14px;border-radius:9px;border:none;background:#ff744d;color:#14181f;font-weight:800;cursor:pointer">
            Enable Wi-Fi Cams
          </button>
          <span id="kwifiStatus" style="font-size:12px;color:#9fb0c4">Off</span>
        </div>
      </div>
      <div id="kwifiBody" style="display:none;margin-top:12px;gap:12px;align-items:flex-start;flex-wrap:wrap">
        <img alt="QR code for phone camera" width="112" height="112"
          style="border-radius:8px;background:#fff;padding:4px"
          src="https://api.qrserver.com/v1/create-qr-code/?size=112x112&data=${encodeURIComponent(senderUrl)}">
        <div id="kwifiGrid" style="flex:1;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;min-width:220px"></div>
      </div>
    `;
    const main = document.querySelector('main') || document.body;
    main.appendChild(panel);

    const status = panel.querySelector('#kwifiStatus');
    const body = panel.querySelector('#kwifiBody');
    const grid = panel.querySelector('#kwifiGrid');
    const btn = panel.querySelector('#kwifiStart');

    window.__kinexExtraCameras = () =>
      Array.from(feeds.entries()).map(([id, v]) => ({ id, angle: v.angle, video: v.video, stream: v.stream }));

    function addFeed(id, angle, stream) {
      let card = grid.querySelector(`[data-cam="${id}"]`);
      if (card) card.remove();
      card = document.createElement('div');
      card.dataset.cam = id;
      card.style.cssText = 'position:relative;border-radius:10px;overflow:hidden;background:#0a0d12;border:1px solid #334155';
      const video = document.createElement('video');
      video.autoplay = true;
      video.playsInline = true;
      video.muted = true;
      video.srcObject = stream;
      video.style.cssText = 'width:100%;height:140px;object-fit:cover;display:block';
      const badge = document.createElement('div');
      badge.textContent = `${angle} · Wi-Fi`;
      badge.style.cssText =
        'position:absolute;left:6px;bottom:6px;background:rgba(15,20,28,.85);color:#63ffdb;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700';
      card.append(video, badge);
      grid.appendChild(card);
      feeds.set(id, { angle, video, stream, card });
      status.textContent = `${feeds.size} phone${feeds.size === 1 ? '' : 's'} connected`;
    }

    function removeFeed(id) {
      const f = feeds.get(id);
      if (!f) return;
      f.card.remove();
      feeds.delete(id);
      status.textContent = feeds.size
        ? `${feeds.size} phone${feeds.size === 1 ? '' : 's'} connected`
        : 'Waiting for phones…';
    }

    btn.onclick = async () => {
      if (started) return;
      started = true;
      btn.disabled = true;
      body.style.display = 'flex';
      status.textContent = 'Starting receiver…';
      try {
        await loadPeerJS();
        peer = new window.Peer(hostId);
        peer.on('open', () => {
          status.textContent = 'Waiting for phones…';
          btn.textContent = 'Receiver Live';
        });
        peer.on('call', (call) => {
          const angle = call.metadata?.angle || 'Extra';
          call.answer();
          call.on('stream', (remoteStream) => addFeed(call.peer, angle, remoteStream));
          call.on('close', () => removeFeed(call.peer));
          call.on('error', () => removeFeed(call.peer));
        });
        peer.on('error', (e) => {
          status.textContent = 'Error: ' + (e.type || e.message);
          started = false;
          btn.disabled = false;
        });
      } catch (e) {
        status.textContent = e.message;
        started = false;
        btn.disabled = false;
      }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();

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
      'margin:10px auto 12px;max-width:1280px;padding:12px 14px;border-radius:14px;background:#141a22;border:1px solid #283444;color:#f1f5f9;font:500 13px/1.4 system-ui,-apple-system,sans-serif';
    panel.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between">
        <div>
          <strong style="font-size:14px">4-Cam Collage &amp; Wi-Fi Phone Cameras</strong>
          <div style="color:#9fb0c4;font-size:12px">
            Room <b style="color:#63ffdb">${room}</b> · Open
            <a href="${senderUrl}" target="_blank" rel="noopener" style="color:#ff744d">${senderUrl}</a>
            on extra iPhone / Android phones.
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <button id="kwifiCollageBtn" style="padding:7px 12px;border-radius:9px;border:1px solid #354458;background:#1f2937;color:#e2e8f0;font-weight:700;cursor:pointer">
            4-Cam Collage
          </button>
          <button id="kwifiStart" style="padding:7px 14px;border-radius:9px;border:none;background:#ff744d;color:#14181f;font-weight:800;cursor:pointer">
            Enable Wi-Fi Cams
          </button>
          <span id="kwifiStatus" style="font-size:12px;color:#9fb0c4">Off</span>
        </div>
      </div>
      <div id="kwifiCollage" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px">
        <div style="position:relative;border-radius:10px;overflow:hidden;background:#0a0d12;border:1px solid #2b3848;aspect-ratio:16/9">
          <canvas id="kcFront" style="width:100%;height:100%;object-fit:cover;display:block"></canvas>
          <span style="position:absolute;left:6px;bottom:6px;background:rgba(15,20,28,.85);color:#fff;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700">1 · Front (Mac)</span>
        </div>
        <div style="position:relative;border-radius:10px;overflow:hidden;background:#0a0d12;border:1px solid #2b3848;aspect-ratio:16/9">
          <canvas id="kcSide" style="width:100%;height:100%;object-fit:cover;display:block"></canvas>
          <span style="position:absolute;left:6px;bottom:6px;background:rgba(15,20,28,.85);color:#63ffdb;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700">2 · Side (iPhone)</span>
        </div>
        <div id="kcSlot2" style="position:relative;border-radius:10px;overflow:hidden;background:#0a0d12;border:1px solid #2b3848;aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:12px">
          <span>Waiting for Wi-Fi Cam 1…</span>
          <span style="position:absolute;left:6px;bottom:6px;background:rgba(15,20,28,.85);color:#ff744d;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700">3 · Wi-Fi Cam 1</span>
        </div>
        <div id="kcSlot3" style="position:relative;border-radius:10px;overflow:hidden;background:#0a0d12;border:1px solid #2b3848;aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:12px">
          <span>Waiting for Wi-Fi Cam 2…</span>
          <span style="position:absolute;left:6px;bottom:6px;background:rgba(15,20,28,.85);color:#ff744d;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700">4 · Wi-Fi Cam 2</span>
        </div>
      </div>
      <div id="kwifiBody" style="display:none;margin-top:10px;gap:12px;align-items:center;flex-wrap:wrap">
        <img alt="QR code for phone camera" width="96" height="96"
          style="border-radius:8px;background:#fff;padding:4px"
          src="https://api.qrserver.com/v1/create-qr-code/?size=96x96&data=${encodeURIComponent(senderUrl)}">
        <div id="kwifiGrid" style="flex:1;display:flex;gap:8px;flex-wrap:wrap;min-width:180px;font-size:12px;color:#9fb0c4">
          Scan QR with your extra iPhone or Android to fill slots 3 &amp; 4.
        </div>
      </div>
    `;
    const stage = document.getElementById('stage');
    if (stage?.parentElement) {
      stage.parentElement.insertBefore(panel, stage);
    } else {
      (document.querySelector('main') || document.body).prepend(panel);
    }

    const status = panel.querySelector('#kwifiStatus');
    const body = panel.querySelector('#kwifiBody');
    const btn = panel.querySelector('#kwifiStart');
    const collage = panel.querySelector('#kwifiCollage');
    const collageBtn = panel.querySelector('#kwifiCollageBtn');
    const slot2 = panel.querySelector('#kcSlot2');
    const slot3 = panel.querySelector('#kcSlot3');
    const kcFront = panel.querySelector('#kcFront');
    const kcSide = panel.querySelector('#kcSide');
    const fCtx = kcFront.getContext('2d');
    const sCtx = kcSide.getContext('2d');
    let collageOn = true;

    collageBtn.onclick = () => {
      collageOn = !collageOn;
      collage.style.display = collageOn ? 'grid' : 'none';
      collageBtn.textContent = collageOn ? 'Hide Collage' : '4-Cam Collage';
    };

    function paintCollage() {
      if (collageOn) {
        const frontSrc = document.getElementById('view') || document.querySelector('video');
        if (frontSrc && (frontSrc.width || frontSrc.videoWidth)) {
          const w = 320, h = 180;
          if (kcFront.width !== w) { kcFront.width = w; kcFront.height = h; }
          try { fCtx.drawImage(frontSrc, 0, 0, w, h); } catch {}
        }
        const sideVid = document.querySelector('#sideVideo, video[id*="side"]');
        const sideBones = document.getElementById('sideBones');
        if (sideVid && sideVid.videoWidth) {
          const w = 320, h = 180;
          if (kcSide.width !== w) { kcSide.width = w; kcSide.height = h; }
          try {
            sCtx.drawImage(sideVid, 0, 0, w, h);
            if (sideBones && sideBones.width) sCtx.drawImage(sideBones, 0, 0, w, h);
          } catch {}
        }
      }
      requestAnimationFrame(paintCollage);
    }
    requestAnimationFrame(paintCollage);

    function syncSlots() {
      const list = Array.from(feeds.entries());
      [slot2, slot3].forEach((slot, idx) => {
        const item = list[idx];
        const label = idx === 0 ? '3 · Wi-Fi Cam 1' : '4 · Wi-Fi Cam 2';
        if (!item) {
          slot.innerHTML = `<span>Waiting for Wi-Fi Cam ${idx + 1}…</span><span style="position:absolute;left:6px;bottom:6px;background:rgba(15,20,28,.85);color:#ff744d;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700">${label}</span>`;
          return;
        }
        const [, v] = item;
        slot.innerHTML = '';
        v.video.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block';
        const badge = document.createElement('span');
        badge.textContent = `${idx + 3} · ${v.angle} (Wi-Fi)`;
        badge.style.cssText = 'position:absolute;left:6px;bottom:6px;background:rgba(15,20,28,.85);color:#63ffdb;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700';
        slot.append(v.video, badge);
      });
    }

    window.__kinexExtraCameras = () =>
      Array.from(feeds.entries()).map(([id, v]) => ({ id, angle: v.angle, video: v.video, stream: v.stream }));

    function addFeed(id, angle, stream) {
      const video = document.createElement('video');
      video.autoplay = true;
      video.playsInline = true;
      video.muted = true;
      video.srcObject = stream;
      video.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block';
      feeds.set(id, { angle, video, stream });
      syncSlots();
      status.textContent = `${feeds.size} phone${feeds.size === 1 ? '' : 's'} connected`;
    }

    function removeFeed(id) {
      if (!feeds.has(id)) return;
      feeds.delete(id);
      syncSlots();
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

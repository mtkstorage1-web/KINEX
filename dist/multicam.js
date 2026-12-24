// Zero-app local Wi-Fi WebRTC 4-cam tracker + confidence-weighted fusion for KINEX Motion Lab
(function () {
  const PEER_CDN = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
  const room = String(Math.floor(1000 + Math.random() * 9000));
  const hostId = 'kinex-host-' + room;
  const senderUrl = `${location.origin}/cam.html?room=${room}`;
  const POSE_EDGES = [
    [11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],
    [23,25],[25,27],[24,26],[26,28],[27,29],[29,31],[27,31],[28,30],[30,32],[28,32],
    [0,7],[0,8],[7,11],[8,12]
  ];
  let peer = null;
  let started = false;
  let poseLoader = null;
  const feeds = new Map(); // id -> { angle, video, stream, canvas, ctx, landmarker, world, points, busy, lastTime }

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

  async function createPoseLandmarker() {
    if (!poseLoader) {
      const level = document.getElementById('quality')?.value || 'full';
      poseLoader = (async () => {
        const [{ FilesetResolver, PoseLandmarker }, buf] = await Promise.all([
          import('./vision_bundle.mjs'),
          fetch(`./pose_landmarker_${level}.task`, { cache: 'force-cache' }).then((r) => {
            if (!r.ok) throw new Error('pose model load failed');
            return r.arrayBuffer();
          }),
        ]);
        const files = await FilesetResolver.forVisionTasks('./wasm');
        return { files, PoseLandmarker, modelAssetBuffer: new Uint8Array(buf) };
      })();
    }
    const { files, PoseLandmarker, modelAssetBuffer } = await poseLoader;
    return PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetBuffer },
      runningMode: 'VIDEO',
      numPoses: 1,
    });
  }

  function roleBoost(angle, idx) {
    const a = String(angle || '').toLowerCase();
    // Mac front specializes in upper body (0..22)
    if (a === 'front' && idx <= 22) return 2.2;
    // Lower-Front phone specializes in hips/legs/feet (23..32)
    if (a.includes('lower') && idx >= 23) return 2.4;
    // Side phones boost depth accuracy across whole body
    if (a.includes('side') || a.includes('left') || a.includes('right')) return 1.6;
    return 1.0;
  }

  // Confidence-weighted 4-camera fusion (100% per active independent camera -> up to 400%)
  function fuseAll(samples) {
    const active = samples.filter((s) => s && s.world && s.world.length === 33);
    if (!active.length) return { activeCount: 0, qualityPct: 0, world: null, conf: [] };
    const world = new Array(33);
    const conf = new Array(33);
    for (let i = 0; i < 33; i++) {
      let sx = 0, sy = 0, sz = 0, sv = 0, wSum = 0;
      let szSide = 0, wzSide = 0;
      for (const s of active) {
        const p = s.world[i];
        if (!p) continue;
        const vis = Math.max(0.05, Math.min(1, p.visibility ?? 0.5));
        const boost = roleBoost(s.angle, i);
        const w = vis * vis * boost;
        sx += p.x * w;
        sy += p.y * w;
        sz += p.z * w;
        sv += vis * w;
        wSum += w;
        // Side cameras specialize in true Z depth
        const isSide = /side|left|right/i.test(s.angle || '');
        if (isSide) {
          szSide += p.z * w;
          wzSide += w;
        }
      }
      if (wSum > 0) {
        world[i] = {
          x: sx / wSum,
          y: sy / wSum,
          z: wzSide > 0 ? (szSide / wzSide) * 0.7 + (sz / wSum) * 0.3 : sz / wSum,
          visibility: Math.min(1, sv / wSum),
        };
        conf[i] = Math.min(1, sv / wSum);
      } else {
        world[i] = active[0].world[i];
        conf[i] = 0;
      }
    }
    return {
      activeCount: active.length,
      qualityPct: active.length * 100, // 100xN additive fusion
      world,
      conf,
      cameras: active.map((s) => s.angle),
      timestamp: performance.now(),
    };
  }

  function drawSkeleton(ctx, pts, w, h) {
    if (!pts || !pts.length) return;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#63ffdb';
    for (const [i, j] of POSE_EDGES) {
      const a = pts[i], b = pts[j];
      if (!a || !b || (a.visibility ?? 1) < 0.35 || (b.visibility ?? 1) < 0.35) continue;
      ctx.beginPath();
      ctx.moveTo(a.x * w, a.y * h);
      ctx.lineTo(b.x * w, b.y * h);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    for (const p of pts) {
      if (!p || (p.visibility ?? 1) < 0.35) continue;
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function mount() {
    if (document.getElementById('kinexWifiCams')) return;
    const panel = document.createElement('section');
    panel.id = 'kinexWifiCams';
    panel.style.cssText =
      'margin:0 auto 14px;width:100%;max-width:none;padding:12px 16px;border-radius:14px;background:#141a22;border:1px solid #283444;color:#f1f5f9;font:500 13px/1.4 system-ui,-apple-system,sans-serif;box-sizing:border-box';
    panel.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between">
        <div>
          <strong style="font-size:15px">4-Cam Collage &amp; Independent Multi-Cam Fusion</strong>
          <div style="color:#9fb0c4;font-size:12px">
            Room <b style="color:#63ffdb">${room}</b> · Open
            <a href="${senderUrl}" target="_blank" rel="noopener" style="color:#ff744d">${senderUrl}</a>
            on extra phones · <b id="kwifiFusion" style="color:#63ffdb">Fusion: 0/4 (0%)</b>
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <button id="kwifiFullBtn" style="padding:7px 12px;border-radius:9px;border:1px solid #63ffdb;background:#132a27;color:#63ffdb;font-weight:700;cursor:pointer">
            Fullscreen
          </button>
          <button id="kwifiCollageBtn" style="padding:7px 12px;border-radius:9px;border:1px solid #354458;background:#1f2937;color:#e2e8f0;font-weight:700;cursor:pointer">
            Hide Collage
          </button>
          <button id="kwifiStart" style="padding:7px 14px;border-radius:9px;border:none;background:#ff744d;color:#14181f;font-weight:800;cursor:pointer">
            Enable Wi-Fi Cams
          </button>
          <span id="kwifiStatus" style="font-size:12px;color:#9fb0c4">Off</span>
        </div>
      </div>
      <div id="kwifiCollage" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:10px;height:72vh;min-height:460px">
        <div style="position:relative;border-radius:12px;overflow:hidden;background:#0a0d12;border:1px solid #2b3848;height:100%">
          <canvas id="kcFront" style="width:100%;height:100%;object-fit:cover;display:block"></canvas>
          <span style="position:absolute;left:10px;bottom:10px;background:rgba(15,20,28,.85);color:#fff;padding:4px 10px;border-radius:8px;font-size:12px;font-weight:700">1 · Mac Front (Upper Body)</span>
        </div>
        <div style="position:relative;border-radius:12px;overflow:hidden;background:#0a0d12;border:1px solid #2b3848;height:100%">
          <canvas id="kcSide" style="width:100%;height:100%;object-fit:cover;display:block"></canvas>
          <span style="position:absolute;left:10px;bottom:10px;background:rgba(15,20,28,.85);color:#63ffdb;padding:4px 10px;border-radius:8px;font-size:12px;font-weight:700">2 · Side Phone 1 (Depth)</span>
        </div>
        <div id="kcSlot2" style="position:relative;border-radius:12px;overflow:hidden;background:#0a0d12;border:1px solid #2b3848;height:100%;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:13px">
          <span>Waiting for Side Phone 2…</span>
          <span style="position:absolute;left:10px;bottom:10px;background:rgba(15,20,28,.85);color:#ff744d;padding:4px 10px;border-radius:8px;font-size:12px;font-weight:700">3 · Side Phone 2 (Wi-Fi)</span>
        </div>
        <div id="kcSlot3" style="position:relative;border-radius:12px;overflow:hidden;background:#0a0d12;border:1px solid #2b3848;height:100%;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:13px">
          <span>Waiting for Lower-Body Front Phone…</span>
          <span style="position:absolute;left:10px;bottom:10px;background:rgba(15,20,28,.85);color:#ff744d;padding:4px 10px;border-radius:8px;font-size:12px;font-weight:700">4 · Lower-Front (Wi-Fi)</span>
        </div>
      </div>
      <div id="kwifiBody" style="display:none;margin-top:10px;gap:12px;align-items:center;flex-wrap:wrap">
        <img alt="QR code for phone camera" width="96" height="96"
          style="border-radius:8px;background:#fff;padding:4px"
          src="https://api.qrserver.com/v1/create-qr-code/?size=96x96&data=${encodeURIComponent(senderUrl)}">
        <div style="flex:1;font-size:12px;color:#9fb0c4;min-width:200px">
          Scan QR on extra phones. Each camera runs its own full <b>PoseLandmarker</b> independently — fused into one weighted 3D skeleton (<b>100% × active cams</b>).
        </div>
      </div>
    `;
    const main = document.querySelector('main') || document.body;
    main.prepend(panel);

    const status = panel.querySelector('#kwifiStatus');
    const fusionEl = panel.querySelector('#kwifiFusion');
    const body = panel.querySelector('#kwifiBody');
    const btn = panel.querySelector('#kwifiStart');
    const collage = panel.querySelector('#kwifiCollage');
    const collageBtn = panel.querySelector('#kwifiCollageBtn');
    const fullBtn = panel.querySelector('#kwifiFullBtn');
    const slot2 = panel.querySelector('#kcSlot2');
    const slot3 = panel.querySelector('#kcSlot3');
    const kcFront = panel.querySelector('#kcFront');
    const kcSide = panel.querySelector('#kcSide');
    const fCtx = kcFront.getContext('2d');
    const sCtx = kcSide.getContext('2d');
    let collageOn = true;

    fullBtn.onclick = () => {
      if (!document.fullscreenElement) {
        collage.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    };

    collageBtn.onclick = () => {
      collageOn = !collageOn;
      collage.style.display = collageOn ? 'grid' : 'none';
      collageBtn.textContent = collageOn ? 'Hide Collage' : '4-Cam Collage';
    };

    function syncSlots() {
      const list = Array.from(feeds.entries());
      [slot2, slot3].forEach((slot, idx) => {
        const item = list[idx];
        const fallbackLabel = idx === 0 ? '3 · Side Phone 2 (Wi-Fi)' : '4 · Lower-Front (Wi-Fi)';
        if (!item) {
          slot.innerHTML = `<span>Waiting for Wi-Fi Cam ${idx + 1}…</span><span style="position:absolute;left:6px;bottom:6px;background:rgba(15,20,28,.85);color:#ff744d;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700">${fallbackLabel}</span>`;
          return;
        }
        const [, f] = item;
        slot.innerHTML = '';
        f.video.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block';
        f.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;pointer-events:none';
        const badge = document.createElement('span');
        badge.textContent = `${idx + 3} · ${f.angle} (Live)`;
        badge.style.cssText = 'position:absolute;left:10px;bottom:10px;background:rgba(15,20,28,.85);color:#63ffdb;padding:4px 10px;border-radius:8px;font-size:12px;font-weight:700;z-index:2';
        slot.append(f.video, f.canvas, badge);
        f.video.play().catch(() => {});
      });
    }

    function loop(now) {
      const samples = [];
      // 1. Front Mac mirror (clear + draw live video + skeleton overlay cleanly)
      const frontVideo = document.getElementById('framed') || document.querySelector('video');
      const frontSkel = document.getElementById('view');
      if ((frontVideo && (frontVideo.width || frontVideo.videoWidth)) || (frontSkel && frontSkel.width)) {
        if (collageOn) {
          const w = 640, h = 360;
          if (kcFront.width !== w) { kcFront.width = w; kcFront.height = h; }
          fCtx.clearRect(0, 0, w, h);
          try {
            if (frontVideo && (frontVideo.width || frontVideo.videoWidth)) fCtx.drawImage(frontVideo, 0, 0, w, h);
            if (frontSkel && frontSkel.width) fCtx.drawImage(frontSkel, 0, 0, w, h);
          } catch {}
        }
        if (window.__kinexFrontWorld) samples.push({ angle: 'Front', world: window.__kinexFrontWorld });
      }
      // 2. Side Phone 1 mirror
      const sideVid = document.querySelector('#sideVideo, video[id*="side"]');
      const sideBones = document.getElementById('sideBones');
      if (sideVid && sideVid.videoWidth) {
        if (collageOn) {
          const w = 640, h = 360;
          if (kcSide.width !== w) { kcSide.width = w; kcSide.height = h; }
          sCtx.clearRect(0, 0, w, h);
          try {
            sCtx.drawImage(sideVid, 0, 0, w, h);
            if (sideBones && sideBones.width) sCtx.drawImage(sideBones, 0, 0, w, h);
          } catch {}
        }
        if (window.__kinexSideWorld) samples.push({ angle: 'Side', world: window.__kinexSideWorld });
      }
      // 3 & 4. Independent PoseLandmarker overlay on each live DOM Wi-Fi <video>
      for (const f of feeds.values()) {
        if (f.video.readyState >= 2 && f.video.videoWidth) {
          const w = 640, h = 360;
          if (f.canvas.width !== w) { f.canvas.width = w; f.canvas.height = h; }
          if (f.landmarker && !f.busy && now - f.lastTime >= 120 && f.video.currentTime !== f.lastVideoTime) {
            f.busy = true;
            f.lastTime = now;
            f.lastVideoTime = f.video.currentTime;
            try {
              const res = f.landmarker.detectForVideo(f.video, now);
              f.points = res?.landmarks?.[0] || null;
              f.world = res?.worldLandmarks?.[0] || null;
            } catch {}
            f.busy = false;
          }
          if (collageOn) {
            f.ctx.clearRect(0, 0, w, h);
            if (f.points) drawSkeleton(f.ctx, f.points, w, h);
          }
          if (f.world) samples.push({ angle: f.angle, world: f.world });
        }
      }
      const fused = fuseAll(samples);
      window.__kinexFusedPose = fused;
      if (fusionEl) {
        const activeTotal = Math.max(
          fused.activeCount,
          (frontVideo && (frontVideo.width || frontVideo.videoWidth) ? 1 : 0) +
            (sideVid && sideVid.videoWidth ? 1 : 0) +
            feeds.size,
        );
        fusionEl.textContent = `Fusion: ${fused.activeCount || activeTotal}/4 active (${(fused.activeCount || activeTotal) * 100}% combined)`;
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);

    window.__kinexFuse4 = () => window.__kinexFusedPose;
    window.__kinexExtraCameras = () =>
      Array.from(feeds.entries()).map(([id, v]) => ({
        id,
        angle: v.angle,
        video: v.video,
        stream: v.stream,
        world: v.world,
        points: v.points,
      }));

    async function addFeed(id, angle, stream) {
      const video = document.createElement('video');
      video.autoplay = true;
      video.playsInline = true;
      video.muted = true;
      video.srcObject = stream;
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 180;
      const ctx = canvas.getContext('2d');
      const entry = {
        angle,
        video,
        stream,
        canvas,
        ctx,
        landmarker: null,
        points: null,
        world: null,
        busy: false,
        lastTime: 0,
      };
      feeds.set(id, entry);
      syncSlots();
      status.textContent = `${feeds.size} phone${feeds.size === 1 ? '' : 's'} connected (loading tracker…)`;
      try {
        entry.landmarker = await createPoseLandmarker();
        status.textContent = `${feeds.size} phone${feeds.size === 1 ? '' : 's'} tracking independently`;
      } catch (e) {
        status.textContent = `${feeds.size} phone connected (tracker error: ${e.message})`;
      }
    }

    function removeFeed(id) {
      const f = feeds.get(id);
      if (!f) return;
      try { f.landmarker?.close(); } catch {}
      feeds.delete(id);
      syncSlots();
      status.textContent = feeds.size
        ? `${feeds.size} phone${feeds.size === 1 ? '' : 's'} tracking`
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
          const angle = call.metadata?.angle || 'Side';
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

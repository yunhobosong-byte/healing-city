// =====================================================================
// UI: 타이틀(이름·외모) · HUD · 알림 · ESC 메뉴(저장) · 공통 창(panel)
// =====================================================================
(function (HC) {
  'use strict';
  const $ = HC.$, el = HC.el;

  HC.UI = class {
    constructor(game) {
      this.g = game;
      this.root = $('ui');
      this.stack = [];          // 열린 창들
      this.toasts = $('toasts');
      this._helpOn = false;
    }
    isOpen() { return this.stack.length > 0; }
    pausesTime() { return this.stack.some((p) => p.pause); }

    // ---------------- 공통 창 ----------------
    // open({ id, title, sub, wide, pause, render(body, panel), onClose, tabs:[{id,label}], tab })
    open(o) {
      // 같은 id 창이 있으면 닫고 새로
      if (o.id) this.stack.filter((p) => p.id === o.id).forEach((p) => this.close(p));
      const wrap = el('div', 'panel-wrap');
      const box = el('div', 'panel' + (o.wide ? ' wide' : '') + (o.tall ? ' tall' : ''));
      const head = el('div', 'panel-head');
      head.innerHTML = `<div><h2>${o.title || ''}</h2>${o.sub ? `<div class="sub">${o.sub}</div>` : ''}</div>`;
      const x = el('button', 'x', '✕'); x.title = '닫기 (Esc)';
      head.appendChild(x);
      box.appendChild(head);
      const tabs = el('div', 'tabs');
      const body = el('div', 'panel-body');
      if (o.tabs) box.appendChild(tabs);
      box.appendChild(body);
      wrap.appendChild(box);
      this.root.appendChild(wrap);
      const panel = Object.assign({ wrap, box, body, head, tabsEl: tabs, pause: o.pause !== false }, o);
      panel.tab = o.tab || (o.tabs && o.tabs[0].id);
      panel.refresh = () => {
        if (o.tabs) {
          tabs.innerHTML = '';
          for (const t of o.tabs) { const b = el('button', 'tab' + (t.id === panel.tab ? ' on' : ''), t.label); b.onclick = () => { panel.tab = t.id; panel.refresh(); }; tabs.appendChild(b); }
        }
        const st = body.scrollTop;
        body.innerHTML = '';
        o.render(body, panel);
        body.scrollTop = st;
      };
      panel.setSub = (s) => { const d = head.querySelector('.sub'); if (d) d.innerHTML = s; else head.firstChild.insertAdjacentHTML('beforeend', `<div class="sub">${s}</div>`); };
      x.onclick = () => this.close(panel);
      wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) this.close(panel); });
      this.stack.push(panel);
      panel.refresh();
      this.g.input.blocked = true;
      this.g.input.unlock();
      return panel;
    }
    close(panel) {
      panel = panel || this.stack[this.stack.length - 1];
      if (!panel) return;
      const i = this.stack.indexOf(panel); if (i < 0) return;
      this.stack.splice(i, 1);
      panel.wrap.remove();
      if (panel.onClose) panel.onClose();
      if (!this.stack.length) { this.g.input.blocked = false; if (this.g.state === 'play') this.g.input.lock(); }
    }
    closeAll() { while (this.stack.length) this.close(this.stack[this.stack.length - 1]); }
    refreshAll() { for (const p of this.stack) p.refresh(); }

    // 작은 확인/알림 창
    confirm(title, msg, yes, no, labels) {
      labels = labels || ['확인', '취소'];
      const p = this.open({
        title, render: (b) => {
          b.innerHTML = `<p class="msg">${msg}</p>`;
          const row = el('div', 'btnrow');
          const y = el('button', 'btn primary', labels[0]); y.onclick = () => { this.close(p); if (yes) yes(); };
          row.appendChild(y);
          if (labels[1]) { const n = el('button', 'btn', labels[1]); n.onclick = () => { this.close(p); if (no) no(); }; row.appendChild(n); }
          b.appendChild(row);
        }
      });
      return p;
    }
    // 숫자 입력 창
    askNumber(title, msg, def, max, cb, unit) {
      const p = this.open({
        title, render: (b) => {
          b.innerHTML = `<p class="msg">${msg}</p><div class="numrow"><input type="number" id="askn" min="0" ${max != null ? `max="${max}"` : ''} value="${def}"> <span>${unit || ''}</span></div>`;
          const row = el('div', 'btnrow');
          if (max != null) { const m = el('button', 'btn', '최대'); m.onclick = () => { b.querySelector('#askn').value = Math.floor(max); }; row.appendChild(m); }
          const y = el('button', 'btn primary', '확인'); y.onclick = () => { const v = Math.floor(Number(b.querySelector('#askn').value) || 0); this.close(p); cb(v); };
          row.appendChild(y);
          b.appendChild(row);
          setTimeout(() => { const i = b.querySelector('#askn'); if (i) { i.focus(); i.select(); i.onkeydown = (e) => { if (e.key === 'Enter') y.click(); }; } }, 30);
        }
      });
    }

    toast(msg, sec) {
      const t = el('div', 'toast', msg);
      this.toasts.appendChild(t);
      while (this.toasts.children.length > 5) this.toasts.firstChild.remove();
      setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, (sec || 2.6) * 1000);
    }
    // 화면 전체 페이드 (이동·잠자기)
    fade(cb, label) {
      const f = $('fade');
      f.textContent = label || '';
      f.classList.add('on');
      setTimeout(() => { try { cb(); } finally { setTimeout(() => f.classList.remove('on'), 350); } }, 450);
    }

    // ---------------- 타이틀 ----------------
    showTitle() {
      const t = $('title');
      t.classList.remove('hidden');
      const save = HC.Life.readSave();
      const cont = $('btn-continue');
      if (save) { cont.classList.remove('hidden'); cont.innerHTML = `이어하기 <small>${save.name} · ${HC.wonShort(save.money)} · ${save.dateStr || ''}</small>`; }
      else cont.classList.add('hidden');
      cont.onclick = () => { t.classList.add('hidden'); this.g.continueGame(save); };
      if ($('btn-settings')) $('btn-settings').onclick = () => { if (HC.settings) HC.settings.open(this.g); };
      $('btn-new').onclick = () => {
        if (save) this.confirm('새로 시작', '저장된 게임이 있어요. 새로 시작하면 덮어쓰게 됩니다. 계속할까요?', () => this._creator(), null, ['새로 시작', '취소']);
        else this._creator();
      };
    }
    _creator() {
      $('title').classList.add('hidden');
      const c = $('creator'); c.classList.remove('hidden');
      const look = Object.assign({}, HC.DEFAULT_LOOK);
      const prev = HC.makePerson(look);
      // 미리보기 렌더러
      const cv = $('cr-canvas');
      const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
      r.setPixelRatio(Math.min(devicePixelRatio, 2));
      r.outputEncoding = THREE.sRGBEncoding;
      const sc = new THREE.Scene();
      sc.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 0.9));
      const dl = new THREE.DirectionalLight(0xffffff, 0.9); dl.position.set(2, 4, 3); sc.add(dl);
      sc.add(prev.root);
      const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 1.25, 4.6); cam.lookAt(0, 0.95, 0);
      let alive = true, ang = 0;
      const spin = () => { if (!alive) return; requestAnimationFrame(spin); ang += 0.01; prev.root.rotation.y = Math.sin(ang) * 0.6; r.setSize(cv.clientWidth, cv.clientHeight, false); cam.aspect = cv.clientWidth / cv.clientHeight; cam.updateProjectionMatrix(); r.render(sc, cam); };
      spin();
      const opts = {
        skin: [0xf6d3b3, 0xf1c7a0, 0xe8b48c, 0xd9a173, 0xc98e62, 0x8d5a3b],
        hair: [0x1b1410, 0x3b2a1e, 0x5a3b26, 0x8a6a4a, 0xd0b080, 0xb34a2a, 0x777777, 0x4a5bd0, 0xe58fb8],
        hairStyle: [['short', '짧은 머리'], ['long', '긴 머리'], ['bob', '단발'], ['bun', '올림머리'], ['curly', '곱슬'], ['bald', '삭발']],
        top: [0xf5f5f4, 0x1f2937, 0x2563eb, 0xdc2626, 0x16a34a, 0xf59e0b, 0x9333ea, 0xec4899, 0x0ea5e9, 0xfef3c7],
        topStyle: [['tee', '티셔츠'], ['shirt', '셔츠'], ['hoodie', '후드티'], ['dress', '원피스']],
        bottom: [0x1f2937, 0x3b4a6b, 0x111827, 0x6b7280, 0xd6c7a1, 0x1e3a8a, 0x7f1d1d],
        bottomStyle: [['pants', '긴 바지'], ['shorts', '반바지'], ['skirt', '치마']],
        shoes: [0xffffff, 0x111111, 0x6b4f3a, 0x9ca3af, 0xdc2626]
      };
      const labels = { skin: '피부', hair: '머리 색', hairStyle: '머리 모양', top: '상의 색', topStyle: '상의', bottom: '하의 색', bottomStyle: '하의', shoes: '신발' };
      const box = $('cr-opts'); box.innerHTML = '';
      for (const k of Object.keys(opts)) {
        const row = el('div', 'cr-row', `<label>${labels[k]}</label>`);
        const list = el('div', 'cr-list');
        for (const v of opts[k]) {
          const val = Array.isArray(v) ? v[0] : v;
          const b = el('button', 'cr-opt' + (look[k] === val ? ' on' : ''));
          if (Array.isArray(v)) b.textContent = v[1]; else b.style.background = '#' + val.toString(16).padStart(6, '0');
          b.onclick = () => { look[k] = val; prev.setLook(look); list.querySelectorAll('.cr-opt').forEach((x) => x.classList.remove('on')); b.classList.add('on'); };
          list.appendChild(b);
        }
        const gl = k === 'shoes' ? (() => { const gb = el('button', 'cr-opt', '안경'); gb.onclick = () => { look.glasses = !look.glasses; gb.classList.toggle('on', look.glasses); prev.setLook(look); }; return gb; })() : null;
        if (gl) list.appendChild(gl);
        row.appendChild(list); box.appendChild(row);
      }
      const nameIn = $('cr-name');
      nameIn.value = '';
      setTimeout(() => nameIn.focus(), 50);
      const go = () => {
        const name = nameIn.value.trim().slice(0, 10);
        if (!name) { nameIn.classList.add('shake'); setTimeout(() => nameIn.classList.remove('shake'), 500); nameIn.focus(); return; }
        alive = false; r.dispose();
        c.classList.add('hidden');
        this.g.startNew(name, look);
      };
      $('cr-start').onclick = go;
      nameIn.onkeydown = (e) => { if (e.key === 'Enter') go(); };
      $('cr-back').onclick = () => { alive = false; r.dispose(); c.classList.add('hidden'); this.showTitle(); };
    }

    // ---------------- ESC 메뉴 ----------------
    showPause() {
      if (this.stack.some((p) => p.id === 'pause')) return;
      const g = this.g, L = g.life;
      const p = this.open({
        id: 'pause', title: '⏸ 일시정지', sub: `${L.s.name} · ${g.clock.dateStr()} ${g.clock.timeStr()}`,
        render: (b) => {
          const mk = (label, cls, fn) => { const x = el('button', 'btn big ' + (cls || ''), label); x.onclick = fn; b.appendChild(x); };
          mk('▶ 계속하기', 'primary', () => this.close(p));
          mk('💾 저장하기', '', () => { L.save(); this.toast('저장했어요 💾'); p.setSub(`마지막 저장: ${g.clock.dateStr()} ${g.clock.timeStr()}`); });
          mk('🚪 저장하고 나가기', '', () => { L.save(); this.closeAll(); g.input.unlock(); location.reload(); });
          mk('❓ 조작법', '', () => this.showHelpPanel());
          mk('⚙️ 설정 (화질 · 소리 · 마우스)', '', () => { if (HC.settings) HC.settings.open(g); });
          mk('🔊 소리 ' + (HC.sound && HC.sound.muted ? '켜기' : '끄기'), '', () => { if (HC.sound) HC.sound.toggle(); p.refresh(); });
          b.insertAdjacentHTML('beforeend', `<p class="hint">자동 저장은 매일 아침 6시에 됩니다.</p>`);
        }
      });
    }
    showHelpPanel() {
      this.open({
        title: '조작법', render: (b) => {
          b.innerHTML = `<table class="keys">
<tr><td>W A S D</td><td>걷기 · Shift 달리기 · Space 점프</td></tr>
<tr><td>마우스</td><td>둘러보기 · 휠 카메라 거리 · V 1인칭/3인칭</td></tr>
<tr><td>E</td><td>문 열기 · 사용하기 · 말 걸기 · 앉기</td></tr>
<tr><td>F</td><td>내 차/배 타기 · 내리기</td></tr>
<tr><td>Tab / I</td><td>가방</td></tr>
<tr><td>P</td><td>휴대폰 (주식 · 은행 · 지도 · 배달 · 메시지)</td></tr>
<tr><td>M</td><td>지도 · 버스/지하철 노선</td></tr>
<tr><td>L</td><td>반려동물 목줄 (산책 데려가기/집에 두기)</td></tr>
<tr><td>Esc</td><td>메뉴 · 저장하기 · 저장하고 나가기</td></tr>
<tr><td>H</td><td>도움말 켜기/끄기</td></tr></table>`;
        }
      });
    }
    toggleHelp() { this._helpOn = !this._helpOn; $('help').classList.toggle('hidden', !this._helpOn); }

    // ---------------- HUD ----------------
    hud(on) { $('hud').classList.toggle('hidden', !on); }
    // 오른쪽 위 원형 미니맵 (북쪽이 위, 반경 약 110m)
    drawMinimap() {
      const g = this.g, wrap = HC.$('h-mini'), cv = HC.$('minimap');
      if (!wrap || !cv) return;
      const W = g.world;
      if (g.interior || !W || !W.bounds || !g.life.mapBase) { wrap.classList.add('hidden'); return; }
      wrap.classList.remove('hidden');
      const base = g.life.mapBase(W), B = W.bounds, x = cv.getContext('2d'), S = cv.width;
      const me = g.vehicle ? g.vehicle.mesh.position : g.pos;
      const span = g.vehicle ? 320 : 220, k = S / span;
      const X = (wx) => S / 2 + (wx - me.x) * k, Z = (wz) => S / 2 + (wz - me.z) * k;
      x.fillStyle = '#cfe0bd'; x.fillRect(0, 0, S, S);
      x.drawImage(base.cv, (me.x - span / 2 - B.x0) * base.k, (me.z - span / 2 - B.z0) * base.k, span * base.k, span * base.k, 0, 0, S, S);
      const pts = W.points || [];
      for (const p of pts) {
        if (Math.abs(p.x - me.x) > span / 2 || Math.abs(p.z - me.z) > span / 2) continue;
        if (p.kind === 'door') { const t = p.data && p.data.type; x.fillStyle = t === 'house' || t === 'apt' ? '#94a3b8' : '#2563eb'; x.fillRect(X(p.x) - 2.5, Z(p.z) - 2.5, 5, 5); }
        else if (p.kind === 'bus' || p.kind === 'subway' || p.kind === 'gas') { x.font = '11px sans-serif'; x.textAlign = 'center'; x.fillText(p.kind === 'bus' ? '🚌' : p.kind === 'subway' ? '🚇' : '⛽', X(p.x), Z(p.z) + 4); }
      }
      if (g.life._isMyHome) for (const p of pts) if (p.kind === 'door' && g.life._isMyHome(p)) { x.font = '14px sans-serif'; x.textAlign = 'center'; x.fillText('⭐', HC.clamp(X(p.x), 8, S - 8), HC.clamp(Z(p.z), 8, S - 8) + 5); }
      for (const c of g.life.s.cars || []) { const m = g.life.carMeshes && g.life.carMeshes.get(c.uid); if (m && m.parent && (!g.vehicle || g.vehicle.mesh !== m)) { x.font = '12px sans-serif'; x.textAlign = 'center'; x.fillText('🚗', HC.clamp(X(m.position.x), 8, S - 8), HC.clamp(Z(m.position.z), 8, S - 8) + 4); } }
      if (g.waypoint) { x.font = '16px sans-serif'; x.textAlign = 'center'; x.fillText('📍', HC.clamp(X(g.waypoint.x), 10, S - 10), HC.clamp(Z(g.waypoint.z), 14, S - 4)); }
      // 나 (바라보는 방향 화살표)
      const a = g.yaw; x.save(); x.translate(S / 2, S / 2); x.rotate(-a);
      x.fillStyle = '#ef4444'; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -10); x.lineTo(7, 7); x.lineTo(0, 3); x.lineTo(-7, 7); x.closePath(); x.fill(); x.stroke(); x.restore();
    }
    update(dt) {
      const g = this.g, L = g.life, s = L.s;
      if (!s || g.state !== 'play') return;
      this._t = (this._t || 0) + dt;
      this._mm = (this._mm || 0) + dt;
      if (this._mm > 0.1) { this._mm = 0; this.drawMinimap(); }
      if (this._t > 0.2) {
        this._t = 0;
        const c = g.clock;
        const wIcon = { clear: c.hour > 6 && c.hour < 19 ? '☀️' : '🌙', cloudy: '☁️', rain: '🌧️', snow: '❄️' }[g.sky.weather];
        $('h-time').textContent = c.timeStr();
        $('h-date').textContent = `${c.month}월 ${c.dayOfMonth}일 (${c.weekday}) · ${c.seasonKo} · ${c.partOfDay()} ${wIcon}`;
        $('h-money').textContent = HC.won(s.money);
        const place = g.interior ? g.interior.name : (L.placeName ? L.placeName() : '');
        $('h-place').textContent = place || '';
        for (const k of ['hunger', 'thirst', 'energy', 'mood']) {
          const v = Math.round(s[k]); const bar = $('h-' + k);
          bar.style.width = v + '%'; bar.parentElement.classList.toggle('low', v < 25);
          bar.parentElement.title = { hunger: '배부름', thirst: '수분', energy: '체력', mood: '기분' }[k] + ' ' + v;
        }
        const job = L.jobLine ? L.jobLine() : '';
        $('h-job').textContent = job;
        const wp = g.waypoint, way = $('h-way');
        if (wp && !g.interior) {
          const me = g.vehicle ? g.vehicle.mesh.position : g.pos;
          const dx = wp.x - me.x, dz = wp.z - me.z, d = Math.hypot(dx, dz);
          if (d < 6) { g.waypoint = null; way.classList.add('hidden'); this.toast(`📍 ${wp.name || '목적지'} 도착!`); }
          else {
            const ang = Math.atan2(dx, dz) - (g.yaw + Math.PI);
            const arrows = ['⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️'];
            const k = ((Math.round(-ang / (Math.PI / 4)) % 8) + 8) % 8;
            way.classList.remove('hidden'); way.textContent = `${arrows[k]} 📍 ${wp.name || ''} ${Math.round(d)}m`;
          }
        } else way.classList.add('hidden');
        const car = g.vehicle && g.vehicle.car;
        const vh = $('h-vehicle');
        if (g.vehicle) {
          vh.classList.remove('hidden');
          vh.innerHTML = `${Math.round(Math.abs(g.vehicle.speed) * 3.6)} km/h` + (car ? ` · ${car.fuelType === 'electric' ? '🔌' : '⛽'} ${car.fuel.toFixed(1)}/${car.tank}${car.fuelType === 'electric' ? 'kWh' : 'L'}` : '');
        } else vh.classList.add('hidden');
      }
      // 상호작용 안내
      const pr = $('prompt');
      const n = g.near;
      if (n && !this.isOpen()) {
        pr.classList.remove('hidden');
        pr.innerHTML = `<b>E</b> ${HC.Life.pointLabel(n, g)}`;
      } else if (g.life.nearMyCar && !g.vehicle && !g.interior && !this.isOpen() && g.life.nearMyCar(g.pos)) {
        pr.classList.remove('hidden'); pr.innerHTML = `<b>F</b> 내 차 타기`;
      } else pr.classList.add('hidden');
    }

    // 다른 파일(life/shops)이 채우는 창들
    openBag() { this.g.life.openBag(); }
    openPhone() { this.g.life.openPhone(); }
    openMap() { this.g.life.openMap(); }
  };
})(window.HC);

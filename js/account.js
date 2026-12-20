// =====================================================================
// 계정 · 저장 슬롯 · 클라우드 동기화
//  · 저장 슬롯 6칸 (계정마다 따로, 게스트도 이 기기에 저장 가능)
//  · HC.CLOUD 가 설정돼 있으면 Firebase(REST) 계정 → 어느 기기에서든 로그인해 이어하기
//  · 아니면 이 브라우저 안의 로컬 계정 (비밀번호는 소금 섞은 SHA-256 해시로만 저장)
//  · 저장 파일 내보내기/가져오기 (기기 간 수동 이동)
// =====================================================================
(function (HC) {
  'use strict';
  const MAX = 6;
  const OLD_KEY = 'haru-city-save-v1';
  const K_USERS = 'haru-accounts', K_SESSION = 'haru-session';
  const rj = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const wj = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  async function sha(text) {
    if (window.crypto && crypto.subtle && window.TextEncoder) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let r = 0; r < 64; r++) for (let i = 0; i < text.length; i++) { h1 = Math.imul(h1 ^ text.charCodeAt(i), 16777619) >>> 0; h2 = Math.imul(h2 ^ (h1 >>> 7), 2246822519) >>> 0; }
    return h1.toString(16) + h2.toString(16);
  }
  const salt = () => Array.from((window.crypto && crypto.getRandomValues) ? crypto.getRandomValues(new Uint8Array(12)) : new Array(12).fill(0).map(() => Math.random() * 256 | 0)).map((b) => b.toString(16).padStart(2, '0')).join('');
  // 아이디(한글 가능) → Firebase 용 이메일 (utf-8 hex)
  const idEmail = (name) => 'u' + Array.from(new TextEncoder().encode(name)).map((b) => b.toString(16).padStart(2, '0')).join('') + '@harucity.game';

  const metaOf = (d) => d ? { name: d.name, money: d.money, dateStr: d.dateStr || '', world: d.worldId || 'korea', t: d.lastSaveReal || 0 } : null;

  // ---------------- Firebase REST ----------------
  const Cloud = {
    on() { return !!(HC.CLOUD && HC.CLOUD.apiKey && HC.CLOUD.projectId); },
    async _auth(path, body) {
      const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${path}?key=${HC.CLOUD.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) { const m = (j.error && j.error.message) || '오류'; throw new Error(m); }
      return j;
    },
    async signUp(name, pw) { return this._auth('signUp', { email: idEmail(name), password: pw, returnSecureToken: true }); },
    async signIn(name, pw) { return this._auth('signInWithPassword', { email: idEmail(name), password: pw, returnSecureToken: true }); },
    async refresh(sess) {
      const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${HC.CLOUD.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(sess.refresh) });
      const j = await r.json();
      if (!r.ok) throw new Error('세션 만료');
      sess.token = j.id_token; sess.refresh = j.refresh_token; sess.exp = Date.now() + (+j.expires_in - 60) * 1000;
      wj(K_SESSION, sess);
    },
    base(sess) { return `https://firestore.googleapis.com/v1/projects/${HC.CLOUD.projectId}/databases/(default)/documents/users/${sess.uid}/slots`; },
    async req(sess, url, opt) {
      if (!sess.exp || Date.now() > sess.exp) await this.refresh(sess);
      opt = Object.assign({ headers: {} }, opt || {});
      opt.headers = Object.assign({ Authorization: 'Bearer ' + sess.token, 'Content-Type': 'application/json' }, opt.headers);
      let r = await fetch(url, opt);
      if (r.status === 401) { await this.refresh(sess); opt.headers.Authorization = 'Bearer ' + sess.token; r = await fetch(url, opt); }
      return r;
    },
    async list(sess) {
      const r = await this.req(sess, this.base(sess) + '?pageSize=20');
      if (!r.ok) throw new Error('불러오기 실패 (' + r.status + ')');
      const j = await r.json();
      const out = {};
      for (const d of j.documents || []) {
        const id = d.name.split('/').pop(), f = d.fields || {};
        out[id] = { t: +(f.t && f.t.integerValue || 0), data: f.data ? f.data.stringValue : null, deleted: !!(f.deleted && f.deleted.booleanValue) };
      }
      return out;
    },
    async put(sess, slot, json, t) {
      const body = { fields: { t: { integerValue: String(t) }, data: { stringValue: json || '' }, deleted: { booleanValue: !json } } };
      const r = await this.req(sess, `${this.base(sess)}/s${slot}`, { method: 'PATCH', body: JSON.stringify(body) });
      if (!r.ok) throw new Error('클라우드 저장 실패 (' + r.status + ')');
    }
  };

  // ---------------- 저장소 ----------------
  const ST = HC.store = {
    MAX,
    user: null,      // 로그인한 아이디 (null = 게스트)
    cloud: false,    // 클라우드 계정인지
    slot: null,      // 지금 플레이 중인 슬롯 (1~6)
    syncState: '',   // '', 'sync', 'ok', 'err'
    cloudOn: () => Cloud.on(),

    init() {
      const s = rj(K_SESSION, null);
      if (s && s.user) {
        if (s.cloud && Cloud.on()) { this.user = s.user; this.cloud = true; this._sess = s; }
        else if (!s.cloud && rj(K_USERS, {})[s.user]) { this.user = s.user; this.cloud = false; }
      }
      // 예전 버전(슬롯 하나) 저장 → 게스트 1번 슬롯으로 옮김
      try {
        const old = localStorage.getItem(OLD_KEY);
        if (old && !localStorage.getItem(this._key(1, null))) { localStorage.setItem(this._key(1, null), old); }
        if (old) localStorage.removeItem(OLD_KEY);
      } catch (e) { /* 무시 */ }
    },
    _key(i, user) { return `haru-save:${user === undefined ? (this.user || 'guest') : (user || 'guest')}:${i}`; },
    who() { return this.user ? this.user : '게스트'; },

    read(i) { try { const t = localStorage.getItem(this._key(i)); return t ? JSON.parse(t) : null; } catch (e) { return null; } },
    list() { const a = []; for (let i = 1; i <= MAX; i++) a.push({ slot: i, meta: metaOf(this.read(i)) }); return a; },
    latest() { let b = null; for (const x of this.list()) if (x.meta && (!b || x.meta.t > b.meta.t)) b = x; return b; },
    firstEmpty() { const e = this.list().find((x) => !x.meta); return e ? e.slot : null; },
    write(i, data) {
      const json = JSON.stringify(data);
      try { localStorage.setItem(this._key(i), json); } catch (e) { return '저장 공간이 부족해요: ' + e.message; }
      if (this.cloud) this._push(i, json, data.lastSaveReal || Date.now());
      return null;
    },
    remove(i) {
      try { localStorage.removeItem(this._key(i)); } catch (e) { /* 무시 */ }
      if (this.cloud) this._push(i, '', Date.now());
    },
    _pushQ: Promise.resolve(),
    _push(i, json, t) {
      this.syncState = 'sync'; this._onSync();
      this._pushQ = this._pushQ.then(() => Cloud.put(this._sess, i, json, t)).then(() => { this.syncState = 'ok'; this._onSync(); }, (e) => { this.syncState = 'err'; this.syncErr = e.message; this._onSync(); });
      return this._pushQ;
    },
    _onSync() { if (this.onSync) this.onSync(this.syncState); },
    // 클라우드 ↔ 이 기기: 시간이 더 최근인 쪽으로 맞춤
    async pull() {
      if (!this.cloud) return;
      this.syncState = 'sync'; this._onSync();
      try {
        const rem = await Cloud.list(this._sess);
        for (let i = 1; i <= MAX; i++) {
          const r = rem['s' + i], local = this.read(i), lt = local ? local.lastSaveReal || 0 : 0;
          if (r && r.t > lt) {
            if (r.deleted || !r.data) { try { localStorage.removeItem(this._key(i)); } catch (e) { /* 무시 */ } }
            else { try { localStorage.setItem(this._key(i), r.data); } catch (e) { /* 무시 */ } }
          } else if (local && (!r || lt > r.t)) await Cloud.put(this._sess, i, JSON.stringify(local), lt);
        }
        this.syncState = 'ok';
      } catch (e) { this.syncState = 'err'; this.syncErr = e.message; }
      this._onSync();
    },

    // ---------------- 계정 ----------------
    async register(name, pw) {
      name = (name || '').trim();
      if (!/^[A-Za-z0-9가-힣_]{2,16}$/.test(name)) return '아이디는 2~16자 (한글 · 영문 · 숫자 · _)';
      if ((pw || '').length < 6) return '비밀번호는 6자 이상';
      if (Cloud.on()) {
        try { const j = await Cloud.signUp(name, pw); this._cloudSession(name, j); }
        catch (e) { return /EMAIL_EXISTS/.test(e.message) ? '이미 있는 아이디예요' : /WEAK_PASSWORD/.test(e.message) ? '비밀번호가 너무 쉬워요' : '회원가입 실패: ' + e.message; }
        await this._adoptGuest();
        await this.pull();
        return null;
      }
      const users = rj(K_USERS, {});
      if (users[name]) return '이미 있는 아이디예요';
      const s = salt();
      users[name] = { salt: s, hash: await sha(s + ':' + pw), created: Date.now() };
      if (!wj(K_USERS, users)) return '저장 공간이 부족해요';
      this.user = name; this.cloud = false; wj(K_SESSION, { user: name, cloud: false });
      await this._adoptGuest();
      return null;
    },
    async login(name, pw) {
      name = (name || '').trim();
      if (!name || !pw) return '아이디와 비밀번호를 입력하세요';
      if (Cloud.on()) {
        try { const j = await Cloud.signIn(name, pw); this._cloudSession(name, j); }
        catch (e) { return /INVALID|NOT_FOUND|PASSWORD/.test(e.message) ? '아이디 또는 비밀번호가 틀렸어요' : /TOO_MANY/.test(e.message) ? '잠시 후 다시 시도하세요' : '로그인 실패: ' + e.message; }
        await this.pull();
        return null;
      }
      const u = rj(K_USERS, {})[name];
      if (!u) return '없는 아이디예요 (이 기기에서 만든 계정만 있어요)';
      if ((await sha(u.salt + ':' + pw)) !== u.hash) return '비밀번호가 틀렸어요';
      this.user = name; this.cloud = false; wj(K_SESSION, { user: name, cloud: false });
      return null;
    },
    _cloudSession(name, j) {
      this._sess = { user: name, cloud: true, uid: j.localId, token: j.idToken, refresh: j.refreshToken, exp: Date.now() + (+j.expiresIn - 60) * 1000 };
      wj(K_SESSION, this._sess);
      this.user = name; this.cloud = true;
    },
    // 회원가입 직후: 게스트로 하던 저장을 새 계정 빈 칸으로 가져옴
    async _adoptGuest() {
      for (let i = 1; i <= MAX; i++) {
        let g = null; try { g = localStorage.getItem(this._key(i, null)); } catch (e) { /* 무시 */ }
        if (!g) continue;
        const to = this.firstEmpty();
        if (!to) break;
        try { localStorage.setItem(this._key(to), g); localStorage.removeItem(this._key(i, null)); } catch (e) { /* 무시 */ }
        if (this.cloud) { try { const d = JSON.parse(g); await Cloud.put(this._sess, to, g, d.lastSaveReal || Date.now()); } catch (e) { /* 무시 */ } }
      }
    },
    logout() { this.user = null; this.cloud = false; this._sess = null; this.slot = null; try { localStorage.removeItem(K_SESSION); } catch (e) { /* 무시 */ } },

    // ---------------- 파일 내보내기 / 가져오기 ----------------
    exportSlot(i) {
      const d = this.read(i); if (!d) return;
      const blob = new Blob([JSON.stringify({ haruCity: 1, save: d })], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `하루시티_${(d.name || 'save').replace(/[^\w가-힣]/g, '')}_${i}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
    importFile(i, done) {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = () => {
        const f = inp.files && inp.files[0]; if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          try {
            const j = JSON.parse(rd.result), d = j && j.save ? j.save : j;
            if (!d || !d.name || d.money == null || !d.clock) throw new Error('하루 시티 저장 파일이 아니에요');
            d.lastSaveReal = Date.now();
            done(this.write(i, d));
          } catch (e) { done(e.message); }
        };
        rd.readAsText(f);
      };
      inp.click();
    }
  };
  ST.init();
})(window.HC);

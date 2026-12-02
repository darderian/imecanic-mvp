/* IMecanic v6.0 — DBEngine: IndexedDB -> localStorage -> MemoryStore + Schema Versioning + Sync */
(function (global) {
  'use strict';
  const IM = (global.IM = global.IM || {});
  const C = IM.Config;

  const TABLE_NAMES = [
    'profiles', 'vehicles', 'providers', 'service_catalog', 'packages',
    'package_prices', 'availability', 'bookings', 'emergency_requests',
    'dispatch_offers', 'reviews', 'status_events'
  ];

  function buildSeedState() {
    const nowIso = new Date().toISOString();
    const state = {
      schema_version: C.SCHEMA_VERSION,
      updated_at: nowIso,
      profiles: [],
      vehicles: [],
      providers: [],
      service_catalog: [],
      packages: [],
      package_prices: [],
      availability: [],
      bookings: [],
      emergency_requests: [],
      dispatch_offers: [],
      reviews: [],
      status_events: []
    };

    state.profiles.push(
      {
        id: 'usr_cliente_1',
        role: 'cliente',
        full_name: 'Carla Motorista',
        email: 'carla@exemplo.imecanic.test',
        phone: '(21) 99123-4567',
        lgpd_consent_at: nowIso,
        created_at: nowIso
      },
      {
        id: 'usr_cliente_2',
        role: 'cliente',
        full_name: 'Marcos Condutor',
        email: 'marcos@exemplo.imecanic.test',
        phone: '(21) 99222-8899',
        lgpd_consent_at: nowIso,
        created_at: nowIso
      },
      {
        id: 'usr_admin_1',
        role: 'admin',
        full_name: 'Diogo Dias (Admin)',
        email: 'admin@imecanic.test',
        phone: '(21) 99000-0000',
        lgpd_consent_at: nowIso,
        created_at: nowIso
      }
    );

    state.vehicles.push(
      { id: 'veh_1', owner_id: 'usr_cliente_1', plate: 'KXQ4B11', make: 'Citroën', model: 'C4 Hatch 1.6', year: 2011, category: 'hatch' },
      { id: 'veh_2', owner_id: 'usr_cliente_1', plate: 'RIO2A20', make: 'Honda', model: 'Civic EXL', year: 2019, category: 'sedan' },
      { id: 'veh_3', owner_id: 'usr_cliente_2', plate: 'BRA5E55', make: 'Jeep', model: 'Compass Longitude', year: 2022, category: 'suv' }
    );

    const catalog = [
      { id: 'cat_1', name: 'Revisão básica', description: 'Inspeção geral com troca dos itens de desgaste', default_items: ['Óleo e filtro', 'Checagem de freios', 'Checagem de suspensão', 'Scanner de falhas'] },
      { id: 'cat_2', name: 'Troca de óleo e filtros', description: 'Óleo do motor e filtro de óleo homologados', default_items: ['Óleo do motor', 'Filtro de óleo', 'Anel de vedação'] },
      { id: 'cat_3', name: 'Freios dianteiros', description: 'Substituição de pastilhas dianteiras e sangria de fluido', default_items: ['Pastilhas dianteiras', 'Fluido de freio DOT4', 'Mão de obra'] },
      { id: 'cat_4', name: 'Check-up pré-viagem', description: 'Verificação completa de segurança antes de pegar estrada', default_items: ['Pneus e calibração', 'Freios', 'Fluidos', 'Bateria', 'Luzes'] },
      { id: 'cat_5', name: 'Alinhamento e balanceamento', description: 'Alinhamento computadorizado e balanceamento das 4 rodas', default_items: ['Alinhamento 3D', 'Balanceamento 4 rodas'] },
      { id: 'cat_6', name: 'Bateria: teste e troca', description: 'Teste de carga do alternador e instalação de bateria', default_items: ['Teste de alternador', 'Teste de carga', 'Instalação'] }
    ];
    state.service_catalog = catalog;

    const rawProviders = [
      { n: 1, kind: 'oficina', name: 'Auto Center Exemplo Tijuca', address: 'Rua Conde de Bonfim, 100 - Tijuca, RJ', lat: -22.9325, lng: -43.2420, phone: '(21) 90000-0001', factor: 1.00, rating: 4.8, count: 42, gr: 4.7 },
      { n: 2, kind: 'oficina', name: 'Oficina Exemplo Vila Isabel', address: 'Av. 28 de Setembro, 200 - Vila Isabel, RJ', lat: -22.9157, lng: -43.2467, phone: '(21) 90000-0002', factor: 0.92, rating: 4.5, count: 26, gr: 4.6 },
      { n: 3, kind: 'oficina', name: 'Mecânica Exemplo Méier', address: 'Rua Dias da Cruz, 300 - Méier, RJ', lat: -22.9023, lng: -43.2788, phone: '(21) 90000-0003', factor: 1.06, rating: 4.7, count: 31, gr: 4.5 },
      { n: 4, kind: 'oficina', name: 'Centro Automotivo Maracanã', address: 'Av. Maracanã, 400 - Maracanã, RJ', lat: -22.9121, lng: -43.2302, phone: '(21) 90000-0004', factor: 1.12, rating: 4.9, count: 51, gr: 4.8 },
      { n: 5, kind: 'oficina', name: 'Auto Mecânica Exemplo Grajaú', address: 'Rua Barão do Bom Retiro, 500 - Grajaú, RJ', lat: -22.9238, lng: -43.2658, phone: '(21) 90000-0005', factor: 0.96, rating: 4.6, count: 29, gr: 4.4 },
      { n: 6, kind: 'oficina', name: 'Oficina Exemplo Madureira', address: 'Estrada do Portela, 600 - Madureira, RJ', lat: -22.8727, lng: -43.3375, phone: '(21) 90000-0006', factor: 1.02, rating: 4.4, count: 22, gr: 4.5 },
      { n: 7, kind: 'oficina', name: 'Auto Center Exemplo Penha', address: 'Av. Brás de Pina, 700 - Penha, RJ', lat: -22.8431, lng: -43.2795, phone: '(21) 90000-0007', factor: 1.08, rating: 4.3, count: 19, gr: 4.3 },
      { n: 8, kind: 'oficina', name: 'Mecânica Exemplo Ilha', address: 'Estrada do Galeão, 800 - Ilha do Governador, RJ', lat: -22.8100, lng: -43.2100, phone: '(21) 90000-0008', factor: 0.98, rating: 4.6, count: 24, gr: 4.6 },
      { n: 9,  kind: 'mecanico_movel', name: 'Mecânico Móvel A (Rafael)', address: 'Base Tijuca e Vila Isabel, RJ', lat: -22.9280, lng: -43.2450, phone: '(21) 90000-0009', factor: 1.0, rating: 4.9, count: 47, gr: 4.9 },
      { n: 10, kind: 'mecanico_movel', name: 'Mecânico Móvel B (Lucas)',  address: 'Base Méier e Engenho Novo, RJ', lat: -22.9050, lng: -43.2700, phone: '(21) 90000-0010', factor: 1.0, rating: 4.7, count: 35, gr: 4.6 },
      { n: 11, kind: 'mecanico_movel', name: 'Mecânico Móvel C (André)',  address: 'Base Maracanã e São Cristóvão, RJ', lat: -22.9100, lng: -43.2250, phone: '(21) 90000-0011', factor: 1.0, rating: 4.8, count: 39, gr: 4.8 },
      { n: 12, kind: 'mecanico_movel', name: 'Mecânico Móvel D (Bruno)',  address: 'Base Grajaú e Andaraí, RJ', lat: -22.9200, lng: -43.2600, phone: '(21) 90000-0012', factor: 1.0, rating: 4.5, count: 28, gr: 4.5 },
      { n: 13, kind: 'mecanico_movel', name: 'Mecânico Móvel E (Carlos)', address: 'Base Madureira e Cascadura, RJ', lat: -22.8800, lng: -43.3300, phone: '(21) 90000-0013', factor: 1.0, rating: 4.6, count: 31, gr: 4.7 }
    ];

    rawProviders.forEach((p) => {
      const ownerId = 'usr_prov_' + p.n;
      const provId = 'prov_' + p.n;
      state.profiles.push({
        id: ownerId,
        role: 'prestador',
        full_name: p.name,
        email: `prestador${p.n}@exemplo.imecanic.test`,
        phone: p.phone,
        lgpd_consent_at: nowIso,
        created_at: nowIso
      });
      state.providers.push({
        id: provId,
        owner_id: ownerId,
        kind: p.kind,
        name: p.name,
        address: p.address,
        lat: p.lat,
        lng: p.lng,
        phone: p.phone,
        opening_hours: p.kind === 'oficina' ? { seg_sex: '08:00-18:00', sab: '08:00-12:00' } : { todos_os_dias: '06:00-23:00' },
        google_place_id: `ChIJ_Seed_IMecanic_${p.n}`,
        google_rating: p.gr,
        verified: true,
        suspended: false,
        is_online: p.kind === 'mecanico_movel',
        last_seen_at: p.kind === 'mecanico_movel' ? nowIso : null,
        rating_avg: p.rating,
        rating_count: p.count,
        created_at: nowIso
      });
    });

    const basePrices = {
      cat_1: { hatch: 24900, sedan: 27900, suv: 31900, moto: 17900, dur: 120, war: 90 },
      cat_2: { hatch: 15900, sedan: 17900, suv: 21900, moto: 11900, dur: 45,  war: 30 },
      cat_3: { hatch: 28900, sedan: 32900, suv: 39900, moto: 19900, dur: 90,  war: 90 },
      cat_4: { hatch: 12900, sedan: 13900, suv: 15900, moto: 9900,  dur: 60,  war: 0  },
      cat_5: { hatch: 13900, sedan: 15900, suv: 18900, moto: 8900,  dur: 60,  war: 30 },
      cat_6: { hatch: 34900, sedan: 38900, suv: 44900, moto: 21900, dur: 30,  war: 180 }
    };

    const shopCatalogMap = {
      1: ['cat_1', 'cat_2', 'cat_5', 'cat_6'],
      2: ['cat_1', 'cat_2', 'cat_3', 'cat_5'],
      3: ['cat_1', 'cat_2', 'cat_3', 'cat_4'],
      4: ['cat_1', 'cat_4', 'cat_5'],
      5: ['cat_1', 'cat_2', 'cat_4'],
      6: ['cat_2', 'cat_3', 'cat_5'],
      7: ['cat_1', 'cat_3', 'cat_6'],
      8: ['cat_2', 'cat_4', 'cat_6']
    };

    Object.keys(shopCatalogMap).forEach((shopNumStr) => {
      const n = parseInt(shopNumStr, 10);
      const pInfo = rawProviders.find((x) => x.n === n);
      shopCatalogMap[n].forEach((catId) => {
        const catObj = catalog.find((c) => c.id === catId);
        const bp = basePrices[catId];
        const pkgId = `pkg_${n}_${catId}`;
        state.packages.push({
          id: pkgId,
          provider_id: 'prov_' + n,
          catalog_id: catId,
          title: catObj.name,
          included_items: catObj.default_items.slice(),
          duration_minutes: bp.dur,
          warranty_days: bp.war,
          active: true
        });
        ['hatch', 'sedan', 'suv', 'moto'].forEach((vehCat) => {
          const adjusted = Math.round((bp[vehCat] * pInfo.factor) / 100) * 100;
          state.package_prices.push({ package_id: pkgId, category: vehCat, price_cents: adjusted });
        });
      });
    });

    for (let n = 1; n <= 8; n++) {
      for (let d = 1; d <= 5; d++) {
        state.availability.push({
          id: `avail_${n}_${d}`, provider_id: 'prov_' + n, weekday: d,
          start_time: '08:00', end_time: '18:00', slot_minutes: 60, capacity: 2
        });
      }
      state.availability.push({
        id: `avail_${n}_6`, provider_id: 'prov_' + n, weekday: 6,
        start_time: '08:00', end_time: '12:00', slot_minutes: 60, capacity: 1
      });
    }

    return state;
  }

  const DB = {
    state: null,
    engine: 'MemoryStore',
    idb: null,
    channel: null,
    listeners: [],
    isIsolatedClone: false,

    createSeedState: buildSeedState,

    async init() {
      this._setupSync();
      let loaded = null;

      try {
        loaded = await this._idbRead();
        if (this.idb) this.engine = 'IndexedDB';
      } catch (e) {
        this.idb = null;
      }

      if (!loaded) {
        try {
          const raw = global.localStorage.getItem(C.LS_KEY);
          if (raw) {
            loaded = JSON.parse(raw);
            if (this.engine === 'MemoryStore') this.engine = 'localStorage';
          }
        } catch (e) {}
      }

      if (!loaded || loaded.schema_version !== C.SCHEMA_VERSION || !Array.isArray(loaded.providers)) {
        this.state = buildSeedState();
        await this.persist(false);
      } else {
        this.state = loaded;
        TABLE_NAMES.forEach((t) => {
          if (!Array.isArray(this.state[t])) this.state[t] = [];
        });
        const nowIso = new Date().toISOString();
        this.state.providers.forEach((p) => {
          if (p.kind === 'mecanico_movel' && p.is_online) p.last_seen_at = nowIso;
        });
      }

      if (this.engine === 'MemoryStore') {
        try {
          global.localStorage.setItem('__im_probe', '1');
          global.localStorage.removeItem('__im_probe');
          this.engine = 'localStorage';
        } catch (e) {
          this.engine = 'MemoryStore';
        }
      }

      return this.state;
    },

    _openIdb() {
      return new Promise((resolve, reject) => {
        if (!('indexedDB' in global) || !global.indexedDB) return reject(new Error('IndexedDB indisponível'));
        try {
          const req = global.indexedDB.open(C.DB_NAME, 1);
          req.onupgradeneeded = (ev) => {
            const db = ev.target.result;
            if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
          };
          req.onsuccess = () => { this.idb = req.result; resolve(this.idb); };
          req.onerror = () => reject(req.error || new Error('IDB error'));
        } catch (err) {
          reject(err);
        }
      });
    },

    async _idbRead() {
      const db = this.idb || (await this._openIdb());
      return new Promise((resolve, reject) => {
        try {
          const tx = db.transaction('kv', 'readonly');
          const req = tx.objectStore('kv').get('state');
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        } catch (err) {
          reject(err);
        }
      });
    },

    async _idbWrite(data) {
      if (!this.idb) return;
      return new Promise((resolve) => {
        try {
          const tx = this.idb.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(data, 'state');
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch (err) {
          resolve(false);
        }
      });
    },

    _setupSync() {
      if (typeof global.BroadcastChannel !== 'undefined') {
        try {
          this.channel = new global.BroadcastChannel(C.CHANNEL_NAME);
          this.channel.onmessage = (ev) => {
            if (ev.data && ev.data.type === 'STATE_UPDATED' && ev.data.state) {
              this.state = ev.data.state;
              this._emitChange('remote');
            }
          };
        } catch (e) {
          this.channel = null;
        }
      }
      global.addEventListener('storage', (ev) => {
        if (ev.key === C.LS_KEY && ev.newValue) {
          try {
            const parsed = JSON.parse(ev.newValue);
            if (parsed && parsed.schema_version === C.SCHEMA_VERSION) {
              this.state = parsed;
              this._emitChange('storage');
            }
          } catch (e) {}
        }
      });
    },

    onChange(fn) { this.listeners.push(fn); },

    _emitChange(source) {
      this.listeners.forEach((fn) => {
        try { fn(source); } catch (e) { console.error(e); }
      });
    },

    async persist(broadcast = true) {
      if (!this.state) return;
      this.state.updated_at = new Date().toISOString();
      if (this.isIsolatedClone) return;
      try { global.localStorage.setItem(C.LS_KEY, JSON.stringify(this.state)); } catch (e) {}
      if (this.idb) await this._idbWrite(this.state);
      if (broadcast && this.channel) {
        try { this.channel.postMessage({ type: 'STATE_UPDATED', state: this.state }); } catch (e) {}
      }
      this._emitChange('local');
    },

    async resetDemo() {
      this.state = buildSeedState();
      try { global.localStorage.removeItem(C.LS_CART_KEY); } catch (e) {}
      await this.persist(true);
      return this.state;
    },

    exportJSON() { return JSON.stringify(this.state, null, 2); },

    async importJSON(rawStr) {
      const parsed = JSON.parse(rawStr);
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.providers) || !Array.isArray(parsed.profiles)) {
        throw new Error('JSON inválido: estrutura IMecanic não reconhecida.');
      }
      parsed.schema_version = C.SCHEMA_VERSION;
      TABLE_NAMES.forEach((t) => {
        if (!Array.isArray(parsed[t])) parsed[t] = [];
      });
      this.state = parsed;
      await this.persist(true);
      return true;
    },

    getTableCounts() {
      const counts = {};
      TABLE_NAMES.forEach((t) => {
        counts[t] = (this.state && Array.isArray(this.state[t])) ? this.state[t].length : 0;
      });
      return counts;
    },

    createIsolatedSandbox() {
      const sandbox = Object.create(DB);
      sandbox.state = buildSeedState();
      sandbox.engine = 'MemorySandbox';
      sandbox.idb = null;
      sandbox.channel = null;
      sandbox.listeners = [];
      sandbox.isIsolatedClone = true;
      return sandbox;
    }
  };

  IM.DB = DB;
  IM.TABLE_NAMES = TABLE_NAMES;
})(window);

/* IMecanic v7.2 — Application Controller, Event Delegation, Timers & Bootstrap */
(function (global) {
  'use strict';
  const IM = (global.IM = global.IM || {});
  const C = IM.Config;
  const U = IM.Utils;

  const App = {
    ctx: {
      view: 'driver',           // driver | workshop | mechanic | demo | admin | infra
      driverTab: 'search',      // search | emergency | bookings | garage
      workshopTab: 'panel',     // panel | packages | hours | register
      mobileSearchMode: 'list', // list | map
      demoMobileTab: 'driver',  // driver | provider

      customerId: 'usr_cliente_1',
      selectedVehicleId: 'veh_1',
      selectedCatalogId: 'cat_1',
      selectedWorkshopId: 'prov_1',
      selectedMechanicId: 'prov_9',

      radiusKm: 15,
      sortBy: 'score',
      bancaFormulaMode: false,
      expandedScores: {},

      driverPos: Object.assign({}, C.DEFAULT_DRIVER_POS),
      addressQuery: '',
      addressSuggestions: [],
      osmShops: [],
      osmSource: '',
      osmLoading: false,
      activeRouteInfo: null,
      activeRouteData: null,
      activeVrpStops: null,

      cart: [],
      cartOpen: false,
      cartDate: U.tomorrowIsoDate(),
      cartStartTime: '09:00',
      cartSelectedSlots: {},

      emergencyDraftDesc: '',
      googleSearchQuery: '',
      registerDraft: {
        name: '', kind: 'oficina', address: '', phone: '', hours: 'Seg-Sex 08:00-18:00',
        google_place_id: '', google_rating: 4.7, lat: C.DEFAULT_DRIVER_POS.lat, lng: C.DEFAULT_DRIVER_POS.lng, source: ''
      },

      menuOpen: false,
      modal: null,
      testResults: [],
      supaPingMsg: '',

      presenterOpen: false,
      presenterMinimized: false,
      presenterStep: 0,
      presenterVisited: [0],
      presenterTimerSec: 0,
      presenterRunning: false
    },

    async init() {
      await IM.DB.init();
      this._loadCart();
      this._ensureValidSelections();

      IM.DB.onChange(() => {
        this._ensureValidSelections();
        this.render();
      });

      this._bindEvents();
      this._startTimers();
      this.render();
    },

    _loadCart() {
      try {
        const raw = global.localStorage.getItem(C.LS_CART_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) this.ctx.cart = parsed;
        }
      } catch (e) {}
    },

    _saveCart() {
      try { global.localStorage.setItem(C.LS_CART_KEY, JSON.stringify(this.ctx.cart)); } catch (e) {}
    },

    _getProviderOwnerId(providerId) {
      const prov = IM.DB.state.providers.find((p) => p.id === providerId);
      if (prov && prov.owner_id) return prov.owner_id;
      const fallbackProv = IM.DB.state.providers.find((p) => p.kind === 'oficina');
      return fallbackProv ? fallbackProv.owner_id : 'usr_prov_1';
    },

    _syncCartWithVehicle(notify) {
      if (!this.ctx.cart.length) return;
      const vehs = IM.API.listVehicles(this.ctx.customerId);
      const veh = vehs.find((v) => v.id === this.ctx.selectedVehicleId) || vehs[0];
      const cat = veh ? veh.category : 'hatch';

      let updatedCount = 0;
      let removedCount = 0;
      const nextCart = [];

      this.ctx.cart.forEach((item) => {
        const pp = IM.DB.state.package_prices.find(
          (p) => p.package_id === item.package_id && p.category === cat && p.price_cents > 0
        );
        if (!pp) {
          removedCount++;
          return;
        }
        if (pp.price_cents !== item.price_cents) updatedCount++;
        nextCart.push({ ...item, price_cents: pp.price_cents });
      });

      this.ctx.cart = nextCart;
      this._saveCart();

      if (notify && (updatedCount > 0 || removedCount > 0)) {
        const parts = [];
        if (updatedCount > 0) parts.push(`${updatedCount} preço(s) atualizado(s) para ${U.categoryLabel(cat)}`);
        if (removedCount > 0) parts.push(`${removedCount} item(ns) sem preço para ${U.categoryLabel(cat)} removido(s)`);
        U.toast('Carrinho ajustado: ' + parts.join(' • ') + '.', 'info');
      }
    },

    _ensureValidSelections() {
      const st = IM.DB.state;
      if (!st.profiles.some((p) => p.id === this.ctx.customerId)) {
        const firstCli = st.profiles.find((p) => p.role === 'cliente');
        if (firstCli) this.ctx.customerId = firstCli.id;
      }
      const vehs = IM.API.listVehicles(this.ctx.customerId);
      if (vehs.length && !vehs.some((v) => v.id === this.ctx.selectedVehicleId)) {
        this.ctx.selectedVehicleId = vehs[0].id;
      }
      if (!st.providers.some((p) => p.id === this.ctx.selectedWorkshopId && p.kind === 'oficina')) {
        const firstW = st.providers.find((p) => p.kind === 'oficina');
        if (firstW) this.ctx.selectedWorkshopId = firstW.id;
      }
      if (!st.providers.some((p) => p.id === this.ctx.selectedMechanicId && p.kind === 'mecanico_movel')) {
        const firstM = st.providers.find((p) => p.kind === 'mecanico_movel');
        if (firstM) this.ctx.selectedMechanicId = firstM.id;
      }
    },

    _startTimers() {
      // Atualização de countdown 60s + tickDispatch a cada 1 segundo
      setInterval(async () => {
        const hasOpenOffers = IM.DB.state && IM.DB.state.dispatch_offers.some((o) => o.response === 'enviada');
        if (hasOpenOffers) {
          const nodes = document.querySelectorAll('[data-countdown]');
          nodes.forEach((node) => {
            const rid = node.getAttribute('data-countdown');
            const off = IM.DB.state.dispatch_offers.find((o) => o.request_id === rid && o.response === 'enviada');
            if (off) {
              const sec = Math.max(0, Math.ceil((new Date(off.expires_at).getTime() - Date.now()) / 1000));
              node.textContent = sec + 's';
            }
          });
          const expiredAny = IM.DB.state.dispatch_offers.some(
            (o) => o.response === 'enviada' && new Date(o.expires_at).getTime() <= Date.now()
          );
          if (expiredAny) await IM.API.tickDispatch();
        }

        // Cronômetro ao vivo do Modo Display 60s (atualização leve no DOM sem re-render)
        if (this.ctx.presenterOpen && this.ctx.presenterRunning) {
          this.ctx.presenterTimerSec += 1;
          const sec = this.ctx.presenterTimerSec;
          const mm = String(Math.floor(sec / 60)).padStart(2, '0');
          const ss = String(sec % 60).padStart(2, '0');
          const pct = Math.min(100, Math.round((sec / 60) * 100));
          const clockNodes = document.querySelectorAll('[data-presenter-clock]');
          clockNodes.forEach((n) => {
            n.textContent = this.ctx.presenterMinimized ? `${mm}:${ss}/01:00` : `${mm}:${ss} / 01:00`;
            n.classList.remove('text-emerald-300', 'text-amber-300', 'text-rose-400');
            n.classList.add(sec >= 55 ? 'text-rose-400' : (sec >= 40 ? 'text-amber-300' : 'text-emerald-300'));
          });
          const barNodes = document.querySelectorAll('[data-presenter-bar]');
          barNodes.forEach((b) => {
            b.style.width = pct + '%';
            b.classList.remove('bg-emerald-400', 'bg-amber-400', 'bg-rose-500');
            b.classList.add(sec >= 55 ? 'bg-rose-500' : (sec >= 40 ? 'bg-amber-400' : 'bg-emerald-400'));
          });
        }
      }, 1000);

      // Heartbeat de presença dos mecânicos online a cada 30s
      setInterval(() => {
        if (IM.DB.state) IM.API.heartbeatOnlineMechanics();
      }, C.MECHANIC_HEARTBEAT_SEC * 1000);
    },

    render() {
      const ctx = this.ctx;
      const chrome = IM.Views.renderChrome(ctx);

      const headerEl = document.getElementById('app-header');
      const mainEl = document.getElementById('app-main');
      const bottomEl = document.getElementById('app-bottom-nav');
      const quickEl = document.getElementById('app-quick-cart');
      const presenterEl = document.getElementById('app-presenter-root');
      const drawerEl = document.getElementById('app-drawer-root');
      const modalEl = document.getElementById('app-modal-root');

      if (headerEl) headerEl.innerHTML = chrome.headerHtml;
      if (bottomEl) bottomEl.innerHTML = chrome.bottomNavHtml;
      if (quickEl) quickEl.innerHTML = chrome.quickCartBar;

      if (mainEl) {
        mainEl.classList.toggle('has-presenter-hud', ctx.presenterOpen && !ctx.presenterMinimized);
        mainEl.classList.toggle('has-presenter-hud-min', ctx.presenterOpen && ctx.presenterMinimized);
      }

      let mainHtml = '';
      if (ctx.view === 'driver') mainHtml = IM.Views.renderDriver(ctx);
      else if (ctx.view === 'workshop') mainHtml = IM.Views.renderWorkshop(ctx);
      else if (ctx.view === 'mechanic') mainHtml = IM.Views.renderMechanic(ctx);
      else if (ctx.view === 'demo') mainHtml = IM.Views.renderDemoSplit(ctx);
      else if (ctx.view === 'admin') mainHtml = IM.Views.renderAdmin(ctx);
      else if (ctx.view === 'infra') mainHtml = IM.Views.renderInfra(ctx);
      if (mainEl) mainEl.innerHTML = mainHtml;

      if (presenterEl) {
        presenterEl.innerHTML = IM.Views.renderPresenterHud(ctx);
      }
      if (drawerEl) {
        drawerEl.innerHTML = (ctx.menuOpen ? IM.Views.renderMenuDrawer(ctx) : '') + (ctx.cartOpen ? IM.Views.renderCartDrawer(ctx) : '');
      }
      if (modalEl) {
        modalEl.innerHTML = IM.Views.renderModal(ctx);
      }

      this._syncMapsAfterRender();
    },

    _syncMapsAfterRender() {
      const ctx = this.ctx;

      if (ctx.view === 'driver' && ctx.driverTab === 'search') {
        const vehs = IM.API.listVehicles(ctx.customerId);
        const veh = vehs.find((v) => v.id === ctx.selectedVehicleId) || vehs[0];
        const workshops = IM.API.searchWorkshops({
          catalog_id: ctx.selectedCatalogId,
          lat: ctx.driverPos.lat,
          lng: ctx.driverPos.lng,
          vehicle_category: veh ? veh.category : 'hatch',
          radius_km: ctx.radiusKm,
          sort_by: ctx.sortBy
        });
        const mechanics = IM.API.getOnlineMechanics();

        IM.Map.renderMainMap({
          driverPos: ctx.driverPos,
          workshops,
          mechanics,
          osmShops: ctx.osmShops,
          onDriverMove: (lat, lng, label, source) => {
            ctx.driverPos = { lat, lng, label, source };
            ctx.activeRouteInfo = null;
            ctx.activeRouteData = null;
            ctx.activeVrpStops = null;
            U.toast(`Localização atualizada (${source})`, 'info');
            this.render();
          },
          onClaimOSM: (shop) => this._claimOSMShop(shop),
          onSelectWorkshop: (type, provId) => {
            if (type === 'route') this._routeToWorkshop(provId);
            else if (type === 'catalog') {
              ctx.modal = { type: 'catalog', providerId: provId };
              this.render();
            }
          }
        });

        if (ctx.activeRouteData) {
          IM.Map.drawRouteOnMap('main', ctx.activeRouteData, ctx.activeVrpStops);
        } else {
          IM.Map.clearRoute('main');
        }
      }

      if (ctx.view === 'driver' && ctx.driverTab === 'emergency') {
        const allMine = IM.API.listEmergenciesForActor(ctx.customerId);
        const active = allMine.find((r) => ['aberto', 'ofertado', 'aceito', 'a_caminho', 'no_local'].includes(r.status));
        const mechanics = IM.API.getOnlineMechanics();
        IM.Map.renderEmergencyMap({
          driverPos: ctx.driverPos,
          activeRequest: active,
          mechanics,
          onDriverMove: (lat, lng, label, source) => {
            ctx.driverPos = { lat, lng, label, source };
            this.render();
          }
        });

        if (active && active.accepted_provider_id) {
          const mech = IM.DB.state.providers.find((p) => p.id === active.accepted_provider_id);
          if (mech) {
            IM.Geo.fetchRoute([
              { lat: mech.lat, lng: mech.lng },
              { lat: active.lat, lng: active.lng }
            ]).then((rd) => {
              if (rd) IM.Map.drawRouteOnMap('emergency', rd);
            });
          }
        } else {
          IM.Map.clearRoute('emergency');
        }
      }

      if (ctx.view === 'workshop' && ctx.workshopTab === 'register') {
        IM.Map.renderPickerMap(ctx.registerDraft.lat, ctx.registerDraft.lng, (lat, lng) => {
          ctx.registerDraft.lat = lat;
          ctx.registerDraft.lng = lng;
        });
      }
    },

    _claimOSMShop(shop) {
      this.ctx.registerDraft = {
        name: shop.name,
        kind: 'oficina',
        address: shop.address,
        phone: shop.phone || '(21) 99999-0000',
        hours: shop.hours || 'Seg-Sex 08:00-18:00',
        google_place_id: `OSM_${shop.osm_id}`,
        google_rating: 4.6,
        lat: shop.lat,
        lng: shop.lng,
        source: 'OpenStreetMap'
      };
      this.ctx.view = 'workshop';
      this.ctx.workshopTab = 'register';
      U.toast(`Dados de "${shop.name}" pré-preenchidos via OpenStreetMap! Revise e confirme a titularidade.`, 'success');
      this.render();
    },

    async _routeToWorkshop(providerId) {
      const prov = IM.DB.state.providers.find((p) => p.id === providerId);
      if (!prov) return;
      this.ctx.mobileSearchMode = 'map';
      const rd = await IM.Geo.fetchRoute([
        { lat: this.ctx.driverPos.lat, lng: this.ctx.driverPos.lng },
        { lat: prov.lat, lng: prov.lng }
      ]);
      if (rd) {
        this.ctx.activeRouteData = rd;
        this.ctx.activeVrpStops = null;
        this.ctx.activeRouteInfo = {
          title: `Rota até ${prov.name}`,
          distance_m: rd.distance_m,
          duration_min: rd.duration_min,
          mode: rd.mode
        };
        U.toast(`Rota traçada via ${rd.mode}: ${U.formatKm(rd.distance_m)} (~${rd.duration_min} min)`, 'info');
        this.render();
      }
    },

    _getCartGroups() {
      const map = {};
      this.ctx.cart.forEach((it) => {
        if (!map[it.provider_id]) {
          const prov = IM.DB.state.providers.find((p) => p.id === it.provider_id);
          if (!prov) return;
          map[it.provider_id] = { provider: prov, items: [], total_price_cents: 0, total_duration_minutes: 0 };
        }
        map[it.provider_id].items.push(it);
        map[it.provider_id].total_price_cents += it.price_cents;
        map[it.provider_id].total_duration_minutes += it.duration_minutes;
      });
      return Object.values(map);
    },

    _toggleCartPackage(providerId, packageId) {
      const existingIdx = this.ctx.cart.findIndex((c) => c.package_id === packageId);
      if (existingIdx >= 0) {
        this.ctx.cart.splice(existingIdx, 1);
        this._saveCart();
        U.toast('Serviço removido do carrinho.', 'info');
        this.render();
        return;
      }

      const vehs = IM.API.listVehicles(this.ctx.customerId);
      const veh = vehs.find((v) => v.id === this.ctx.selectedVehicleId) || vehs[0];
      const cat = veh ? veh.category : 'hatch';
      const pkg = IM.DB.state.packages.find((k) => k.id === packageId && k.provider_id === providerId);
      const pp = pkg ? IM.DB.state.package_prices.find((p) => p.package_id === pkg.id && p.category === cat) : null;
      if (!pkg || !pp) {
        U.toast('Pacote sem preço para o veículo atual.', 'error');
        return;
      }

      this.ctx.cart.push({
        provider_id: providerId,
        package_id: pkg.id,
        title: pkg.title,
        duration_minutes: pkg.duration_minutes,
        price_cents: pp.price_cents
      });
      this._saveCart();
      U.toast(`"${pkg.title}" adicionado ao carrinho!`, 'success');
      this.render();
    },

    _simulateVRPCombo() {
      const vehs = IM.API.listVehicles(this.ctx.customerId);
      const veh = vehs.find((v) => v.id === this.ctx.selectedVehicleId) || vehs[0];
      const cat = veh ? veh.category : 'hatch';

      // Inserir propositalmente fora de ordem geográfica: Penha (prov_7) -> Tijuca (prov_1) -> Méier (prov_3)
      const comboSpecs = [
        { provider_id: 'prov_7', pkg_id: 'pkg_7_cat_1' },
        { provider_id: 'prov_1', pkg_id: 'pkg_1_cat_2' },
        { provider_id: 'prov_3', pkg_id: 'pkg_3_cat_3' }
      ];
      const items = [];
      comboSpecs.forEach((sp) => {
        const pkg = IM.DB.state.packages.find((k) => k.id === sp.pkg_id);
        const pp = pkg ? IM.DB.state.package_prices.find((p) => p.package_id === pkg.id && p.category === cat) : null;
        if (pkg && pp) {
          items.push({
            provider_id: sp.provider_id,
            package_id: pkg.id,
            title: pkg.title,
            duration_minutes: pkg.duration_minutes,
            price_cents: pp.price_cents
          });
        }
      });

      this.ctx.cart = items;
      this._saveCart();
      this.ctx.cartDate = U.tomorrowIsoDate();
      this.ctx.cartStartTime = '09:00';
      this.ctx.modal = null;
      this.ctx.menuOpen = false;
      this.ctx.cartOpen = true;
      U.toast('Combo 3 oficinas carregado (Penha → Tijuca → Méier)! Veja a otimização VRP no carrinho.', 'success');
      this.render();
    },

    async _runPresenterStep(stepIdx) {
      const steps = C.DEMO_STEPS || [];
      const clamped = Math.max(0, Math.min(steps.length - 1, Number(stepIdx) || 0));
      this.ctx.presenterOpen = true;
      this.ctx.presenterStep = clamped;
      if (!this.ctx.presenterVisited.includes(clamped)) {
        this.ctx.presenterVisited.push(clamped);
      }
      this.ctx.modal = null;
      this.ctx.menuOpen = false;

      if (clamped === 0) {
        this.ctx.cartOpen = false;
        this.ctx.view = 'driver';
        this.ctx.driverTab = 'search';
        this.ctx.mobileSearchMode = 'list';
        this.ctx.bancaFormulaMode = true;
        this.render();
      } else if (clamped === 1) {
        this.ctx.view = 'driver';
        this.ctx.driverTab = 'search';
        this._simulateVRPCombo();
      } else if (clamped === 2) {
        this.ctx.cartOpen = false;
        this.ctx.view = 'demo';
        this.ctx.demoMobileTab = 'driver';
        this.render();
      } else if (clamped === 3) {
        this.ctx.cartOpen = false;
        this.ctx.view = 'infra';
        this.ctx.testResults = await IM.Tests.runAll();
        this.render();
      }
    },

    _downloadJSON(filename, objOrStr) {
      const content = typeof objOrStr === 'string' ? objOrStr : JSON.stringify(objOrStr, null, 2);
      const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    _bindEvents() {
      const debouncedAddrSearch = U.debounce(async (val) => {
        this.ctx.addressQuery = val;
        const slot = document.getElementById('addr-suggestions-slot');
        if (!val || val.trim().length < 2) {
          this.ctx.addressSuggestions = [];
          if (slot) slot.innerHTML = '';
          return;
        }
        const res = await IM.Geo.searchAddress(val);
        this.ctx.addressSuggestions = res.results || [];
        if (slot) slot.innerHTML = IM.Views.renderAddressSuggestions(this.ctx);
      }, 300);

      // Click Delegation
      document.addEventListener('click', async (ev) => {
        const target = ev.target.closest('[data-action]');
        if (!target) return;
        const action = target.getAttribute('data-action');
        const id = target.getAttribute('data-id');

        try {
          switch (action) {
            case 'set-view':
              this.ctx.view = id;
              this.ctx.menuOpen = false;
              this.render();
              break;
            case 'set-driver-tab':
              this.ctx.view = 'driver';
              this.ctx.driverTab = id;
              this.ctx.menuOpen = false;
              this.render();
              break;
            case 'set-workshop-tab':
              this.ctx.view = 'workshop';
              this.ctx.workshopTab = id;
              this.ctx.menuOpen = false;
              this.render();
              break;
            case 'set-mobile-view':
              this.ctx.mobileSearchMode = id;
              this.render();
              break;
            case 'set-demo-mobile-tab':
              this.ctx.demoMobileTab = id;
              this.render();
              break;
            case 'toggle-menu':
              this.ctx.menuOpen = !this.ctx.menuOpen;
              this.ctx.cartOpen = false;
              this.render();
              break;
            case 'close-menu':
              this.ctx.menuOpen = false;
              this.render();
              break;
            case 'open-cart':
              this.ctx.cartOpen = true;
              this.ctx.menuOpen = false;
              this.render();
              break;
            case 'close-cart':
              this.ctx.cartOpen = false;
              this.render();
              break;
            case 'open-auth':
              this.ctx.menuOpen = false;
              this.ctx.modal = { type: 'auth' };
              this.render();
              break;
            case 'open-demo-guide':
            case 'toggle-presenter':
              this.ctx.menuOpen = false;
              this.ctx.modal = null;
              this.ctx.presenterOpen = !this.ctx.presenterOpen;
              if (this.ctx.presenterOpen) {
                this.ctx.presenterMinimized = false;
                U.toast('Modo Display 60s ativado! Use os botões na barra inferior ou Alt+←/→.', 'info');
              } else {
                this.ctx.presenterRunning = false;
              }
              this.render();
              break;
            case 'close-presenter':
              this.ctx.presenterOpen = false;
              this.ctx.presenterRunning = false;
              this.render();
              break;
            case 'toggle-presenter-min':
              this.ctx.presenterMinimized = !this.ctx.presenterMinimized;
              this.render();
              break;
            case 'presenter-timer-toggle':
              this.ctx.presenterRunning = !this.ctx.presenterRunning;
              this.render();
              break;
            case 'presenter-timer-reset':
              this.ctx.presenterRunning = false;
              this.ctx.presenterTimerSec = 0;
              this.render();
              break;
            case 'presenter-goto': {
              const stepIdx = parseInt(target.getAttribute('data-idx'), 10);
              await this._runPresenterStep(stepIdx);
              break;
            }
            case 'presenter-prev':
              await this._runPresenterStep(this.ctx.presenterStep - 1);
              break;
            case 'presenter-next':
              await this._runPresenterStep(this.ctx.presenterStep + 1);
              break;
            case 'open-catalog':
              this.ctx.modal = { type: 'catalog', providerId: id };
              this.render();
              break;
            case 'open-review':
              this.ctx.modal = { type: 'review', refType: target.getAttribute('data-type'), refId: id };
              this.render();
              break;
            case 'open-user-modal':
              this.ctx.modal = { type: 'user', userId: id || null };
              this.render();
              break;
            case 'close-modal-backdrop':
              if (ev.target !== target) return;
              this.ctx.modal = null;
              this.render();
              break;
            case 'close-modal':
              this.ctx.modal = null;
              this.render();
              break;
            case 'close-modal-open-cart':
              this.ctx.modal = null;
              this.ctx.cartOpen = true;
              this.render();
              break;
            case 'select-catalog':
              this.ctx.selectedCatalogId = id;
              this.render();
              break;
            case 'expand-radius':
              this.ctx.radiusKm = 25;
              this.render();
              break;
            case 'toggle-score':
              this.ctx.expandedScores[id] = !this.ctx.expandedScores[id];
              this.render();
              break;
            case 'route-shop':
              await this._routeToWorkshop(id);
              break;
            case 'clear-route':
              this.ctx.activeRouteInfo = null;
              this.ctx.activeRouteData = null;
              this.ctx.activeVrpStops = null;
              this.render();
              break;
            case 'toggle-cart-pkg':
              this._toggleCartPackage(target.getAttribute('data-provider'), target.getAttribute('data-pkg'));
              break;
            case 'remove-cart-item': {
              const pkgId = target.getAttribute('data-pkg');
              this.ctx.cart = this.ctx.cart.filter((c) => c.package_id !== pkgId);
              this._saveCart();
              this.render();
              break;
            }
            case 'clear-cart':
              this.ctx.cart = [];
              this._saveCart();
              this.render();
              break;
            case 'pick-cart-slot':
              this.ctx.cartSelectedSlots[target.getAttribute('data-provider')] = target.getAttribute('data-slot');
              this.render();
              break;
            case 'book-cart-group': {
              const provId = target.getAttribute('data-provider');
              const group = this._getCartGroups().find((g) => g.provider.id === provId);
              if (!group) return;
              const slots = IM.API.getProviderSlots(provId, this.ctx.cartDate, group.total_duration_minutes);
              const chosen = this.ctx.cartSelectedSlots[provId] || (slots.find((s) => s.livre) || {}).starts_at;
              if (!chosen) throw IM.API.apiErr(422, 'sem_horario', 'Selecione uma data com horário livre.');
              await IM.API.bookSlot(this.ctx.customerId, {
                provider_id: provId,
                package_ids: group.items.map((i) => i.package_id),
                vehicle_id: this.ctx.selectedVehicleId,
                starts_at: chosen
              });
              this.ctx.cart = this.ctx.cart.filter((c) => c.provider_id !== provId);
              this._saveCart();
              U.toast(`Agendamento enviado para ${group.provider.name}!`, 'success');
              this.render();
              break;
            }
            case 'show-vrp-map': {
              const groups = this._getCartGroups();
              const plan = IM.VRP.optimizeRoute(this.ctx.driverPos, groups, this.ctx.cartDate, this.ctx.cartStartTime, IM.DB);
              const pts = [{ lat: this.ctx.driverPos.lat, lng: this.ctx.driverPos.lng }].concat(
                plan.stops.map((s) => ({ lat: s.provider.lat, lng: s.provider.lng }))
              );
              const rd = await IM.Geo.fetchRoute(pts);
              this.ctx.activeRouteData = rd;
              this.ctx.activeVrpStops = plan.stops;
              this.ctx.activeRouteInfo = {
                title: `Rota VRP (${plan.stops.length} paradas • -${plan.saved_pct}%)`,
                distance_m: rd ? rd.distance_m : plan.optimized_distance_m,
                duration_min: rd ? rd.duration_min : plan.total_travel_minutes,
                mode: rd ? rd.mode : 'Haversine'
              };
              this.ctx.cartOpen = false;
              this.ctx.view = 'driver';
              this.ctx.driverTab = 'search';
              this.ctx.mobileSearchMode = 'map';
              U.toast(`Rota VRP traçada! Economia de ${U.formatKm(plan.saved_m)} (${plan.saved_pct}%).`, 'success');
              this.render();
              break;
            }
            case 'book-vrp-route': {
              const groups = this._getCartGroups();
              const plan = IM.VRP.optimizeRoute(this.ctx.driverPos, groups, this.ctx.cartDate, this.ctx.cartStartTime, IM.DB);
              await IM.VRP.bookRouteAtomic(IM.API, IM.DB, this.ctx.customerId, this.ctx.selectedVehicleId, plan.stops);
              this.ctx.cart = [];
              this._saveCart();
              this.ctx.cartOpen = false;
              this.ctx.view = 'driver';
              this.ctx.driverTab = 'bookings';
              U.toast(`${plan.stops.length} paradas da rota agendadas em sequência com sucesso!`, 'success');
              this.render();
              break;
            }
            case 'simulate-vrp-combo':
              this._simulateVRPCombo();
              break;
            case 'run-addr-search': {
              const inp = document.getElementById('addr-search-input');
              const val = inp ? inp.value : this.ctx.addressQuery;
              this.ctx.addressQuery = val;
              const res = await IM.Geo.searchAddress(val);
              this.ctx.addressSuggestions = res.results || [];
              if (!this.ctx.addressSuggestions.length) {
                U.toast('Endereço não encontrado. Tente um bairro do RJ ou clique em "Definir no mapa".', 'warning');
              } else {
                U.toast(`${this.ctx.addressSuggestions.length} opção(ões) encontrada(s) via ${res.source}.`, 'info');
              }
              this.render();
              break;
            }
            case 'pick-address': {
              const idx = parseInt(target.getAttribute('data-idx'), 10);
              const picked = this.ctx.addressSuggestions[idx];
              if (picked) {
                this.ctx.driverPos = { lat: picked.lat, lng: picked.lng, label: picked.name, source: picked.source };
                this.ctx.addressQuery = picked.name;
                this.ctx.addressSuggestions = [];
                this.ctx.activeRouteInfo = null;
                this.ctx.activeRouteData = null;
                U.toast(`Localização definida: ${picked.name} (${picked.source})`, 'success');
                this.render();
              }
              break;
            }
            case 'use-gps': {
              if (!('geolocation' in navigator)) {
                U.toast('GPS indisponível neste navegador. Use a busca manual de endereço.', 'warning');
                return;
              }
              navigator.geolocation.getCurrentPosition(
                (pos) => {
                  this.ctx.driverPos = {
                    lat: pos.coords.latitude, lng: pos.coords.longitude,
                    label: `GPS (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`,
                    source: 'GPS'
                  };
                  U.toast('Posição obtida via GPS!', 'success');
                  this.render();
                },
                () => {
                  U.toast('Permissão de GPS negada (CT12). Digite seu bairro ou clique em "Definir no mapa".', 'warning');
                },
                { timeout: 6000 }
              );
              break;
            }
            case 'enable-map-pick':
              IM.Map.clickPickMode = true;
              this.ctx.mobileSearchMode = 'map';
              U.toast('Toque em qualquer ponto do mapa para definir sua localização.', 'info');
              this.render();
              break;
            case 'load-osm-shops': {
              this.ctx.osmLoading = true;
              this.render();
              const osmRadiusM = Math.min(Math.max((this.ctx.radiusKm || 6) * 1000, 5000), 10000);
              const res = await IM.Geo.fetchOSMRepairShops(this.ctx.driverPos.lat, this.ctx.driverPos.lng, osmRadiusM);
              this.ctx.osmLoading = false;
              if (res.ok && res.items.length) {
                this.ctx.osmShops = res.items;
                this.ctx.osmSource = res.source || 'OpenStreetMap';
                U.toast(`${res.items.length} oficinas públicas carregadas (${this.ctx.osmSource}). Clique em um pino cinza para reivindicar.`, 'success');
              } else {
                U.toast('Nenhuma oficina pública encontrada nesta área.', 'warning');
              }
              this.render();
              break;
            }
            case 'set-sort-pill':
              this.ctx.sortBy = id || 'score';
              this.render();
              break;
            case 'pick-sos-symptom': {
              const idx = parseInt(target.getAttribute('data-idx'), 10);
              const sym = (C.EMERGENCY_QUICK_SYMPTOMS || [])[idx];
              if (sym) {
                this.ctx.emergencyDraftDesc = sym.text;
                const ta = document.getElementById('sos-desc-input');
                if (ta) ta.value = sym.text;
                else this.render();
              }
              break;
            }
            case 'advance-round':
              await IM.API.forceAdvanceRound(id);
              U.toast('Rodada avançada (+60s simulados).', 'info');
              this.render();
              break;
            case 'simulate-mech-drop':
              await IM.API.simulateMechanicDrop(id);
              U.toast('Queda >120s simulada: chamado reofertado automaticamente (CT07).', 'warning');
              this.render();
              break;
            case 'cancel-emergency': {
              const req = await IM.API.cancelEmergency(this.ctx.customerId, id);
              U.toast(req.cancel_fee_cents ? `Chamado cancelado com taxa de deslocamento (${U.formatBRL(req.cancel_fee_cents)}).` : 'Chamado cancelado sem custo.', 'info');
              this.render();
              break;
            }
            case 'cancel-booking':
              await IM.API.transitionBooking(this.ctx.customerId, id, 'cancelado');
              U.toast('Reserva cancelada e horário liberado.', 'info');
              this.render();
              break;
            case 'delete-vehicle':
              await IM.API.deleteVehicle(this.ctx.customerId, id);
              U.toast('Veículo removido da garagem.', 'info');
              this.render();
              break;
            case 'export-lgpd':
              this._downloadJSON(`imecanic_lgpd_${this.ctx.customerId}.json`, IM.API.exportMyDataLGPD(this.ctx.customerId));
              U.toast('Dados pessoais exportados em JSON (Art. 18 LGPD).', 'success');
              break;
            case 'delete-my-account':
              if (this.ctx.customerId === 'usr_cliente_1') {
                U.toast('Para proteger a conta padrão da demo, crie uma nova conta em "Trocar Conta" para testar a exclusão em cascata.', 'warning');
                return;
              }
              await IM.API.deleteAccountCascade(this.ctx.customerId);
              this.ctx.customerId = 'usr_cliente_1';
              U.toast('Sua conta e todos os dados vinculados foram excluídos (LGPD).', 'info');
              this.render();
              break;
            case 'bk-transition': {
              const to = target.getAttribute('data-to');
              const bk = IM.DB.state.bookings.find((b) => b.id === id);
              const actorId = bk ? this._getProviderOwnerId(bk.provider_id) : this._getProviderOwnerId(this.ctx.selectedWorkshopId);
              await IM.API.transitionBooking(actorId, id, to);
              U.toast(`Reserva atualizada para "${to}".`, 'success');
              this.render();
              break;
            }
            case 'toggle-pkg-active':
              await IM.API.togglePackageActive(this._getProviderOwnerId(this.ctx.selectedWorkshopId), this.ctx.selectedWorkshopId, id);
              U.toast('Status do pacote atualizado.', 'info');
              this.render();
              break;
            case 'delete-avail':
              await IM.API.deleteAvailability(this._getProviderOwnerId(this.ctx.selectedWorkshopId), this.ctx.selectedWorkshopId, id);
              U.toast('Regra de horário removida.', 'info');
              this.render();
              break;
            case 'pick-google-place': {
              const g = C.GOOGLE_PLACES_MOCK.find((x) => x.place_id === id);
              if (g) {
                this.ctx.registerDraft = {
                  name: g.name, kind: g.name.toLowerCase().includes('móvel') ? 'mecanico_movel' : 'oficina',
                  address: g.address, phone: g.phone, hours: g.hours,
                  google_place_id: g.place_id, google_rating: g.rating, lat: g.lat, lng: g.lng, source: 'Google Places'
                };
                U.toast(`Dados de "${g.name}" importados! Revise e marque "Sou o responsável".`, 'info');
                this.render();
              }
              break;
            }
            case 'toggle-mech-online': {
              const mech = IM.DB.state.providers.find((p) => p.id === id);
              if (mech) {
                await IM.API.setMechanicOnline(this._getProviderOwnerId(id), id, !mech.is_online);
                U.toast(mech.is_online ? 'Mecânico agora está ONLINE.' : 'Mecânico colocado OFFLINE.', 'info');
                this.render();
              }
              break;
            }
            case 'accept-offer': {
              const reqId = target.getAttribute('data-req');
              const provId = target.getAttribute('data-prov');
              await IM.API.acceptEmergencyOffer(this._getProviderOwnerId(provId), reqId, provId);
              U.toast('Chamado reservado para você! As demais ofertas foram encerradas.', 'success');
              this.render();
              break;
            }
            case 'decline-offer': {
              const reqId = target.getAttribute('data-req');
              const provId = target.getAttribute('data-prov');
              await IM.API.declineEmergencyOffer(this._getProviderOwnerId(provId), reqId, provId);
              U.toast('Oferta recusada.', 'info');
              this.render();
              break;
            }
            case 'emg-status': {
              const req = IM.DB.state.emergency_requests.find((r) => r.id === id);
              const actorId = req && req.accepted_provider_id ? this._getProviderOwnerId(req.accepted_provider_id) : this._getProviderOwnerId(this.ctx.selectedMechanicId);
              await IM.API.updateEmergencyStatus(actorId, id, target.getAttribute('data-to'));
              U.toast('Status do socorro atualizado em tempo real!', 'success');
              this.render();
              break;
            }
            case 'demo-quick-book': {
              const provId = target.getAttribute('data-provider');
              const pkgId = target.getAttribute('data-pkg');
              const slots = IM.API.getProviderSlots(provId, U.tomorrowIsoDate(), 120);
              const free = slots.find((s) => s.livre);
              if (!free) throw IM.API.apiErr(409, 'slot_ocupado', 'Sem horário livre amanhã nesta oficina.');
              await IM.API.bookSlot(this.ctx.customerId, {
                provider_id: provId, package_ids: [pkgId], vehicle_id: this.ctx.selectedVehicleId, starts_at: free.starts_at
              });
              U.toast('Reserva criada! Confirme agora no Lado B (Oficina).', 'success');
              this.render();
              break;
            }
            case 'demo-quick-sos':
              await IM.API.createEmergency(this.ctx.customerId, {
                vehicle_id: this.ctx.selectedVehicleId,
                lat: this.ctx.driverPos.lat,
                lng: this.ctx.driverPos.lng,
                address_label: 'Av. Maracanã, próximo ao Metrô — Tijuca, RJ',
                description: 'Carro apagou no sinal, suspeita de bateria/alternador',
                aceitou_preco: true
              });
              U.toast('Socorro disparado (Rodada 1 — 5 km)! Aceite no Lado B.', 'success');
              this.render();
              break;
            case 'demo-finish-sos': {
              const req = IM.DB.state.emergency_requests.find((r) => r.id === id);
              if (req) {
                const actorId = req.accepted_provider_id ? this._getProviderOwnerId(req.accepted_provider_id) : this._getProviderOwnerId(this.ctx.selectedMechanicId);
                await IM.API.updateEmergencyStatus(actorId, id, 'concluido', req.estimated_price_cents);
                U.toast('Socorro concluído e localização ocultada (LGPD)!', 'success');
                this.render();
              }
              break;
            }
            case 'admin-verify-prov': {
              const p = IM.DB.state.providers.find((x) => x.id === id);
              if (p) { await IM.API.adminSetProviderFlags('usr_admin_1', id, { verified: !p.verified }); this.render(); }
              break;
            }
            case 'admin-suspend-prov': {
              const p = IM.DB.state.providers.find((x) => x.id === id);
              if (p) { await IM.API.adminSetProviderFlags('usr_admin_1', id, { suspended: !p.suspended }); this.render(); }
              break;
            }
            case 'admin-del-prov':
              await IM.API.adminDeleteProvider('usr_admin_1', id);
              U.toast('Prestador removido.', 'info');
              this.render();
              break;
            case 'admin-del-user':
              await IM.API.deleteAccountCascade('usr_admin_1', id);
              U.toast('Usuário excluído em cascata.', 'info');
              this.render();
              break;
            case 'switch-customer':
              this.ctx.customerId = id;
              this.ctx.cart = [];
              this.ctx.cartSelectedSlots = {};
              this._saveCart();
              this.ctx.modal = null;
              this._ensureValidSelections();
              U.toast('Conta cliente alternada e carrinho reiniciado.', 'success');
              this.render();
              break;
            case 'export-db-json':
              this._downloadJSON('imecanic_v7_backup.json', IM.DB.exportJSON());
              U.toast('Backup completo do banco exportado em JSON.', 'success');
              break;
            case 'run-tests': {
              this.ctx.testResults = await IM.Tests.runAll();
              const okCount = this.ctx.testResults.filter((r) => r.passed).length;
              U.toast(`Suíte executada: ${okCount}/${this.ctx.testResults.length} testes aprovados!`, okCount === this.ctx.testResults.length ? 'success' : 'error');
              this.render();
              break;
            }
            case 'reset-demo':
              await IM.DB.resetDemo();
              this.ctx.cart = [];
              this.ctx.osmShops = [];
              this.ctx.osmSource = '';
              this.ctx.activeRouteInfo = null;
              this.ctx.activeRouteData = null;
              this.ctx.activeVrpStops = null;
              this.ctx.menuOpen = false;
              this.ctx.modal = null;
              this.ctx.presenterTimerSec = 0;
              this.ctx.presenterRunning = false;
              U.toast('Demo zerada com sucesso! 5 mecânicos móveis online.', 'success');
              this.render();
              break;
            case 'demo-step-1':
              await this._runPresenterStep(0);
              break;
            case 'demo-step-2':
              await this._runPresenterStep(1);
              break;
            case 'demo-step-3':
              await this._runPresenterStep(2);
              break;
            case 'demo-step-4':
              await this._runPresenterStep(3);
              break;
            default:
              break;
          }
        } catch (err) {
          const codeTxt = err && err.status ? `[${err.status} ${err.code}] ` : '';
          U.toast(codeTxt + (err ? err.message : 'Erro inesperado.'), 'error');
        }
      });

      // Change & Input Delegation
      document.addEventListener('change', async (ev) => {
        const t = ev.target;
        const act = t.getAttribute('data-change');

        if (t.id === 'cart-date-input') {
          this.ctx.cartDate = t.value;
          this.ctx.cartSelectedSlots = {};
          this.render();
          return;
        }
        if (t.id === 'cart-time-input') {
          this.ctx.cartStartTime = t.value;
          this.render();
          return;
        }
        if (t.id === 'import-db-file' && t.files && t.files[0]) {
          try {
            const text = await t.files[0].text();
            await IM.DB.importJSON(text);
            U.toast('Backup JSON importado com sucesso!', 'success');
            this.render();
          } catch (err) {
            U.toast('Erro ao importar JSON: ' + err.message, 'error');
          }
          return;
        }

        if (!act) return;
        if (act === 'select-vehicle') { this.ctx.selectedVehicleId = t.value; this._syncCartWithVehicle(true); this.render(); }
        else if (act === 'select-radius') { this.ctx.radiusKm = parseInt(t.value, 10) || 15; this.render(); }
        else if (act === 'select-sort') { this.ctx.sortBy = t.value; this.render(); }
        else if (act === 'toggle-banca-mode') { this.ctx.bancaFormulaMode = t.checked; this.render(); }
        else if (act === 'select-workshop') { this.ctx.selectedWorkshopId = t.value; this.render(); }
        else if (act === 'select-mechanic') { this.ctx.selectedMechanicId = t.value; this.render(); }
      });

      document.addEventListener('input', (ev) => {
        const t = ev.target;
        if (t.id === 'addr-search-input') {
          debouncedAddrSearch(t.value);
        } else if (t.id === 'google-place-query') {
          this.ctx.googleSearchQuery = t.value;
          const gpSlot = document.getElementById('google-places-slot');
          if (gpSlot) gpSlot.innerHTML = IM.Views.renderGooglePlaceSuggestions(this.ctx);
        }
      });

      // Submit Delegation
      document.addEventListener('submit', async (ev) => {
        const form = ev.target;
        if (!form || !form.id) return;
        ev.preventDefault();
        const fd = new FormData(form);

        try {
          if (form.id === 'emergency-form') {
            await IM.API.createEmergency(this.ctx.customerId, {
              vehicle_id: fd.get('vehicle_id'),
              lat: this.ctx.driverPos.lat,
              lng: this.ctx.driverPos.lng,
              address_label: this.ctx.driverPos.label,
              description: fd.get('description'),
              aceitou_preco: fd.get('aceitou_preco') === 'on'
            });
            this.ctx.emergencyDraftDesc = '';
            U.toast('Chamado de socorro disparado! Aguardando aceite em 60s.', 'success');
            this.render();
          } else if (form.id === 'vehicle-form') {
            await IM.API.saveVehicle(this.ctx.customerId, {
              plate: fd.get('plate'), make: fd.get('make'), model: fd.get('model'),
              year: fd.get('year'), category: fd.get('category')
            });
            U.toast('Veículo adicionado à garagem!', 'success');
            this.render();
          } else if (form.id === 'package-form') {
            const items = String(fd.get('items') || '').split(',').map((s) => s.trim()).filter(Boolean);
            await IM.API.savePackage(this._getProviderOwnerId(this.ctx.selectedWorkshopId), this.ctx.selectedWorkshopId, {
              catalog_id: fd.get('catalog_id'),
              title: fd.get('title'),
              included_items: items,
              duration_minutes: fd.get('duration'),
              warranty_days: fd.get('warranty'),
              prices: {
                hatch: U.brlInputToCents(fd.get('price_hatch')),
                sedan: U.brlInputToCents(fd.get('price_sedan')),
                suv: U.brlInputToCents(fd.get('price_suv')),
                moto: U.brlInputToCents(fd.get('price_moto'))
              }
            });
            U.toast('Pacote publicado e visível na busca!', 'success');
            this.render();
          } else if (form.id === 'avail-form') {
            await IM.API.saveAvailability(this._getProviderOwnerId(this.ctx.selectedWorkshopId), this.ctx.selectedWorkshopId, {
              weekday: fd.get('weekday'), start_time: fd.get('start_time'),
              end_time: fd.get('end_time'), slot_minutes: fd.get('slot_minutes'), capacity: fd.get('capacity')
            });
            U.toast('Grade de horário salva!', 'success');
            this.render();
          } else if (form.id === 'provider-register-form') {
            const created = await IM.API.saveProvider(this._getProviderOwnerId(this.ctx.selectedWorkshopId), {
              name: fd.get('name'), kind: fd.get('kind'), address: fd.get('address'),
              phone: fd.get('phone'), google_place_id: fd.get('google_place_id') || null,
              lat: this.ctx.registerDraft.lat, lng: this.ctx.registerDraft.lng,
              google_rating: this.ctx.registerDraft.google_rating,
              confirmou_responsavel: fd.get('confirmou_responsavel') === 'on'
            });
            if (created.kind === 'oficina') {
              this.ctx.selectedWorkshopId = created.id;
              this.ctx.workshopTab = 'packages';
            } else {
              this.ctx.selectedMechanicId = created.id;
              this.ctx.view = 'mechanic';
            }
            U.toast(`Prestador "${created.name}" cadastrado com sucesso!`, 'success');
            this.render();
          } else if (form.id === 'emg-finish-form') {
            const reqId = form.getAttribute('data-id');
            const cents = U.brlInputToCents(fd.get('final_price'));
            const req = IM.DB.state.emergency_requests.find((r) => r.id === reqId);
            const actorId = req && req.accepted_provider_id ? this._getProviderOwnerId(req.accepted_provider_id) : this._getProviderOwnerId(this.ctx.selectedMechanicId);
            await IM.API.updateEmergencyStatus(actorId, reqId, 'concluido', cents);
            U.toast('Socorro concluído! Localização do cliente ocultada (LGPD).', 'success');
            this.render();
          } else if (form.id === 'register-account-form') {
            const prof = await IM.API.registerAccount({
              full_name: fd.get('full_name'), email: fd.get('email'), phone: fd.get('phone'),
              role: fd.get('role'), lgpd_accepted: fd.get('lgpd_accepted') === 'on'
            });
            if (prof.role === 'cliente') this.ctx.customerId = prof.id;
            this.ctx.modal = null;
            U.toast(`Conta "${prof.full_name}" criada com consentimento LGPD registrado!`, 'success');
            this.render();
          } else if (form.id === 'review-form') {
            const refType = fd.get('ref_type');
            const refId = fd.get('ref_id');
            await IM.API.submitReview(this.ctx.customerId, {
              booking_id: refType === 'booking' ? refId : null,
              request_id: refType === 'emergency' ? refId : null,
              rating: fd.get('rating'),
              comment: fd.get('comment')
            });
            this.ctx.modal = null;
            U.toast('Avaliação registrada e nota do prestador recalculada!', 'success');
            this.render();
          } else if (form.id === 'admin-user-form') {
            await IM.API.adminSaveProfile('usr_admin_1', {
              id: fd.get('id') || null, full_name: fd.get('full_name'),
              email: fd.get('email'), phone: fd.get('phone'), role: fd.get('role')
            });
            this.ctx.modal = null;
            U.toast('Usuário salvo com sucesso!', 'success');
            this.render();
          } else if (form.id === 'supabase-form') {
            const url = String(fd.get('url') || '').trim().replace(/\/+$/, '');
            const key = String(fd.get('key') || '').trim();
            try { global.localStorage.setItem(C.LS_SUPA_KEY, JSON.stringify({ url, key })); } catch (e) {}
            if (!url || !key) {
              this.ctx.supaPingMsg = 'Modo 100% Offline/Client-side ativo (credenciais vazias).';
              this.render();
              return;
            }
            this.ctx.supaPingMsg = 'Testando conexão REST com Supabase...';
            this.render();
            try {
              const resp = await fetch(`${url}/rest/v1/`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
              this.ctx.supaPingMsg = resp.ok ? `✓ Conexão REST validada (HTTP ${resp.status}).` : `⚠ Servidor respondeu HTTP ${resp.status}.`;
            } catch (e) {
              this.ctx.supaPingMsg = '⚠ Falha de rede/CORS ao contatar URL do Supabase.';
            }
            this.render();
          }
        } catch (err) {
          const codeTxt = err && err.status ? `[${err.status} ${err.code}] ` : '';
          U.toast(codeTxt + (err ? err.message : 'Erro ao processar formulário.'), 'error');
        }
      });

      // Tecla ESC fecha modais/gavetas; Alt+←/→/Space controla o Modo Display 60s
      document.addEventListener('keydown', async (ev) => {
        if (ev.key === 'Escape' && (this.ctx.modal || this.ctx.cartOpen || this.ctx.menuOpen)) {
          this.ctx.modal = null;
          this.ctx.cartOpen = false;
          this.ctx.menuOpen = false;
          this.render();
          return;
        }
        const tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toLowerCase() : '';
        if (this.ctx.presenterOpen && ev.altKey && !['input', 'textarea', 'select'].includes(tag)) {
          if (ev.key === 'ArrowRight') {
            ev.preventDefault();
            await this._runPresenterStep(this.ctx.presenterStep + 1);
          } else if (ev.key === 'ArrowLeft') {
            ev.preventDefault();
            await this._runPresenterStep(this.ctx.presenterStep - 1);
          } else if (ev.code === 'Space') {
            ev.preventDefault();
            this.ctx.presenterRunning = !this.ctx.presenterRunning;
            this.render();
          }
        }
      });
    }
  };

  IM.App = App;
  document.addEventListener('DOMContentLoaded', () => App.init());
})(window);

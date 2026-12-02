/* IMecanic v6.1 — Renderizadores de Interface (Mobile-First, Multi-Perfil, Demo 50/50 & Modais) */
(function (global) {
  'use strict';
  const IM = (global.IM = global.IM || {});
  const C = IM.Config;
  const U = IM.Utils;

  function findProfile(id) { return IM.DB.state.profiles.find((p) => p.id === id); }
  function findProvider(id) { return IM.DB.state.providers.find((p) => p.id === id); }
  function findVehicle(id) { return IM.DB.state.vehicles.find((v) => v.id === id); }

  const Views = {
    // =========================================================================
    // 1. HEADER + MOBILE MENU + BOTTOM NAV + QUICK CART BAR
    // =========================================================================
    renderChrome(ctx) {
      const pendingBookings = IM.DB.state.bookings.filter((b) => b.status === 'pendente').length;
      const activeEmg = IM.DB.state.emergency_requests.filter((r) => ['ofertado', 'aceito', 'a_caminho', 'no_local'].includes(r.status)).length;
      const cartCount = ctx.cart.length;
      const activeCustomer = findProfile(ctx.customerId);

      // Header desktop/mobile
      const navProfileBtn = (id, label, badge) => {
        const active = ctx.view === id;
        return `<button type="button" data-action="set-view" data-id="${id}" class="px-3 py-1.5 rounded-lg text-sm font-semibold transition flex items-center gap-1.5 ${
          active ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white hover:bg-slate-800'
        }">${label}${badge > 0 ? `<span class="px-1.5 py-0.2 rounded-full text-[11px] font-bold bg-amber-400 text-slate-950">${badge}</span>` : ''}</button>`;
      };

      const headerHtml = `
        <div class="max-w-7xl mx-auto px-3 sm:px-4 h-14 flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <button type="button" data-action="set-view" data-id="driver" class="flex items-center gap-2 text-left min-w-0">
              <div class="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-black text-sm shrink-0 shadow">IM</div>
              <div class="leading-tight truncate">
                <div class="font-bold text-white text-sm sm:text-base flex items-center gap-1.5">
                  IMecanic <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">v6.1</span>
                </div>
                <div class="hidden sm:block text-[11px] text-slate-400 truncate">Preço fechado • Rotas VRP • Socorro 60s</div>
              </div>
            </button>
          </div>

          <!-- Perfis do App (Desktop >= md) -->
          <nav class="hidden md:flex items-center bg-slate-800/80 p-1 rounded-xl border border-slate-700/70 gap-1" aria-label="Perfis do App">
            ${navProfileBtn('driver', 'Motorista', 0)}
            ${navProfileBtn('workshop', 'Oficina', pendingBookings)}
            ${navProfileBtn('mechanic', 'Mecânico', activeEmg)}
          </nav>

          <!-- Ações & Gestão/Banca -->
          <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button type="button" data-action="toggle-presenter" class="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
              ctx.presenterOpen ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm' : 'bg-slate-800 text-emerald-300 border-emerald-500/40 hover:bg-slate-700'
            }">🎬 Display 60s</button>

            <button type="button" data-action="set-view" data-id="demo" class="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
              ctx.view === 'demo' ? 'bg-amber-400 text-slate-950 border-amber-300' : 'bg-amber-500/15 text-amber-300 border-amber-500/40 hover:bg-amber-500/25'
            }">⚡ Demo 50/50</button>

            <button type="button" data-action="open-cart" class="touch-target px-2.5 sm:px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-sm">
              <span>🛒</span>
              <span class="hidden sm:inline">Carrinho</span>
              <span class="px-1.5 py-0.5 rounded-full text-[11px] font-bold ${cartCount > 0 ? 'bg-white text-blue-700' : 'bg-blue-800 text-blue-100'}">${cartCount}</span>
            </button>

            <button type="button" data-action="open-auth" class="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700" title="Conta & LGPD">
              👤 <span class="max-w-[90px] truncate">${U.escapeHtml(activeCustomer ? activeCustomer.full_name.split(' ')[0] : 'Conta')}</span>
            </button>

            <button type="button" data-action="toggle-menu" class="touch-target px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs sm:text-sm font-semibold border border-slate-700 flex items-center gap-1.5" aria-label="Menu e Banca">
              <span>☰</span><span class="hidden sm:inline">Banca</span>
            </button>
          </div>
        </div>
      `;

      // Bottom Nav (Mobile < md) — conforme documentação T01-T17
      let bottomNavHtml = '';
      if (ctx.view === 'driver') {
        const item = (tab, icon, label, highlight) => {
          const on = ctx.driverTab === tab;
          return `<button type="button" data-action="set-driver-tab" data-id="${tab}" class="touch-target flex-1 flex flex-col items-center justify-center py-1.5 text-[11px] font-semibold transition ${
            on ? (highlight ? 'text-amber-600' : 'text-blue-600') : 'text-slate-500'
          }"><span class="text-base leading-none mb-0.5">${icon}</span><span>${label}</span></button>`;
        };
        bottomNavHtml = `
          <div class="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 bottom-nav-safe shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
            <div class="flex items-stretch justify-around px-1">
              ${item('search', '🔍', 'Início', false)}
              ${item('emergency', '🚨', 'Socorro', true)}
              ${item('bookings', '📅', 'Reservas', false)}
              ${item('garage', '🚗', 'Garagem', false)}
            </div>
          </div>`;
      } else if (ctx.view === 'workshop' || ctx.view === 'mechanic') {
        const wItem = (view, tab, icon, label) => {
          const on = ctx.view === view && (view === 'mechanic' || ctx.workshopTab === tab);
          return `<button type="button" data-action="${view === 'mechanic' ? 'set-view' : 'set-workshop-tab'}" data-id="${view === 'mechanic' ? 'mechanic' : tab}" class="touch-target flex-1 flex flex-col items-center justify-center py-1.5 text-[11px] font-semibold transition ${
            on ? 'text-blue-600' : 'text-slate-500'
          }"><span class="text-base leading-none mb-0.5">${icon}</span><span>${label}</span></button>`;
        };
        bottomNavHtml = `
          <div class="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 bottom-nav-safe shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
            <div class="flex items-stretch justify-around px-1">
              ${wItem('workshop', 'panel', '📋', 'Painel')}
              ${wItem('workshop', 'packages', '📦', 'Pacotes')}
              ${wItem('workshop', 'hours', '⏰', 'Horários')}
              ${wItem('mechanic', 'sos', '🔧', 'Socorro')}
            </div>
          </div>`;
      }

      // Barra flutuante de agendamento rápido (<= 4 toques) quando há itens no carrinho
      let quickCartBar = '';
      if (cartCount > 0 && ctx.view === 'driver' && !ctx.cartOpen) {
        const totalCents = ctx.cart.reduce((s, it) => s + it.price_cents, 0);
        const shopsCount = new Set(ctx.cart.map((it) => it.provider_id)).size;
        quickCartBar = `
          <div class="fixed left-3 right-3 ${ctx.presenterOpen ? (ctx.presenterMinimized ? 'bottom-[124px] md:bottom-[76px]' : 'bottom-[205px] md:bottom-[175px]') : 'bottom-[68px] md:bottom-5'} md:left-auto md:right-6 md:max-w-md z-30">
            <div class="bg-slate-900 text-white rounded-2xl shadow-xl border border-slate-700 px-4 py-2.5 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="text-xs text-slate-300 truncate">${cartCount} serviço(s) • ${shopsCount} oficina(s) ${shopsCount > 1 ? '• VRP disponível' : ''}</div>
                <div class="font-bold text-sm text-emerald-400">${U.formatBRL(totalCents)}</div>
              </div>
              <button type="button" data-action="open-cart" class="touch-target px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold shrink-0">
                Escolher horário →
              </button>
            </div>
          </div>`;
      }

      return { headerHtml, bottomNavHtml, quickCartBar };
    },

    renderMenuDrawer(ctx) {
      if (!ctx.menuOpen) return '';
      const activeCustomer = findProfile(ctx.customerId);
      const navItem = (action, id, icon, title, sub, active) => `
        <button type="button" data-action="${action}" data-id="${id}" class="w-full text-left px-3.5 py-3 rounded-xl border transition flex items-center gap-3 ${
          active ? 'bg-blue-50 border-blue-200 text-blue-900' : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
        }">
          <span class="text-lg">${icon}</span>
          <div class="min-w-0 flex-1">
            <div class="font-semibold text-sm">${title}</div>
            <div class="text-xs text-slate-500 truncate">${sub}</div>
          </div>
        </button>`;

      return `
        <div class="im-drawer-backdrop" data-action="close-menu"></div>
        <aside class="im-drawer-panel" role="dialog" aria-label="Menu e Banca">
          <div class="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
            <div>
              <div class="font-bold text-base">Navegação & Banca</div>
              <div class="text-xs text-slate-400">Conta ativa: ${U.escapeHtml(activeCustomer ? activeCustomer.full_name : '—')}</div>
            </div>
            <button type="button" data-action="close-menu" class="touch-target px-2 text-slate-300 hover:text-white text-lg">✕</button>
          </div>
          <div class="flex-1 overflow-y-auto p-4 space-y-5">
            <div>
              <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Perfis do Aplicativo</div>
              <div class="space-y-2">
                ${navItem('set-view', 'driver', '🚗', 'Motorista (Cliente)', 'Busca, Mapa, VRP, Socorro 60s e Garagem', ctx.view === 'driver')}
                ${navItem('set-view', 'workshop', '🏪', 'Oficina Parceira', 'Painel de Reservas, Pacotes, Horários e Cadastro', ctx.view === 'workshop')}
                ${navItem('set-view', 'mechanic', '🔧', 'Mecânico Móvel', 'Presença online e aceite de socorro em 60s', ctx.view === 'mechanic')}
              </div>
            </div>
            <div>
              <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Apresentação & Engenharia</div>
              <div class="space-y-2">
                ${navItem('set-view', 'demo', '⚡', 'Modo Demo Split-Screen (50/50)', 'Motorista e Prestador ao vivo na mesma tela', ctx.view === 'demo')}
                ${navItem('set-view', 'admin', '🛡️', 'Painel Admin & Moderação', 'Métricas GMV, CRUD de Usuários e Oficinas', ctx.view === 'admin')}
                ${navItem('set-view', 'infra', '🗄️', 'Infra / BD & Testes (CT01–CT15)', 'Diagnóstico de ambiente, SQL/JSON e regressão', ctx.view === 'infra')}
                ${navItem('open-demo-guide', '', '🎬', 'Modo Display • Roteiro 60s', 'Teleprompter flutuante com cronômetro ao vivo', ctx.presenterOpen)}
                ${navItem('open-auth', '', '👤', 'Login / Novo Cadastro (LGPD)', 'Fluxo T01/T02 com consentimento explícito', false)}
              </div>
            </div>
            <div class="pt-2 border-t border-slate-200">
              <button type="button" data-action="reset-demo" class="w-full touch-target px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-sm">
                ↻ Resetar Dados da Demo
              </button>
            </div>
          </div>
        </aside>`;
    },

    // =========================================================================
    // 2. VISÃO MOTORISTA (Buscar & Mapa | Socorro 60s | Reservas | Garagem/LGPD)
    // =========================================================================
    renderDriver(ctx) {
      const tabs = [
        { id: 'search', label: '🔍 Buscar Oficinas' },
        { id: 'emergency', label: '🚨 Socorro 24h' },
        { id: 'bookings', label: '📅 Minhas Reservas' },
        { id: 'garage', label: '🚗 Garagem & LGPD' }
      ];

      const desktopTabs = `
        <div class="hidden md:flex items-center gap-2 mb-4 border-b border-slate-200 pb-3">
          ${tabs.map((t) => `
            <button type="button" data-action="set-driver-tab" data-id="${t.id}" class="px-4 py-2 rounded-xl text-sm font-semibold transition ${
              ctx.driverTab === t.id
                ? (t.id === 'emergency' ? 'bg-amber-500 text-slate-950 shadow-sm' : 'bg-blue-600 text-white shadow-sm')
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }">${t.label}</button>`).join('')}
        </div>`;

      let content = '';
      if (ctx.driverTab === 'search') content = this.renderDriverSearch(ctx);
      else if (ctx.driverTab === 'emergency') content = this.renderDriverEmergency(ctx);
      else if (ctx.driverTab === 'bookings') content = this.renderDriverBookings(ctx);
      else content = this.renderDriverGarage(ctx);

      return `<div class="max-w-7xl mx-auto px-3 sm:px-4 pt-4">${desktopTabs}${content}</div>`;
    },

    renderDriverSearch(ctx) {
      const vehicles = IM.API.listVehicles(ctx.customerId);
      const selectedVeh = vehicles.find((v) => v.id === ctx.selectedVehicleId) || vehicles[0];
      const vehCategory = selectedVeh ? selectedVeh.category : 'hatch';
      const catalog = IM.DB.state.service_catalog;

      const results = IM.API.searchWorkshops({
        catalog_id: ctx.selectedCatalogId,
        lat: ctx.driverPos.lat,
        lng: ctx.driverPos.lng,
        vehicle_category: vehCategory,
        radius_km: ctx.radiusKm,
        sort_by: ctx.sortBy
      });

      const cartPkgIds = new Set(ctx.cart.map((it) => it.package_id));

      // Painel de Busca de Endereço Resiliente (3 níveis)
      const addrDropdown = ctx.addressSuggestions.length
        ? `<div class="mt-1 bg-white border border-slate-200 rounded-xl shadow-lg divide-y divide-slate-100 overflow-hidden z-30">
            ${ctx.addressSuggestions.map((s, idx) => `
              <button type="button" data-action="pick-address" data-idx="${idx}" class="w-full text-left px-3 py-2.5 hover:bg-blue-50 text-xs sm:text-sm flex items-center justify-between gap-2">
                <span class="truncate font-medium text-slate-800">📍 ${U.escapeHtml(s.name)}</span>
                <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">${U.escapeHtml(s.source)}</span>
              </button>`).join('')}
          </div>`
        : '';

      const controlsHtml = `
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 sm:p-4 mb-4 space-y-3">
          <!-- Endereço + GPS + Origem -->
          <div class="flex flex-col lg:flex-row gap-2.5">
            <div class="flex-1 relative">
              <div class="flex gap-2">
                <input id="addr-search-input" type="text" value="${U.escapeHtml(ctx.addressQuery)}" placeholder="Digite bairro ou rua no RJ (ex.: Tijuca, Vila Isabel, Méier, Maracanã)..." class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                <button type="button" data-action="run-addr-search" class="touch-target px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold shrink-0">Buscar</button>
                <button type="button" data-action="use-gps" class="touch-target px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs sm:text-sm font-semibold shrink-0" title="Usar GPS do dispositivo">📡 GPS</button>
              </div>
              ${addrDropdown}
              <div class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                <span>Local ativo: <strong class="text-slate-700">${U.escapeHtml(ctx.driverPos.label)}</strong></span>
                <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium text-[10px]">${U.escapeHtml(ctx.driverPos.source)}</span>
                <button type="button" data-action="enable-map-pick" class="text-blue-600 hover:underline font-medium">
                  ${IM.Map.clickPickMode ? '✓ Clique no mapa agora...' : 'Definir no mapa'}
                </button>
              </div>
            </div>

            <!-- Veículo + Socorro CTA -->
            <div class="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <select id="driver-vehicle-select" data-change="select-vehicle" class="touch-target flex-1 sm:w-52 px-3 py-2 rounded-xl border border-slate-300 text-sm font-medium bg-white">
                ${vehicles.length ? vehicles.map((v) => `<option value="${U.escapeHtml(v.id)}" ${selectedVeh && v.id === selectedVeh.id ? 'selected' : ''}>🚗 ${U.escapeHtml(v.model)} (${U.categoryLabel(v.category)})</option>`).join('') : '<option value="">Cadastre um veículo</option>'}
              </select>
              <button type="button" data-action="set-driver-tab" data-id="emergency" class="touch-target px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm shadow-sm shrink-0">
                🚨 Preciso de Socorro
              </button>
            </div>
          </div>

          <!-- Serviços (chips horizontais) + Filtros + Modo Banca + Teste VRP -->
          <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            ${catalog.map((c) => `
              <button type="button" data-action="select-catalog" data-id="${U.escapeHtml(c.id)}" class="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition ${
                ctx.selectedCatalogId === c.id ? 'bg-blue-600 text-white border-blue-600' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }">${U.escapeHtml(c.name)}</button>`).join('')}
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
            <div class="flex flex-wrap items-center gap-2">
              <select data-change="select-radius" class="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium bg-slate-50">
                ${[5, 10, 15, 25].map((r) => `<option value="${r}" ${ctx.radiusKm === r ? 'selected' : ''}>Raio: ${r} km</option>`).join('')}
              </select>
              <select data-change="select-sort" class="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium bg-slate-50">
                <option value="score" ${ctx.sortBy === 'score' ? 'selected' : ''}>Ordenar: Recomendados</option>
                <option value="price" ${ctx.sortBy === 'price' ? 'selected' : ''}>Ordenar: Menor preço</option>
                <option value="distance" ${ctx.sortBy === 'distance' ? 'selected' : ''}>Ordenar: Mais perto</option>
                <option value="rating" ${ctx.sortBy === 'rating' ? 'selected' : ''}>Ordenar: Melhor nota</option>
              </select>
              <label class="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer select-none px-2 py-1 rounded-lg bg-slate-50 border border-slate-200">
                <input type="checkbox" data-change="toggle-banca-mode" ${ctx.bancaFormulaMode ? 'checked' : ''} class="rounded text-blue-600" />
                <span>Modo Banca (Fórmula)</span>
              </label>
            </div>
            <button type="button" data-action="simulate-vrp-combo" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm">
              ⚡ Simular Combo 3 Oficinas (Teste VRP)
            </button>
          </div>
        </div>
      `;

      // Toggle Lista | Mapa no mobile (< lg) para eliminar scroll trap
      const mobileToggle = `
        <div class="lg:hidden flex items-center gap-1 bg-slate-200/80 p-1 rounded-xl mb-3">
          <button type="button" data-action="set-mobile-view" data-id="list" class="touch-target flex-1 rounded-lg text-xs font-bold transition ${
            ctx.mobileSearchMode === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }">📋 Lista (${results.length})</button>
          <button type="button" data-action="set-mobile-view" data-id="map" class="touch-target flex-1 rounded-lg text-xs font-bold transition ${
            ctx.mobileSearchMode === 'map' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }">🗺️ Mapa & Rotas</button>
        </div>`;

      // Lista de Oficinas com Progressive Disclosure (v4.0 UX limpa)
      const listHtml = results.length
        ? results.map((r, idx) => {
            const p = r.provider;
            const inCart = cartPkgIds.has(r.package.id);
            const isExpanded = ctx.bancaFormulaMode || ctx.expandedScores[p.id];
            let badgeHtml = '';
            if (r.highlight) {
              const clsMap = {
                best: 'bg-blue-50 text-blue-700 border-blue-200',
                price: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                dist: 'bg-sky-50 text-sky-700 border-sky-200',
                warn: 'bg-rose-50 text-rose-700 border-rose-200'
              };
              badgeHtml = `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold border ${clsMap[r.highlight.type] || ''}">${U.escapeHtml(r.highlight.label)}</span>`;
            }

            const scoreBars = isExpanded
              ? `<div class="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  ${[
                    ['Preço (35%)', r.breakdown.price, 'bg-blue-600'],
                    ['Distância (30%)', r.breakdown.distance, 'bg-emerald-500'],
                    ['Nota (25%)', r.breakdown.rating, 'bg-amber-500'],
                    ['Horário (10%)', r.breakdown.slot, 'bg-purple-500']
                  ].map(([lbl, pct, col]) => `
                    <div>
                      <div class="flex justify-between text-slate-600 mb-0.5"><span>${lbl}</span><strong>${pct}%</strong></div>
                      <div class="h-1.5 bg-slate-100 rounded-full overflow-hidden"><div class="${col} h-full" style="width:${pct}%"></div></div>
                    </div>`).join('')}
                </div>`
              : '';

            return `
              <article class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:border-blue-300 transition">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-1.5 mb-1">
                      <span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-bold">${idx + 1}</span>
                      ${badgeHtml}
                      ${p.verified ? '<span class="text-[11px] font-semibold text-emerald-700">✓ Verificada</span>' : ''}
                    </div>
                    <h3 class="font-bold text-slate-900 text-base leading-snug truncate">${U.escapeHtml(p.name)}</h3>
                    <p class="text-xs text-slate-500 truncate mt-0.5">${U.escapeHtml(p.address)}</p>
                  </div>
                  <div class="text-right shrink-0">
                    <div class="text-[10px] uppercase font-bold text-slate-400">Preço fechado</div>
                    <div class="text-lg font-extrabold text-slate-900">${U.formatBRL(r.price_cents)}</div>
                    <div class="text-[11px] text-slate-500">${U.formatDuration(r.package.duration_minutes)}</div>
                  </div>
                </div>

                <!-- 3 chips objetivos + nota Google separada como referência -->
                <div class="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-700">
                  <span class="px-2 py-1 rounded-lg bg-slate-100 font-medium">📍 ${U.formatKm(r.distance_m)} (~${r.eta_minutes} min)</span>
                  <span class="px-2 py-1 rounded-lg bg-slate-100 font-medium">🕒 ${r.next_slot ? U.escapeHtml(r.next_slot.label) : 'Ver agenda'}</span>
                  <span class="px-2 py-1 rounded-lg bg-amber-50 text-amber-800 font-semibold">★ ${p.rating_avg.toFixed(1)} (${p.rating_count})</span>
                  <span class="text-[11px] text-slate-400">Google ${Number(p.google_rating || 4.6).toFixed(1)} ★ ref.</span>
                </div>

                <div class="mt-2 text-xs text-slate-500">
                  <strong>Incluso:</strong> ${U.escapeHtml(r.package.included_items.join(' • '))}${r.package.warranty_days > 0 ? ` • Garantia ${r.package.warranty_days}d` : ''}
                </div>

                <div class="mt-2">
                  <button type="button" data-action="toggle-score" data-id="${U.escapeHtml(p.id)}" class="text-[11px] font-semibold text-slate-500 hover:text-blue-600">
                    Por que esta posição? (${r.score_100}/100) ${isExpanded ? '▴' : '▾'}
                  </button>
                  ${scoreBars}
                </div>

                <div class="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <button type="button" data-action="route-shop" data-id="${U.escapeHtml(p.id)}" class="touch-target px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold">
                    🗺️ Traçar Rota
                  </button>
                  <div class="flex items-center gap-2 ml-auto">
                    <button type="button" data-action="open-catalog" data-id="${U.escapeHtml(p.id)}" class="touch-target px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold">
                      Catálogo (${r.total_packages_count})
                    </button>
                    <button type="button" data-action="toggle-cart-pkg" data-provider="${U.escapeHtml(p.id)}" data-pkg="${U.escapeHtml(r.package.id)}" class="touch-target px-3.5 py-1.5 rounded-xl text-xs font-bold shadow-sm transition ${
                      inCart ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }">
                      ${inCart ? '✓ No carrinho' : '+ Carrinho'}
                    </button>
                  </div>
                </div>
              </article>`;
          }).join('')
        : `<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <div class="text-3xl mb-2">🔍</div>
            <h3 class="font-bold text-slate-900">Nenhuma oficina encontrada no raio de ${ctx.radiusKm} km</h3>
            <p class="text-sm text-slate-500 mt-1">Amplie o raio de busca ou mova o pino para a Zona Norte do Rio de Janeiro.</p>
            <button type="button" data-action="expand-radius" class="mt-4 touch-target px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold">Ampliar raio para 25 km</button>
          </div>`;

      // Banner de rota ativa + Botão OpenStreetMap opt-in
      const routeBanner = ctx.activeRouteInfo
        ? `<div class="mb-2.5 px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-2 text-xs">
            <div>
              <strong class="text-blue-900">${U.escapeHtml(ctx.activeRouteInfo.title)}</strong>
              <span class="text-blue-700 ml-1.5">${U.formatKm(ctx.activeRouteInfo.distance_m)} • ~${ctx.activeRouteInfo.duration_min} min</span>
              <span class="ml-1.5 px-1.5 py-0.5 rounded bg-white text-blue-700 font-bold text-[10px]">${U.escapeHtml(ctx.activeRouteInfo.mode)}</span>
            </div>
            <button type="button" data-action="clear-route" class="text-blue-700 hover:text-blue-950 font-bold px-1">✕</button>
          </div>`
        : '';

      const mapColHtml = `
        <div class="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div class="flex items-center gap-2 text-[11px] font-semibold text-slate-600">
              <span><span class="inline-block w-2.5 h-2.5 rounded-full bg-red-600"></span> Você</span>
              <span><span class="inline-block w-2.5 h-2.5 rounded-full bg-blue-600"></span> Parceiras (${results.length})</span>
              <span><span class="inline-block w-2.5 h-2.5 rounded-full bg-emerald-600"></span> Mecânicos</span>
              ${ctx.osmShops.length ? `<span><span class="inline-block w-2.5 h-2.5 rounded-full bg-slate-600"></span> OSM (${ctx.osmShops.length})</span>` : ''}
            </div>
            <button type="button" data-action="load-osm-shops" class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
              ctx.osmLoading ? 'bg-slate-100 text-slate-400 border-slate-200' : 'bg-slate-900 hover:bg-slate-800 text-white border-slate-900'
            }" ${ctx.osmLoading ? 'disabled' : ''}>
              ${ctx.osmLoading ? 'Consultando OSM...' : (ctx.osmShops.length ? `↻ Atualizar OSM (${ctx.osmShops.length})` : '🌍 Carregar oficinas reais (OpenStreetMap)')}
            </button>
          </div>
          ${routeBanner}
          <div id="main-map" class="map-box-main"></div>
          <p class="mt-2 text-[11px] text-slate-500">
            Dica: arraste o pino vermelho ou carregue pontos públicos do OpenStreetMap (licença aberta ODbL, sem scraping do Google) para testar reivindicação de oficina.
          </p>
        </div>`;

      return `
        ${controlsHtml}
        ${mobileToggle}
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div class="lg:col-span-7 space-y-3 ${ctx.mobileSearchMode === 'map' ? 'hidden lg:block' : 'block'}">
            ${listHtml}
          </div>
          <div class="lg:col-span-5 lg:sticky lg:top-16 ${ctx.mobileSearchMode === 'list' ? 'hidden lg:block' : 'block'}">
            ${mapColHtml}
          </div>
        </div>`;
    },

    renderDriverEmergency(ctx) {
      const vehicles = IM.API.listVehicles(ctx.customerId);
      const selectedVeh = vehicles.find((v) => v.id === ctx.selectedVehicleId) || vehicles[0];
      const allMine = IM.API.listEmergenciesForActor(ctx.customerId);
      const active = allMine.find((r) => ['aberto', 'ofertado', 'aceito', 'a_caminho', 'no_local'].includes(r.status));
      const est = IM.API.estimateEmergencyPrice(ctx.driverPos.lat, ctx.driverPos.lng);

      let leftCard = '';
      if (active) {
        const mech = active.accepted_provider_id ? findProvider(active.accepted_provider_id) : null;
        const roundOffers = IM.DB.state.dispatch_offers.filter((o) => o.request_id === active.id && o.round === active.round && o.response === 'enviada');
        let secLeft = 0;
        if (roundOffers.length) {
          secLeft = Math.max(0, Math.ceil((new Date(roundOffers[0].expires_at).getTime() - Date.now()) / 1000));
        }

        const steps = [
          { id: 'ofertado', label: 'Buscando' },
          { id: 'aceito', label: 'Aceito' },
          { id: 'a_caminho', label: 'A caminho' },
          { id: 'no_local', label: 'No local' },
          { id: 'concluido', label: 'Concluído' }
        ];
        const stepOrder = { aberto: 0, ofertado: 0, aceito: 1, a_caminho: 2, no_local: 3, concluido: 4 };
        const curIdx = stepOrder[active.status] !== undefined ? stepOrder[active.status] : 0;

        leftCard = `
          <div class="bg-white rounded-2xl border-2 border-amber-300 p-4 sm:p-5 shadow-sm space-y-4">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="text-xs font-bold uppercase text-amber-700">Chamado em andamento</div>
                <h2 class="font-bold text-lg text-slate-900 mt-0.5">${U.escapeHtml(active.description)}</h2>
                <p class="text-xs text-slate-500 mt-0.5">📍 ${U.escapeHtml(active.address_label)}</p>
              </div>
              ${U.statusBadge(active.status)}
            </div>

            <!-- Timeline -->
            <div class="grid grid-cols-5 gap-1">
              ${steps.map((st, i) => `
                <div class="text-center">
                  <div class="h-2 rounded-full mb-1 ${i <= curIdx ? 'bg-amber-500' : 'bg-slate-200'}"></div>
                  <div class="text-[10px] font-semibold ${i <= curIdx ? 'text-slate-900' : 'text-slate-400'}">${st.label}</div>
                </div>`).join('')}
            </div>

            ${active.status === 'ofertado' ? `
              <div class="bg-indigo-50 border border-indigo-200 rounded-xl p-3.5 space-y-2">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold text-indigo-900">Rodada ${active.round}/3 • Raio ${active.radius_km} km</span>
                  <span class="text-sm font-black text-indigo-700" data-countdown="${U.escapeHtml(active.id)}">${secLeft}s</span>
                </div>
                <div class="h-2 bg-indigo-200 rounded-full overflow-hidden">
                  <div class="bg-indigo-600 h-full transition-all" style="width:${Math.round((secLeft / 60) * 100)}%"></div>
                </div>
                <div class="text-xs text-indigo-800">${roundOffers.length} mecânico(s) mais próximo(s) notificado(s) simultaneamente.</div>
                <div class="flex flex-wrap gap-2 pt-1">
                  <button type="button" data-action="advance-round" data-id="${U.escapeHtml(active.id)}" class="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold">
                    ⏩ Avançar 60s (Testar ampliação de raio)
                  </button>
                  <button type="button" data-action="set-view" data-id="mechanic" class="px-3 py-1.5 rounded-lg bg-white border border-indigo-300 text-indigo-800 text-xs font-bold">
                    Abrir Painel do Mecânico →
                  </button>
                </div>
              </div>` : ''}

            ${mech ? `
              <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div class="text-xs font-bold text-emerald-800">Mecânico a caminho</div>
                  <div class="font-bold text-slate-900">${U.escapeHtml(mech.name)}</div>
                  <div class="text-xs text-slate-600">★ ${mech.rating_avg.toFixed(1)} (${mech.rating_count}) • ETA ~${active.eta_minutes} min • ${U.escapeHtml(mech.phone)}</div>
                </div>
                <button type="button" data-action="simulate-mech-drop" data-id="${U.escapeHtml(active.id)}" class="px-2.5 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-[11px] font-semibold" title="Simular queda de conexão >120s (CT07)">
                  Simular queda >120s
                </button>
              </div>` : ''}

            <div class="grid grid-cols-2 gap-3 text-sm bg-slate-50 rounded-xl p-3 border border-slate-200">
              <div>
                <div class="text-[11px] text-slate-500">Estimativa inicial</div>
                <div class="font-bold text-slate-900">${U.formatBRL(active.estimated_price_cents)}</div>
              </div>
              <div>
                <div class="text-[11px] text-slate-500">Teto garantido (+25%)</div>
                <div class="font-bold text-emerald-700">${U.formatBRL(active.price_cap_cents)}</div>
              </div>
            </div>

            ${['aberto', 'ofertado', 'aceito'].includes(active.status) ? `
              <button type="button" data-action="cancel-emergency" data-id="${U.escapeHtml(active.id)}" class="w-full touch-target px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold">
                Cancelar chamado ${active.status === 'aceito' ? '(cobra taxa de deslocamento de ' + U.formatBRL(C.CANCEL_AFTER_ACCEPT_FEE_CENTS) + ')' : '(sem custo)'}
              </button>` : ''}
          </div>`;
      } else {
        const demandLabel = est.multiplier > 1.05 ? `Demanda elevada (${est.multiplier}x)` : 'Demanda normal (1,0x)';
        leftCard = `
          <form id="emergency-form" class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
            <div class="flex items-center justify-between">
              <div>
                <h2 class="font-bold text-lg text-slate-900">🚨 Chamar Socorro Mecânico</h2>
                <p class="text-xs text-slate-500">Despacho automático por proximidade em rodadas de 60s (5 → 10 → 20 km).</p>
              </div>
              <span class="px-2.5 py-1 rounded-full text-xs font-bold ${est.online_count > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">
                ● ${est.online_count} online
              </span>
            </div>

            ${est.online_count === 0 ? `<div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">Nenhum mecânico móvel online no momento. Você ainda pode abrir o chamado para testar o fluxo de esgotamento (CT06) ou colocar um mecânico online na aba Mecânico.</div>` : ''}

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Veículo em pane</label>
              <select name="vehicle_id" class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white" required>
                ${vehicles.map((v) => `<option value="${U.escapeHtml(v.id)}" ${selectedVeh && v.id === selectedVeh.id ? 'selected' : ''}>${U.escapeHtml(v.make)} ${U.escapeHtml(v.model)} (${U.escapeHtml(v.plate)})</option>`).join('')}
              </select>
            </div>

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">O que aconteceu com o veículo?</label>
              <textarea name="description" rows="3" minlength="5" maxlength="500" required placeholder="Ex.: Carro não liga na Av. Maracanã, painel piscando (suspeita de bateria)..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-amber-500 outline-none">${U.escapeHtml(ctx.emergencyDraftDesc)}</textarea>
            </div>

            <!-- Card transparente de preço com teto +25% -->
            <div class="rounded-xl bg-slate-900 text-white p-4 space-y-2">
              <div class="flex items-center justify-between text-xs text-slate-300">
                <span>${demandLabel}</span>
                <span>ETA estimado: ~${est.eta_minutes} min</span>
              </div>
              <div class="flex items-end justify-between gap-2">
                <div>
                  <div class="text-[11px] text-slate-400">Estimativa</div>
                  <div class="text-2xl font-extrabold">${U.formatBRL(est.estimated_price_cents)}</div>
                </div>
                <div class="text-right">
                  <div class="text-[11px] text-emerald-300 font-semibold">Teto garantido (+25%)</div>
                  <div class="text-lg font-bold text-emerald-400">${U.formatBRL(est.price_cap_cents)}</div>
                </div>
              </div>
              <div class="text-[11px] text-slate-300 pt-1 border-t border-slate-700">
                ✓ Você <strong>nunca paga acima</strong> de ${U.formatBRL(est.price_cap_cents)} sem nova aprovação.
              </div>
              <details class="text-[11px] text-slate-400">
                <summary class="cursor-pointer hover:text-white font-semibold">Como calculamos?</summary>
                <div class="mt-1.5 space-y-0.5 text-slate-300">
                  <div>• Taxa de diagnóstico: ${U.formatBRL(est.diagnostic_cents)}</div>
                  <div>• Deslocamento (${est.distance_km_billed} km × ${U.formatBRL(est.per_km_cents)}): ${U.formatBRL(est.distance_km_billed * est.per_km_cents)}</div>
                  <div>• Multiplicador dinâmico limitado (1,0x–1,3x): ${est.multiplier}x</div>
                  <div>• Teto de proteção ao motorista: +25% sobre a estimativa</div>
                </div>
              </details>
            </div>

            <label class="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input type="checkbox" name="aceitou_preco" required class="mt-0.5 rounded text-amber-600" />
              <span>Confirmo que aceito a estimativa de <strong>${U.formatBRL(est.estimated_price_cents)}</strong> e o teto garantido de <strong>${U.formatBRL(est.price_cap_cents)}</strong>.</span>
            </label>

            <button type="submit" class="w-full touch-target px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm shadow">
              🚨 Chamar Mecânico Agora
            </button>
          </form>`;
      }

      // Histórico de chamados encerrados
      const history = allMine.filter((r) => ['concluido', 'cancelado', 'sem_atendimento'].includes(r.status));
      const historyHtml = history.length
        ? `<div class="mt-4 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <h3 class="font-bold text-sm text-slate-900 mb-3">Histórico de Socorros</h3>
            <div class="space-y-2.5">
              ${history.map((r) => {
                const mech = r.accepted_provider_id ? findProvider(r.accepted_provider_id) : null;
                const alreadyRev = IM.DB.state.reviews.some((rev) => rev.author_id === ctx.customerId && rev.request_id === r.id);
                return `
                  <div class="p-3 rounded-xl border border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <div class="font-bold text-slate-900">${U.escapeHtml(r.description)}</div>
                      <div class="text-slate-500">${mech ? U.escapeHtml(mech.name) + ' • ' : ''}${U.formatDateTimeSP(r.created_at)} ${r.final_price_cents ? '• Final: <strong>' + U.formatBRL(r.final_price_cents) + '</strong>' : ''}</div>
                    </div>
                    <div class="flex items-center gap-2">
                      ${U.statusBadge(r.status)}
                      ${r.status === 'concluido' && !alreadyRev ? `<button type="button" data-action="open-review" data-type="emergency" data-id="${U.escapeHtml(r.id)}" class="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold">★ Avaliar</button>` : ''}
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </div>`
        : '';

      return `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div class="lg:col-span-6">${leftCard}${historyHtml}</div>
          <div class="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
            <div class="flex items-center justify-between mb-2 text-xs">
              <strong class="text-slate-800">Mapa de Despacho (Raios 5 / 10 / 20 km)</strong>
              <span class="text-slate-500">${active ? 'Local travado no chamado' : 'Arraste o pino SOS'}</span>
            </div>
            <div id="emergency-map" class="map-box-emergency"></div>
          </div>
        </div>`;
    },

    renderDriverBookings(ctx) {
      const list = IM.API.listBookingsForActor(ctx.customerId);
      if (!list.length) {
        return `
          <div class="bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm">
            <div class="text-3xl mb-2">📅</div>
            <h3 class="font-bold text-slate-900">Você ainda não possui agendamentos</h3>
            <p class="text-sm text-slate-500 mt-1">Escolha um serviço com preço fechado e agende em poucos toques.</p>
            <button type="button" data-action="set-driver-tab" data-id="search" class="mt-4 touch-target px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold">Buscar Oficinas</button>
          </div>`;
      }

      return `
        <div class="space-y-3">
          ${list.map((bk) => {
            const prov = findProvider(bk.provider_id);
            const veh = findVehicle(bk.vehicle_id);
            const alreadyRev = IM.DB.state.reviews.some((r) => r.author_id === ctx.customerId && r.booking_id === bk.id);
            const itemsText = (bk.items || []).map((i) => i.title).join(' + ');
            return `
              <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="space-y-1">
                  <div class="flex flex-wrap items-center gap-2">
                    ${U.statusBadge(bk.status)}
                    <span class="text-xs font-semibold text-slate-500">${U.formatDateTimeSP(bk.starts_at)} – ${U.formatTimeSP(bk.ends_at)}</span>
                  </div>
                  <div class="font-bold text-slate-900">${U.escapeHtml(prov ? prov.name : 'Oficina')}</div>
                  <div class="text-xs text-slate-600">${U.escapeHtml(itemsText)} • ${U.formatDuration(bk.total_duration_minutes)}</div>
                  <div class="text-xs text-slate-500">🚗 ${veh ? U.escapeHtml(veh.make + ' ' + veh.model + ' (' + veh.plate + ')') : '—'} • <strong class="text-slate-900">${U.formatBRL(bk.price_cents)}</strong></div>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  ${['pendente', 'confirmado'].includes(bk.status) ? `<button type="button" data-action="cancel-booking" data-id="${U.escapeHtml(bk.id)}" class="touch-target px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold">Cancelar</button>` : ''}
                  ${bk.status === 'concluido' && !alreadyRev ? `<button type="button" data-action="open-review" data-type="booking" data-id="${U.escapeHtml(bk.id)}" class="touch-target px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold">★ Avaliar serviço</button>` : ''}
                  ${alreadyRev ? '<span class="text-xs font-semibold text-emerald-700">✓ Avaliado</span>' : ''}
                </div>
              </div>`;
          }).join('')}
        </div>`;
    },

    renderDriverGarage(ctx) {
      const vehicles = IM.API.listVehicles(ctx.customerId);
      const profile = findProfile(ctx.customerId);

      return `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div class="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
            <div class="flex items-center justify-between">
              <div>
                <h2 class="font-bold text-base text-slate-900">🚗 Minha Garagem</h2>
                <p class="text-xs text-slate-500">A categoria do veículo define automaticamente o preço fechado dos pacotes.</p>
              </div>
            </div>

            <div class="space-y-2.5">
              ${vehicles.map((v) => `
                <div class="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <div class="font-bold text-sm text-slate-900">${U.escapeHtml(v.make)} ${U.escapeHtml(v.model)} (${v.year})</div>
                    <div class="text-xs text-slate-500">Placa: <strong class="font-mono text-slate-800">${U.escapeHtml(v.plate)}</strong> • Categoria: <strong>${U.categoryLabel(v.category)}</strong></div>
                  </div>
                  <button type="button" data-action="delete-vehicle" data-id="${U.escapeHtml(v.id)}" class="touch-target px-2.5 py-1 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50">Excluir</button>
                </div>`).join('') || '<p class="text-sm text-slate-500">Nenhum veículo cadastrado.</p>'}
            </div>

            <form id="vehicle-form" class="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input name="plate" placeholder="Placa (ABC1D23 ou ABC1234)" required class="touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm uppercase" />
              <select name="category" class="touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white" required>
                ${C.VEHICLE_CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join('')}
              </select>
              <input name="make" placeholder="Marca (ex.: Volkswagen)" required class="touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input name="model" placeholder="Modelo (ex.: Gol 1.6)" required class="touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input name="year" type="number" min="1980" max="2100" value="2020" required class="touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <button type="submit" class="touch-target px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm">+ Adicionar Veículo</button>
            </form>
          </div>

          <div class="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
            <h2 class="font-bold text-base text-slate-900">🔒 Privacidade & Direitos LGPD</h2>
            <div class="text-xs text-slate-600 space-y-1.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div><strong>Titular:</strong> ${U.escapeHtml(profile ? profile.full_name : '—')}</div>
              <div><strong>E-mail:</strong> ${U.escapeHtml(profile ? profile.email : '—')}</div>
              <div><strong>Consentimento registrado em:</strong> ${U.formatDateTimeSP(profile && profile.lgpd_consent_at)}</div>
              <div class="pt-1 text-slate-500">Coleta mínima sem CPF; localização exata usada somente na busca/socorro e ocultada automaticamente do prestador após conclusão.</div>
            </div>
            <div class="flex flex-col gap-2">
              <button type="button" data-action="export-lgpd" class="touch-target w-full px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold">
                ⬇ Exportar Meus Dados (JSON)
              </button>
              <button type="button" data-action="open-auth" class="touch-target w-full px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-semibold">
                👤 Trocar Conta / Novo Cadastro LGPD
              </button>
              <button type="button" data-action="delete-my-account" class="touch-target w-full px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-sm font-bold">
                🗑 Excluir Minha Conta (Cascade)
              </button>
            </div>
          </div>
        </div>`;
    },

    // =========================================================================
    // 3. VISÃO OFICINA (Painel | Pacotes CRUD | Horários CRUD | Cadastro Assistido)
    // =========================================================================
    renderWorkshop(ctx) {
      const workshops = IM.DB.state.providers.filter((p) => p.kind === 'oficina');
      const current = workshops.find((w) => w.id === ctx.selectedWorkshopId) || workshops[0];
      if (!current) return '<div class="p-6 text-center text-slate-500">Nenhuma oficina cadastrada.</div>';

      const subTabs = [
        { id: 'panel', label: '📋 Painel de Reservas' },
        { id: 'packages', label: '📦 Pacotes & Preços' },
        { id: 'hours', label: '⏰ Horários' },
        { id: 'register', label: '📍 Cadastro Assistido (Google / OSM)' }
      ];

      const headerBar = `
        <div class="bg-white rounded-2xl border border-slate-200 p-4 mb-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div class="text-[11px] font-bold uppercase text-blue-600">Painel do Prestador (Oficina)</div>
            <div class="flex flex-wrap items-center gap-2 mt-1">
              <select data-change="select-workshop" class="touch-target px-3 py-1.5 rounded-xl border border-slate-300 text-sm font-bold bg-white">
                ${workshops.map((w) => `<option value="${U.escapeHtml(w.id)}" ${w.id === current.id ? 'selected' : ''}>${U.escapeHtml(w.name)}</option>`).join('')}
              </select>
              <span class="text-xs text-slate-500">★ ${current.rating_avg.toFixed(1)} (${current.rating_count})</span>
            </div>
          </div>
          <div class="flex gap-1.5 overflow-x-auto no-scrollbar">
            ${subTabs.map((t) => `
              <button type="button" data-action="set-workshop-tab" data-id="${t.id}" class="px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                ctx.workshopTab === t.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }">${t.label}</button>`).join('')}
          </div>
        </div>`;

      let body = '';
      if (ctx.workshopTab === 'panel') {
        const bks = IM.API.listBookingsForActor(current.owner_id, current.id);
        const pending = bks.filter((b) => b.status === 'pendente');
        const confirmed = bks.filter((b) => b.status === 'confirmado');
        const revenue = bks.filter((b) => ['confirmado', 'concluido'].includes(b.status)).reduce((s, b) => s + b.price_cents, 0);

        body = `
          <div class="grid grid-cols-3 gap-3 mb-4">
            <div class="bg-white rounded-2xl border border-slate-200 p-3.5"><div class="text-xs text-slate-500">Pendentes</div><div class="text-2xl font-black text-amber-600">${pending.length}</div></div>
            <div class="bg-white rounded-2xl border border-slate-200 p-3.5"><div class="text-xs text-slate-500">Confirmadas</div><div class="text-2xl font-black text-blue-600">${confirmed.length}</div></div>
            <div class="bg-white rounded-2xl border border-slate-200 p-3.5"><div class="text-xs text-slate-500">Receita</div><div class="text-xl sm:text-2xl font-black text-emerald-600">${U.formatBRL(revenue)}</div></div>
          </div>
          <div class="space-y-3">
            ${bks.length ? bks.map((bk) => {
              const cust = findProfile(bk.customer_id);
              const veh = findVehicle(bk.vehicle_id);
              return `
                <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div class="flex items-center gap-2 mb-1">
                      ${U.statusBadge(bk.status)}
                      <span class="text-xs font-bold text-slate-700">${U.formatDateTimeSP(bk.starts_at)} – ${U.formatTimeSP(bk.ends_at)}</span>
                    </div>
                    <div class="font-bold text-slate-900">${U.escapeHtml(cust ? cust.full_name : 'Cliente')} • ${U.formatBRL(bk.price_cents)}</div>
                    <div class="text-xs text-slate-600">${U.escapeHtml((bk.items || []).map((i) => i.title).join(' + '))} • 🚗 ${veh ? U.escapeHtml(veh.model + ' (' + veh.plate + ')') : '—'}</div>
                  </div>
                  <div class="flex flex-wrap gap-2">
                    ${bk.status === 'pendente' ? `
                      <button type="button" data-action="bk-transition" data-id="${U.escapeHtml(bk.id)}" data-to="confirmado" class="touch-target px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">✓ Confirmar</button>
                      <button type="button" data-action="bk-transition" data-id="${U.escapeHtml(bk.id)}" data-to="recusado" class="touch-target px-3.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold">✕ Recusar</button>` : ''}
                    ${bk.status === 'confirmado' ? `
                      <button type="button" data-action="bk-transition" data-id="${U.escapeHtml(bk.id)}" data-to="concluido" class="touch-target px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">✓ Concluir</button>
                      <button type="button" data-action="bk-transition" data-id="${U.escapeHtml(bk.id)}" data-to="nao_compareceu" class="touch-target px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold">Não compareceu</button>` : ''}
                  </div>
                </div>`;
            }).join('') : '<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">Nenhuma reserva para esta oficina ainda. Faça um agendamento pela visão Motorista ou no Demo 50/50.</div>'}
          </div>`;
      } else if (ctx.workshopTab === 'packages') {
        const pkgs = IM.DB.state.packages.filter((k) => k.provider_id === current.id);
        body = `
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div class="lg:col-span-7 space-y-3">
              ${pkgs.map((k) => {
                const prices = IM.DB.state.package_prices.filter((pp) => pp.package_id === k.id);
                return `
                  <div class="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row justify-between gap-3">
                    <div>
                      <div class="flex items-center gap-2">
                        <span class="font-bold text-slate-900">${U.escapeHtml(k.title)}</span>
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${k.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}">${k.active ? 'Ativo' : 'Pausado'}</span>
                      </div>
                      <div class="text-xs text-slate-500 mt-0.5">${U.formatDuration(k.duration_minutes)} • Garantia ${k.warranty_days}d • ${U.escapeHtml(k.included_items.join(', '))}</div>
                      <div class="flex flex-wrap gap-1.5 mt-2">
                        ${prices.map((pr) => `<span class="px-2 py-0.5 rounded bg-slate-100 text-[11px] font-semibold">${U.categoryLabel(pr.category)}: ${U.formatBRL(pr.price_cents)}</span>`).join('')}
                      </div>
                    </div>
                    <button type="button" data-action="toggle-pkg-active" data-id="${U.escapeHtml(k.id)}" class="touch-target px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold self-start">${k.active ? 'Pausar' : 'Reativar'}</button>
                  </div>`;
              }).join('')}
            </div>
            <form id="package-form" class="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 space-y-3 self-start">
              <h3 class="font-bold text-sm text-slate-900">+ Publicar Novo Pacote</h3>
              <select name="catalog_id" class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                ${IM.DB.state.service_catalog.map((c) => `<option value="${U.escapeHtml(c.id)}">${U.escapeHtml(c.name)}</option>`).join('')}
              </select>
              <input name="title" placeholder="Título do pacote (ex.: Revisão Premium)" required class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input name="items" placeholder="Itens inclusos separados por vírgula" value="Óleo sintético, Filtro, Diagnóstico OBD" class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <div class="grid grid-cols-2 gap-2">
                <input name="duration" type="number" min="15" max="600" value="60" placeholder="Duração (min)" required class="touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input name="warranty" type="number" min="0" value="90" placeholder="Garantia (dias)" class="touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              </div>
              <div class="grid grid-cols-2 gap-2 text-xs">
                <label>Hatch (R$)<input name="price_hatch" value="239,00" class="mt-1 w-full px-2.5 py-2 rounded-lg border border-slate-300" /></label>
                <label>Sedã (R$)<input name="price_sedan" value="269,00" class="mt-1 w-full px-2.5 py-2 rounded-lg border border-slate-300" /></label>
                <label>SUV (R$)<input name="price_suv" value="309,00" class="mt-1 w-full px-2.5 py-2 rounded-lg border border-slate-300" /></label>
                <label>Moto (R$)<input name="price_moto" value="169,00" class="mt-1 w-full px-2.5 py-2 rounded-lg border border-slate-300" /></label>
              </div>
              <button type="submit" class="w-full touch-target px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold">Publicar Pacote</button>
            </form>
          </div>`;
      } else if (ctx.workshopTab === 'hours') {
        const rules = IM.DB.state.availability.filter((a) => a.provider_id === current.id).sort((a, b) => a.weekday - b.weekday);
        body = `
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div class="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
              <h3 class="font-bold text-sm text-slate-900 mb-2">Grade Semanal Ativa</h3>
              ${rules.map((r) => `
                <div class="p-3 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <strong>${U.weekdayName(r.weekday)}</strong>: ${r.start_time} – ${r.end_time}
                    <span class="text-xs text-slate-500 ml-1">(slots ${r.slot_minutes}min • ${r.capacity} vaga(s))</span>
                  </div>
                  <button type="button" data-action="delete-avail" data-id="${U.escapeHtml(r.id)}" class="text-xs font-bold text-rose-600 hover:underline">Remover</button>
                </div>`).join('')}
            </div>
            <form id="avail-form" class="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 space-y-3 self-start">
              <h3 class="font-bold text-sm text-slate-900">Definir / Atualizar Dia</h3>
              <select name="weekday" class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                ${[0, 1, 2, 3, 4, 5, 6].map((d) => `<option value="${d}" ${d === 1 ? 'selected' : ''}>${U.weekdayName(d)}</option>`).join('')}
              </select>
              <div class="grid grid-cols-2 gap-2">
                <label class="text-xs">Início<input name="start_time" type="time" value="08:00" required class="mt-1 w-full px-2.5 py-2 rounded-lg border border-slate-300" /></label>
                <label class="text-xs">Fim<input name="end_time" type="time" value="18:00" required class="mt-1 w-full px-2.5 py-2 rounded-lg border border-slate-300" /></label>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <label class="text-xs">Slot (min)<select name="slot_minutes" class="mt-1 w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white"><option value="30">30</option><option value="60" selected>60</option><option value="90">90</option><option value="120">120</option></select></label>
                <label class="text-xs">Capacidade<input name="capacity" type="number" min="1" max="10" value="2" required class="mt-1 w-full px-2.5 py-2 rounded-lg border border-slate-300" /></label>
              </div>
              <button type="submit" class="w-full touch-target px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold">Salvar Horário</button>
            </form>
          </div>`;
      } else {
        // Cadastro Assistido T12 (Google Places simulado + Claim OSM + Mapa interativo)
        const d = ctx.registerDraft;
        const q = U.normalizeText(ctx.googleSearchQuery);
        const suggestions = q
          ? C.GOOGLE_PLACES_MOCK.filter((g) => U.normalizeText(g.name + ' ' + g.address).includes(q))
          : C.GOOGLE_PLACES_MOCK;

        body = `
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div class="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div class="text-xs font-bold uppercase text-blue-600">Passo 1 • Busca Assistida (Sem Scraping)</div>
              <p class="text-xs text-slate-500">Busque o estabelecimento via simulação Google Places API (New) ou reivindique uma oficina real no mapa via OpenStreetMap.</p>
              <input id="google-place-query" value="${U.escapeHtml(ctx.googleSearchQuery)}" placeholder="Buscar nome da oficina no Google..." class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <div class="space-y-2">
                ${suggestions.map((g) => `
                  <button type="button" data-action="pick-google-place" data-id="${U.escapeHtml(g.place_id)}" class="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 transition">
                    <div class="font-bold text-sm text-slate-900">${U.escapeHtml(g.name)}</div>
                    <div class="text-xs text-slate-500">${U.escapeHtml(g.address)}</div>
                    <div class="text-[11px] text-blue-700 font-semibold mt-1">Google ★ ${g.rating} • ${U.escapeHtml(g.phone)}</div>
                  </button>`).join('')}
              </div>
            </div>

            <form id="provider-register-form" class="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div class="flex items-center justify-between">
                <div class="text-xs font-bold uppercase text-emerald-700">Passo 2 • Revisão & Confirmação de Titularidade</div>
                ${d.source ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">Pré-preenchido via ${U.escapeHtml(d.source)}</span>` : ''}
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input name="name" value="${U.escapeHtml(d.name)}" placeholder="Nome da oficina ou mecânico" required class="touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <select name="kind" class="touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                  <option value="oficina" ${d.kind === 'oficina' ? 'selected' : ''}>Oficina Física</option>
                  <option value="mecanico_movel" ${d.kind === 'mecanico_movel' ? 'selected' : ''}>Mecânico Móvel</option>
                </select>
                <input name="address" value="${U.escapeHtml(d.address)}" placeholder="Endereço completo" required class="sm:col-span-2 touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input name="phone" value="${U.escapeHtml(d.phone)}" placeholder="Telefone / WhatsApp" class="touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input name="google_place_id" value="${U.escapeHtml(d.google_place_id)}" placeholder="google_place_id (opcional)" class="touch-target px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-mono" />
              </div>
              <div>
                <div class="text-xs font-semibold text-slate-600 mb-1">Ajuste a localização exata no mapa (Lat: ${Number(d.lat).toFixed(4)}, Lng: ${Number(d.lng).toFixed(4)}):</div>
                <div id="picker-map" class="map-box-picker"></div>
              </div>
              <label class="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                <input type="checkbox" name="confirmou_responsavel" required class="mt-0.5 rounded text-blue-600" />
                <span><strong>Sou o responsável legal</strong> por este negócio e autorizo a publicação destes dados confirmados no IMecanic.</span>
              </label>
              <button type="submit" class="w-full touch-target px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm">
                ✓ Confirmar e Cadastrar Prestador
              </button>
            </form>
          </div>`;
      }

      return `<div class="max-w-7xl mx-auto px-3 sm:px-4 pt-4">${headerBar}${body}</div>`;
    },

    // =========================================================================
    // 4. VISÃO MECÂNICO MÓVEL (Presença + Ofertas 60s + Fluxo de Status)
    // =========================================================================
    renderMechanic(ctx) {
      const mechs = IM.DB.state.providers.filter((p) => p.kind === 'mecanico_movel');
      const current = mechs.find((m) => m.id === ctx.selectedMechanicId) || mechs[0];
      if (!current) return '<div class="p-6 text-center text-slate-500">Nenhum mecânico móvel cadastrado.</div>';

      const offers = IM.DB.state.dispatch_offers.filter((o) => o.provider_id === current.id && o.response === 'enviada');
      const myEmergencies = IM.API.listEmergenciesForActor(current.owner_id, current.id);
      const activeJob = myEmergencies.find((r) => r.accepted_provider_id === current.id && ['aceito', 'a_caminho', 'no_local'].includes(r.status));
      const doneJobs = myEmergencies.filter((r) => r.accepted_provider_id === current.id && r.status === 'concluido');

      return `
        <div class="max-w-4xl mx-auto px-3 sm:px-4 pt-4 space-y-4">
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div class="text-[11px] font-bold uppercase text-emerald-700">Operação de Mecânico Móvel</div>
              <select data-change="select-mechanic" class="mt-1 touch-target px-3 py-1.5 rounded-xl border border-slate-300 text-sm font-bold bg-white">
                ${mechs.map((m) => `<option value="${U.escapeHtml(m.id)}" ${m.id === current.id ? 'selected' : ''}>${U.escapeHtml(m.name)} (${m.is_online ? 'Online' : 'Offline'})</option>`).join('')}
              </select>
              <div class="text-xs text-slate-500 mt-1">Heartbeat ativo (30s) • Último sinal: ${U.formatTimeSP(current.last_seen_at)}</div>
            </div>
            <button type="button" data-action="toggle-mech-online" data-id="${U.escapeHtml(current.id)}" class="touch-target px-4 py-2.5 rounded-xl font-bold text-sm shadow-sm ${
              current.is_online ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
            }">
              ${current.is_online ? '● ONLINE (Recebendo chamados)' : '○ OFFLINE (Ficar online)'}
            </button>
          </div>

          <!-- Ofertas pendentes de 60s -->
          ${offers.map((off) => {
            const req = IM.DB.state.emergency_requests.find((r) => r.id === off.request_id);
            if (!req) return '';
            const sec = Math.max(0, Math.ceil((new Date(off.expires_at).getTime() - Date.now()) / 1000));
            return `
              <div class="bg-amber-50 border-2 border-amber-400 rounded-2xl p-4 sm:p-5 shadow space-y-3">
                <div class="flex items-center justify-between">
                  <span class="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-xs font-black">NOVA OFERTA • RODADA ${off.round}</span>
                  <span class="text-lg font-black text-amber-800" data-countdown="${U.escapeHtml(req.id)}">${sec}s</span>
                </div>
                <div class="font-bold text-slate-900 text-base">${U.escapeHtml(req.description)}</div>
                <div class="text-xs text-slate-700">📍 ${U.escapeHtml(req.address_label)} • Distância: <strong>${U.formatKm(off.distance_m)}</strong> (~${off.eta_minutes} min)</div>
                <div class="text-sm font-bold text-emerald-800">Estimativa: ${U.formatBRL(req.estimated_price_cents)} • Teto garantido (+25%): ${U.formatBRL(req.price_cap_cents)}</div>
                <div class="grid grid-cols-2 gap-2.5 pt-1">
                  <button type="button" data-action="decline-offer" data-req="${U.escapeHtml(req.id)}" data-prov="${U.escapeHtml(current.id)}" class="touch-target px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-700 font-bold text-sm">Recusar</button>
                  <button type="button" data-action="accept-offer" data-req="${U.escapeHtml(req.id)}" data-prov="${U.escapeHtml(current.id)}" class="touch-target px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow">✓ Aceitar Agora</button>
                </div>
              </div>`;
          }).join('')}

          <!-- Atendimento ativo -->
          ${activeJob ? `
            <div class="bg-white border-2 border-blue-400 rounded-2xl p-5 shadow-sm space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-bold text-blue-900">Atendimento em Execução</span>
                ${U.statusBadge(activeJob.status)}
              </div>
              <div class="font-bold text-slate-900">${U.escapeHtml(activeJob.description)}</div>
              <div class="text-xs text-slate-600">📍 ${U.escapeHtml(activeJob.address_label)} • Teto máximo permitido: <strong>${U.formatBRL(activeJob.price_cap_cents)}</strong></div>
              <div class="flex flex-wrap gap-2 pt-2">
                ${activeJob.status === 'aceito' ? `<button type="button" data-action="emg-status" data-id="${U.escapeHtml(activeJob.id)}" data-to="a_caminho" class="touch-target px-4 py-2 rounded-xl bg-sky-600 text-white font-bold text-sm">🚗 Iniciar Deslocamento (A caminho)</button>` : ''}
                ${activeJob.status === 'a_caminho' ? `<button type="button" data-action="emg-status" data-id="${U.escapeHtml(activeJob.id)}" data-to="no_local" class="touch-target px-4 py-2 rounded-xl bg-purple-600 text-white font-bold text-sm">📍 Cheguei no Local</button>` : ''}
                ${activeJob.status === 'no_local' ? `
                  <form id="emg-finish-form" data-id="${U.escapeHtml(activeJob.id)}" class="w-full flex flex-col sm:flex-row gap-2">
                    <input name="final_price" value="${(activeJob.estimated_price_cents / 100).toFixed(2).replace('.', ',')}" required class="touch-target flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm" placeholder="Valor final (R$)" />
                    <button type="submit" class="touch-target px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-sm">✓ Concluir Atendimento</button>
                  </form>` : ''}
              </div>
            </div>` : (!offers.length ? '<div class="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">Aguardando ofertas de socorro na região. Abra um chamado na aba Motorista ou use o Modo Demo 50/50.</div>' : '')}

          ${doneJobs.length ? `
            <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
              <h3 class="font-bold text-sm text-slate-900">Concluídos (Conformidade LGPD)</h3>
              ${doneJobs.map((j) => `
                <div class="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs flex justify-between items-center gap-2">
                  <div>
                    <div class="font-bold text-slate-800">${U.escapeHtml(j.description)}</div>
                    <div class="text-emerald-700 font-medium">🔒 ${U.escapeHtml(j.address_label)}</div>
                  </div>
                  <strong>${U.formatBRL(j.final_price_cents)}</strong>
                </div>`).join('')}
            </div>` : ''}
        </div>`;
    },

    // =========================================================================
    // 5. MODO DEMO SPLIT-SCREEN (Desktop 50/50 | Mobile/Tablet Abas ao Vivo)
    // =========================================================================
    renderDemoSplit(ctx) {
      const pendingBks = IM.DB.state.bookings.filter((b) => b.status === 'pendente');
      const openEmg = IM.DB.state.emergency_requests.find((r) => ['ofertado', 'aceito', 'a_caminho', 'no_local'].includes(r.status));
      const providerAlerts = pendingBks.length + (openEmg ? 1 : 0);
      const vehicles = IM.API.listVehicles(ctx.customerId);
      const veh = vehicles[0];
      const topShops = IM.API.searchWorkshops({
        catalog_id: 'cat_1', lat: ctx.driverPos.lat, lng: ctx.driverPos.lng,
        vehicle_category: veh ? veh.category : 'hatch', radius_km: 15, sort_by: 'score'
      }).slice(0, 3);

      const leftPane = `
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div>
              <span class="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-black uppercase">Lado A • Motorista</span>
              <h3 class="font-bold text-slate-900 text-sm mt-1">Busca, Combo VRP & Socorro 60s</h3>
            </div>
            <button type="button" data-action="simulate-vrp-combo" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">⚡ Combo VRP</button>
          </div>

          <div class="space-y-2">
            <div class="text-xs font-bold text-slate-500">Top 3 — Revisão Básica (${veh ? U.escapeHtml(veh.model) : 'Hatch'})</div>
            ${topShops.map((r) => `
              <div class="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs">
                <div class="min-w-0">
                  <div class="font-bold text-slate-900 truncate">${U.escapeHtml(r.provider.name)}</div>
                  <div class="text-slate-500">${U.formatKm(r.distance_m)} • ★ ${r.provider.rating_avg.toFixed(1)} • Score ${r.score_100}</div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <strong class="text-sm text-slate-900">${U.formatBRL(r.price_cents)}</strong>
                  <button type="button" data-action="demo-quick-book" data-provider="${U.escapeHtml(r.provider.id)}" data-pkg="${U.escapeHtml(r.package.id)}" class="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white font-bold">Agendar</button>
                </div>
              </div>`).join('')}
          </div>

          <div class="pt-3 border-t border-slate-100 space-y-2">
            <div class="text-xs font-bold text-amber-700">Socorro Mecânico por Proximidade (Teto +25%)</div>
            ${openEmg ? `
              <div class="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs space-y-1.5">
                <div class="flex justify-between items-center">
                  <strong>${U.escapeHtml(openEmg.description)}</strong>
                  ${U.statusBadge(openEmg.status)}
                </div>
                <div>Estimativa: <strong>${U.formatBRL(openEmg.estimated_price_cents)}</strong> • Teto (+25%): <strong>${U.formatBRL(openEmg.price_cap_cents)}</strong> • Rodada ${openEmg.round} (${openEmg.radius_km} km)</div>
              </div>` : `
              <button type="button" data-action="demo-quick-sos" class="w-full touch-target px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs">
                🚨 Disparar Socorro de Demonstração (Av. Maracanã)
              </button>`}
          </div>
        </div>`;

      const rightPane = `
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div>
              <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">Lado B • Oficina & Mecânico</span>
              <h3 class="font-bold text-slate-900 text-sm mt-1">Sincronização em Tempo Real</h3>
            </div>
            <span class="text-xs font-bold text-emerald-700 flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-emerald-500 im-pulse"></span> Ao vivo</span>
          </div>

          <div class="space-y-2">
            <div class="text-xs font-bold text-slate-500">Reservas Recebidas (${IM.DB.state.bookings.length})</div>
            ${IM.DB.state.bookings.slice(-3).reverse().map((bk) => {
              const p = findProvider(bk.provider_id);
              return `
                <div class="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div class="font-bold text-slate-900">${U.escapeHtml(p ? p.name : 'Oficina')} • ${U.formatBRL(bk.price_cents)}</div>
                    <div class="text-slate-500">${U.formatDateTimeSP(bk.starts_at)} • ${U.statusBadge(bk.status)}</div>
                  </div>
                  ${bk.status === 'pendente' ? `<button type="button" data-action="bk-transition" data-id="${U.escapeHtml(bk.id)}" data-to="confirmado" class="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">✓ Confirmar</button>` : ''}
                </div>`;
            }).join('') || '<div class="text-xs text-slate-400 italic p-2">Clique em "Agendar" no Lado A para ver o pedido chegar instantaneamente aqui.</div>'}
          </div>

          <div class="pt-3 border-t border-slate-100 space-y-2">
            <div class="text-xs font-bold text-slate-500">Despacho de Socorro (Primeiro Aceite Vence)</div>
            ${openEmg ? (() => {
              const firstOff = IM.DB.state.dispatch_offers.find((o) => o.request_id === openEmg.id && o.response === 'enviada');
              const mech = firstOff ? findProvider(firstOff.provider_id) : (openEmg.accepted_provider_id ? findProvider(openEmg.accepted_provider_id) : null);
              if (openEmg.status === 'ofertado' && firstOff && mech) {
                return `
                  <div class="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs space-y-2">
                    <div class="font-bold text-indigo-900">Oferta recebida por ${U.escapeHtml(mech.name)} (${U.formatKm(firstOff.distance_m)})</div>
                    <button type="button" data-action="accept-offer" data-req="${U.escapeHtml(openEmg.id)}" data-prov="${U.escapeHtml(mech.id)}" class="w-full touch-target px-3 py-2 rounded-xl bg-emerald-600 text-white font-bold">
                      ✓ Aceitar Chamado (Atômico)
                    </button>
                  </div>`;
              }
              return `
                <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-2">
                  <div class="font-bold text-emerald-900">Aceito por ${U.escapeHtml(mech ? mech.name : 'Mecânico')} • ${U.statusBadge(openEmg.status)}</div>
                  <div class="flex flex-wrap gap-2">
                    ${openEmg.status === 'aceito' ? `<button type="button" data-action="emg-status" data-id="${U.escapeHtml(openEmg.id)}" data-to="a_caminho" class="px-3 py-1.5 rounded-lg bg-sky-600 text-white font-bold">A caminho</button>` : ''}
                    ${openEmg.status === 'a_caminho' ? `<button type="button" data-action="emg-status" data-id="${U.escapeHtml(openEmg.id)}" data-to="no_local" class="px-3 py-1.5 rounded-lg bg-purple-600 text-white font-bold">No local</button>` : ''}
                    ${openEmg.status === 'no_local' ? `<button type="button" data-action="demo-finish-sos" data-id="${U.escapeHtml(openEmg.id)}" class="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">Concluir (${U.formatBRL(openEmg.estimated_price_cents)})</button>` : ''}
                  </div>
                </div>`;
            })() : '<div class="text-xs text-slate-400 italic p-2">Dispare o socorro no Lado A para ver a oferta atômica de 60s aqui.</div>'}
          </div>
        </div>`;

      return `
        <div class="max-w-7xl mx-auto px-3 sm:px-4 pt-4 space-y-4">
          <div class="bg-slate-900 text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="text-xs font-bold text-amber-400 uppercase">Modo Demonstração ao Vivo (Banca 60s)</div>
              <div class="text-sm text-slate-200">Em desktop exibe 50%/50% lado a lado; em celular alterna com alertas em tempo real.</div>
            </div>
            <div class="flex gap-2">
              <button type="button" data-action="open-demo-guide" class="px-3 py-1.5 rounded-lg ${ctx.presenterOpen ? 'bg-emerald-400 text-slate-950' : 'bg-amber-500 text-slate-950'} text-xs font-bold">${ctx.presenterOpen ? '🎬 Display 60s Ativo' : '🎬 Modo Display 60s'}</button>
              <button type="button" data-action="reset-demo" class="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold">↻ Reset</button>
            </div>
          </div>

          <!-- Abas rápidas para telas < lg -->
          <div class="lg:hidden flex gap-1 bg-slate-200 p-1 rounded-xl">
            <button type="button" data-action="set-demo-mobile-tab" data-id="driver" class="touch-target flex-1 rounded-lg text-xs font-bold ${ctx.demoMobileTab === 'driver' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}">🚗 Motorista</button>
            <button type="button" data-action="set-demo-mobile-tab" data-id="provider" class="touch-target flex-1 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${ctx.demoMobileTab === 'provider' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}">
              <span>🏪 Oficina & Mecânico</span>
              ${providerAlerts > 0 ? `<span class="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black im-pulse">${providerAlerts}</span>` : ''}
            </button>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div class="${ctx.demoMobileTab === 'provider' ? 'hidden lg:block' : 'block'}">${leftPane}</div>
            <div class="${ctx.demoMobileTab === 'driver' ? 'hidden lg:block' : 'block'}">${rightPane}</div>
          </div>
        </div>`;
    },

    // =========================================================================
    // 6. PAINEL ADMIN (Métricas + CRUD Usuários & Prestadores)
    // =========================================================================
    renderAdmin(ctx) {
      const m = IM.API.getAdminMetrics('usr_admin_1');
      const providers = IM.DB.state.providers;
      const profiles = IM.DB.state.profiles;

      return `
        <div class="max-w-7xl mx-auto px-3 sm:px-4 pt-4 space-y-5">
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="bg-white rounded-2xl border border-slate-200 p-4"><div class="text-xs text-slate-500">Prestadores</div><div class="text-2xl font-black text-slate-900">${m.workshops_count} of. / ${m.mechanics_online} mec.</div></div>
            <div class="bg-white rounded-2xl border border-slate-200 p-4"><div class="text-xs text-slate-500">Reservas & Socorros</div><div class="text-2xl font-black text-blue-600">${m.bookings_count} / ${m.emergencies_count}</div></div>
            <div class="bg-white rounded-2xl border border-slate-200 p-4"><div class="text-xs text-slate-500">GMV Transacionado</div><div class="text-2xl font-black text-slate-900">${U.formatBRL(m.gmv_cents)}</div></div>
            <div class="bg-white rounded-2xl border border-slate-200 p-4"><div class="text-xs text-slate-500">Receita Plataforma (12%)</div><div class="text-2xl font-black text-emerald-600">${U.formatBRL(m.commission_cents)}</div></div>
          </div>

          <!-- Tabela Prestadores -->
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div class="flex items-center justify-between mb-3">
              <h2 class="font-bold text-base text-slate-900">Moderação & CRUD de Prestadores (${providers.length})</h2>
              <button type="button" data-action="set-workshop-tab" data-id="register" class="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold">+ Novo Prestador</button>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs min-w-[640px]">
                <thead class="bg-slate-50 text-slate-600 uppercase text-[10px]">
                  <tr><th class="p-2.5">Nome</th><th class="p-2.5">Tipo</th><th class="p-2.5">Nota</th><th class="p-2.5">Status</th><th class="p-2.5 text-right">Ações</th></tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${providers.map((p) => `
                    <tr>
                      <td class="p-2.5"><div class="font-bold text-slate-900">${U.escapeHtml(p.name)}</div><div class="text-slate-500">${U.escapeHtml(p.address)}</div></td>
                      <td class="p-2.5">${p.kind === 'oficina' ? 'Oficina' : 'Mecânico Móvel'}</td>
                      <td class="p-2.5 font-semibold">★ ${p.rating_avg.toFixed(1)} (${p.rating_count})</td>
                      <td class="p-2.5">
                        ${p.suspended ? '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">Suspenso</span>' : (p.verified ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">Verificado</span>' : '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold">Pendente</span>')}
                      </td>
                      <td class="p-2.5 text-right space-x-1 whitespace-nowrap">
                        <button type="button" data-action="admin-verify-prov" data-id="${U.escapeHtml(p.id)}" class="px-2 py-1 rounded bg-emerald-50 text-emerald-700 font-bold">${p.verified ? 'Desverificar' : 'Verificar'}</button>
                        <button type="button" data-action="admin-suspend-prov" data-id="${U.escapeHtml(p.id)}" class="px-2 py-1 rounded bg-amber-50 text-amber-800 font-bold">${p.suspended ? 'Reativar' : 'Suspender'}</button>
                        <button type="button" data-action="admin-del-prov" data-id="${U.escapeHtml(p.id)}" class="px-2 py-1 rounded bg-rose-50 text-rose-700 font-bold">Excluir</button>
                      </td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <!-- Tabela & CRUD Usuários -->
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <div class="flex items-center justify-between mb-3">
              <h2 class="font-bold text-base text-slate-900">CRUD de Usuários / Perfis (${profiles.length})</h2>
              <button type="button" data-action="open-user-modal" class="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold">+ Novo Usuário</button>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs min-w-[600px]">
                <thead class="bg-slate-50 text-slate-600 uppercase text-[10px]">
                  <tr><th class="p-2.5">Nome</th><th class="p-2.5">E-mail</th><th class="p-2.5">Perfil</th><th class="p-2.5">LGPD</th><th class="p-2.5 text-right">Ações</th></tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${profiles.map((u) => `
                    <tr>
                      <td class="p-2.5 font-bold text-slate-900">${U.escapeHtml(u.full_name)}</td>
                      <td class="p-2.5 text-slate-600">${U.escapeHtml(u.email)}</td>
                      <td class="p-2.5 uppercase font-bold text-[10px]">${U.escapeHtml(u.role)}</td>
                      <td class="p-2.5 text-emerald-700">${U.formatDateTimeSP(u.lgpd_consent_at)}</td>
                      <td class="p-2.5 text-right space-x-1 whitespace-nowrap">
                        <button type="button" data-action="open-user-modal" data-id="${U.escapeHtml(u.id)}" class="px-2 py-1 rounded bg-blue-50 text-blue-700 font-bold">Editar</button>
                        ${u.id !== 'usr_admin_1' && u.id !== 'usr_cliente_1' ? `<button type="button" data-action="admin-del-user" data-id="${U.escapeHtml(u.id)}" class="px-2 py-1 rounded bg-rose-50 text-rose-700 font-bold">Excluir</button>` : ''}
                      </td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>`;
    },

    // =========================================================================
    // 7. INFRA / BD, DIAGNÓSTICO DE AMBIENTE, SUPABASE & TESTES CT01–CT15
    // =========================================================================
    renderInfra(ctx) {
      const counts = IM.DB.getTableCounts();
      const inIframe = (function () { try { return global.self !== global.top; } catch (e) { return true; } })();
      const isSecure = global.isSecureContext || global.location.protocol === 'https:' || global.location.hostname === 'localhost';
      const hasGeo = 'geolocation' in navigator;
      const hasBC = typeof global.BroadcastChannel !== 'undefined';

      const diagPill = (ok, lbl) => `<span class="px-2.5 py-1 rounded-full text-xs font-bold ${ok ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${ok ? '✓' : '⚠'} ${lbl}</span>`;

      let supaCfg = { url: '', key: '' };
      try { const raw = global.localStorage.getItem(C.LS_SUPA_KEY); if (raw) supaCfg = JSON.parse(raw); } catch (e) {}

      const events = IM.DB.state.status_events.slice(-12).reverse();
      const passedCount = ctx.testResults.filter((r) => r.passed).length;

      return `
        <div class="max-w-7xl mx-auto px-3 sm:px-4 pt-4 space-y-5">
          <!-- Diagnóstico de Ambiente -->
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="font-bold text-base text-slate-900">Diagnóstico do Ambiente & Persistência</h2>
              <span class="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold">Schema v${C.SCHEMA_VERSION} • ${U.escapeHtml(IM.DB.engine)}</span>
            </div>
            <div class="flex flex-wrap gap-2">
              ${diagPill(isSecure, 'Contexto Seguro (HTTPS/Local)')}
              ${diagPill(!inIframe, inIframe ? 'Rodando em Iframe (Sandbox)' : 'Janela Direta (Sem Iframe)')}
              ${diagPill(IM.DB.engine === 'IndexedDB', 'Persistência: ' + IM.DB.engine)}
              ${diagPill(hasBC, 'BroadcastChannel (Sync Abas)')}
              ${diagPill(hasGeo, 'Geolocation API')}
              ${diagPill(IM.Map.isLeafletReady(), 'Leaflet Map Engine')}
            </div>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <!-- 12 Tabelas + Backup -->
            <div class="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
              <h3 class="font-bold text-sm text-slate-900">12 Tabelas Relacionais (Especificação Técnica)</h3>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                ${IM.TABLE_NAMES.map((t) => `
                  <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="text-[11px] font-mono text-slate-500 truncate">${t}</div>
                    <div class="text-lg font-black text-slate-900">${counts[t]}</div>
                  </div>`).join('')}
              </div>
              <div class="flex flex-wrap gap-2 pt-2">
                <button type="button" data-action="export-db-json" class="touch-target px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">⬇ Exportar Backup JSON</button>
                <label class="touch-target inline-flex items-center px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer hover:bg-slate-50">
                  ⬆ Importar JSON <input type="file" id="import-db-file" accept=".json" class="hidden" />
                </label>
                <button type="button" data-action="reset-demo" class="touch-target px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">↻ Reset Demo</button>
              </div>
            </div>

            <!-- Conector opcional Supabase -->
            <form id="supabase-form" class="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
              <h3 class="font-bold text-sm text-slate-900">Modo Offline (GitHub Pages) vs Supabase Cloud</h3>
              <p class="text-xs text-slate-500">Por padrão opera 100% client-side. Opcionalmente informe credenciais do seu projeto Supabase para testar conectividade REST.</p>
              <input name="url" value="${U.escapeHtml(supaCfg.url)}" placeholder="https://seu-projeto.supabase.co" class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono" />
              <input name="key" value="${U.escapeHtml(supaCfg.key)}" placeholder="NEXT_PUBLIC_SUPABASE_ANON_KEY" class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono" />
              <div class="flex gap-2">
                <button type="submit" class="touch-target px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">Salvar & Testar Ping</button>
              </div>
              ${ctx.supaPingMsg ? `<div class="text-xs font-semibold text-blue-700">${U.escapeHtml(ctx.supaPingMsg)}</div>` : ''}
            </form>
          </div>

          <!-- Suíte Automatizada CT01–CT15 -->
          <div class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="font-bold text-base text-slate-900">Suíte de Validação Automatizada (CT01–CT15)</h2>
                <p class="text-xs text-slate-500">Executa em clone isolado em memória (não altera os dados da demo): concorrência, máquinas de estado, teto +25%, RLS, VRP/rollback e fallback offline.</p>
              </div>
              <button type="button" data-action="run-tests" class="touch-target px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm">
                ▶ Executar Testes (CT01–CT15)
              </button>
            </div>
            ${ctx.testResults.length ? `
              <div class="text-xs font-bold ${passedCount === ctx.testResults.length ? 'text-emerald-700' : 'text-rose-700'}">
                Resultado: ${passedCount}/${ctx.testResults.length} testes aprovados.
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                ${ctx.testResults.map((r) => `
                  <div class="p-3 rounded-xl border text-xs ${r.passed ? 'bg-emerald-50/70 border-emerald-200' : 'bg-rose-50 border-rose-200'}">
                    <div class="flex items-center justify-between gap-2">
                      <strong class="${r.passed ? 'text-emerald-900' : 'text-rose-900'}">${r.passed ? '✓' : '✕'} ${U.escapeHtml(r.id)} — ${U.escapeHtml(r.title)}</strong>
                      <span class="text-[10px] text-slate-500 shrink-0">${r.ms} ms</span>
                    </div>
                    <div class="mt-1 text-slate-700">${U.escapeHtml(r.detail)}</div>
                  </div>`).join('')}
              </div>` : ''}
          </div>

          <!-- Auditoria status_events -->
          <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
            <h3 class="font-bold text-sm text-slate-900 mb-2">Log de Auditoria (status_events — últimos 12)</h3>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs min-w-[520px]">
                <thead class="bg-slate-50 text-slate-500 uppercase text-[10px]">
                  <tr><th class="p-2">#</th><th class="p-2">Entidade</th><th class="p-2">Transição</th><th class="p-2">Ator</th><th class="p-2">Hora</th></tr>
                </thead>
                <tbody class="divide-y divide-slate-100 font-mono text-[11px]">
                  ${events.length ? events.map((ev) => `
                    <tr>
                      <td class="p-2">${ev.id}</td>
                      <td class="p-2">${U.escapeHtml(ev.entity)} (${U.escapeHtml(ev.entity_id.slice(0, 8))})</td>
                      <td class="p-2">${U.escapeHtml(ev.from_status || 'novo')} → <strong>${U.escapeHtml(ev.to_status)}</strong></td>
                      <td class="p-2">${U.escapeHtml(ev.actor_id || 'sistema')}</td>
                      <td class="p-2">${U.formatDateTimeSP(ev.at)}</td>
                    </tr>`).join('') : '<tr><td colspan="5" class="p-3 text-slate-400 text-center">Nenhum evento registrado ainda.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>`;
    },

    // =========================================================================
    // 8. GAVETA DO CARRINHO MULTI-SERVIÇOS + ROTEIRIZADOR VRP/VRPTW
    // =========================================================================
    renderCartDrawer(ctx) {
      if (!ctx.cartOpen) return '';
      const vehicles = IM.API.listVehicles(ctx.customerId);
      const veh = vehicles.find((v) => v.id === ctx.selectedVehicleId) || vehicles[0];

      // Agrupar itens por oficina
      const groupsMap = {};
      ctx.cart.forEach((it) => {
        if (!groupsMap[it.provider_id]) {
          const prov = findProvider(it.provider_id);
          if (!prov) return;
          groupsMap[it.provider_id] = { provider: prov, items: [], total_price_cents: 0, total_duration_minutes: 0 };
        }
        groupsMap[it.provider_id].items.push(it);
        groupsMap[it.provider_id].total_price_cents += it.price_cents;
        groupsMap[it.provider_id].total_duration_minutes += it.duration_minutes;
      });
      const groups = Object.values(groupsMap);
      const grandTotal = groups.reduce((s, g) => s + g.total_price_cents, 0);

      // Calcular plano VRP automaticamente se >= 2 oficinas
      let vrpBlock = '';
      if (groups.length >= 2) {
        const plan = IM.VRP.optimizeRoute(ctx.driverPos, groups, ctx.cartDate, ctx.cartStartTime, IM.DB);
        vrpBlock = `
          <div class="rounded-2xl bg-purple-50 border border-purple-200 p-3.5 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-black text-purple-900 uppercase">🧭 Roteirizador VRP/VRPTW</span>
              <span class="px-2 py-0.5 rounded-full bg-purple-200 text-purple-900 text-[10px] font-bold">${U.escapeHtml(plan.algorithm)}</span>
            </div>
            <div class="grid grid-cols-3 gap-2 text-center bg-white rounded-xl p-2 border border-purple-100 text-xs">
              <div><div class="text-[10px] text-slate-500">Ingênua</div><div class="font-bold text-slate-600 line-through">${U.formatKm(plan.naive_distance_m)}</div></div>
              <div><div class="text-[10px] text-purple-600">Otimizada</div><div class="font-extrabold text-purple-900">${U.formatKm(plan.optimized_distance_m)}</div></div>
              <div><div class="text-[10px] text-emerald-600">Economia</div><div class="font-extrabold text-emerald-700">${plan.saved_pct}% (${U.formatKm(plan.saved_m)})</div></div>
            </div>
            <div class="space-y-1.5">
              ${plan.stops.map((st) => `
                <div class="p-2 rounded-xl bg-white border ${st.window_ok ? 'border-purple-100' : 'border-rose-300 bg-rose-50'} text-xs flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-purple-600 text-white text-[10px] font-bold mr-1">${st.order}</span>
                    <strong class="text-slate-900">${U.escapeHtml(st.provider.name)}</strong>
                    <div class="text-[11px] text-slate-500">${st.start_label} – ${st.end_label} • ${U.formatKm(st.leg_distance_m)} (~${st.travel_minutes} min)</div>
                    ${!st.window_ok ? `<div class="text-[11px] font-bold text-rose-700">⚠ ${U.escapeHtml(st.window_reason)}</div>` : ''}
                  </div>
                  <strong class="shrink-0">${U.formatBRL(st.total_price_cents)}</strong>
                </div>`).join('')}
            </div>
            <div class="grid grid-cols-2 gap-2 pt-1">
              <button type="button" data-action="show-vrp-map" class="touch-target px-3 py-2 rounded-xl bg-white border border-purple-300 text-purple-800 text-xs font-bold">🗺️ Ver Rota no Mapa</button>
              <button type="button" data-action="book-vrp-route" class="touch-target px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm">✓ Agendar Toda a Rota</button>
            </div>
          </div>`;
      }

      return `
        <div class="im-drawer-backdrop" data-action="close-cart"></div>
        <aside class="im-drawer-panel" role="dialog" aria-label="Carrinho de Serviços">
          <div class="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
            <div>
              <div class="font-bold text-base">🛒 Carrinho & Agendamento</div>
              <div class="text-xs text-slate-400">Veículo: ${veh ? U.escapeHtml(veh.model + ' (' + U.categoryLabel(veh.category) + ')') : '—'}</div>
            </div>
            <button type="button" data-action="close-cart" class="touch-target px-2 text-slate-300 hover:text-white text-lg">✕</button>
          </div>

          <div class="flex-1 overflow-y-auto p-4 space-y-4">
            ${!groups.length ? `
              <div class="py-12 text-center text-slate-500 text-sm">
                <div class="text-3xl mb-2">🛒</div>
                Seu carrinho está vazio.<br>Adicione serviços da mesma oficina ou de oficinas diferentes para planejar sua rota VRP.
              </div>` : `
              <div class="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                <label class="font-semibold text-slate-700">Data desejada
                  <input type="date" id="cart-date-input" value="${U.escapeHtml(ctx.cartDate)}" class="mt-1 w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white" />
                </label>
                <label class="font-semibold text-slate-700">Início da rota (VRP)
                  <input type="time" id="cart-time-input" value="${U.escapeHtml(ctx.cartStartTime)}" class="mt-1 w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white" />
                </label>
              </div>

              ${vrpBlock}

              <div class="space-y-3">
                ${groups.map((g) => {
                  let slots = [];
                  try { slots = IM.API.getProviderSlots(g.provider.id, ctx.cartDate, g.total_duration_minutes); } catch (e) {}
                  const selectedSlot = ctx.cartSelectedSlots[g.provider.id] || (slots.find((s) => s.livre) || {}).starts_at || '';

                  return `
                    <div class="rounded-2xl border border-slate-200 p-3.5 space-y-2.5 bg-white">
                      <div class="flex items-start justify-between gap-2">
                        <div>
                          <div class="font-bold text-sm text-slate-900">${U.escapeHtml(g.provider.name)}</div>
                          <div class="text-[11px] text-slate-500">${g.items.length} serviço(s) • Duração combinada: ${U.formatDuration(g.total_duration_minutes)}</div>
                        </div>
                        <strong class="text-sm text-blue-700">${U.formatBRL(g.total_price_cents)}</strong>
                      </div>
                      <div class="divide-y divide-slate-100">
                        ${g.items.map((it) => `
                          <div class="py-1.5 flex items-center justify-between gap-2 text-xs">
                            <span>${U.escapeHtml(it.title)} (${U.formatDuration(it.duration_minutes)})</span>
                            <div class="flex items-center gap-2">
                              <strong>${U.formatBRL(it.price_cents)}</strong>
                              <button type="button" data-action="remove-cart-item" data-pkg="${U.escapeHtml(it.package_id)}" class="text-rose-600 font-bold px-1">✕</button>
                            </div>
                          </div>`).join('')}
                      </div>
                      <div>
                        <label class="block text-[11px] font-semibold text-slate-600 mb-1">Horário livre para agendamento individual:</label>
                        ${slots.length ? `
                          <div class="flex flex-wrap gap-1.5">
                            ${slots.map((s) => `
                              <button type="button" data-action="pick-cart-slot" data-provider="${U.escapeHtml(g.provider.id)}" data-slot="${U.escapeHtml(s.starts_at)}" ${!s.livre ? 'disabled' : ''} class="px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                                !s.livre ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed' : (selectedSlot === s.starts_at ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-300 hover:border-blue-400')
                              }">${s.label}</button>`).join('')}
                          </div>` : '<div class="text-xs text-rose-600 font-medium">Sem horários disponíveis nesta data (ex.: domingo ou duração excede expediente).</div>'}
                      </div>
                      <button type="button" data-action="book-cart-group" data-provider="${U.escapeHtml(g.provider.id)}" class="w-full touch-target px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">
                        Confirmar Agendamento nesta Oficina
                      </button>
                    </div>`;
                }).join('')}
              </div>`}
          </div>

          ${groups.length ? `
            <div class="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <div>
                <div class="text-xs text-slate-500">Total fechado</div>
                <div class="text-lg font-black text-slate-900">${U.formatBRL(grandTotal)}</div>
              </div>
              <button type="button" data-action="clear-cart" class="touch-target px-3 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold">Limpar</button>
            </div>` : ''}
        </aside>`;
    },

    // =========================================================================
    // 9. MODAIS (Catálogo da Oficina | Auth & LGPD | Avaliação | User CRUD | Guia 60s)
    // =========================================================================
    renderModal(ctx) {
      if (!ctx.modal) return '';

      if (ctx.modal.type === 'catalog') {
        const prov = findProvider(ctx.modal.providerId);
        if (!prov) return '';
        const vehicles = IM.API.listVehicles(ctx.customerId);
        const veh = vehicles.find((v) => v.id === ctx.selectedVehicleId) || vehicles[0];
        const cat = veh ? veh.category : 'hatch';
        const pkgs = IM.API.getProviderCatalogForCategory(prov.id, cat);
        const inCartIds = new Set(ctx.cart.map((c) => c.package_id));

        return `
          <div class="im-modal-backdrop" data-action="close-modal-backdrop">
            <div class="im-modal-panel max-w-lg">
              <div class="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
                <div>
                  <div class="font-bold text-base">${U.escapeHtml(prov.name)}</div>
                  <div class="text-xs text-slate-400">Catálogo completo para ${U.categoryLabel(cat)} • Monte seu combo</div>
                </div>
                <button type="button" data-action="close-modal" class="touch-target px-2 text-slate-300 hover:text-white">✕</button>
              </div>
              <div class="im-modal-body p-4 space-y-2.5">
                ${pkgs.map((k) => {
                  const added = inCartIds.has(k.id);
                  return `
                    <div class="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                      <div class="min-w-0">
                        <div class="font-bold text-sm text-slate-900">${U.escapeHtml(k.title)}</div>
                        <div class="text-xs text-slate-500">${U.formatDuration(k.duration_minutes)} • ${U.escapeHtml(k.included_items.join(', '))}</div>
                        <div class="font-extrabold text-blue-700 text-sm mt-1">${U.formatBRL(k.price_cents)}</div>
                      </div>
                      <button type="button" data-action="toggle-cart-pkg" data-provider="${U.escapeHtml(prov.id)}" data-pkg="${U.escapeHtml(k.id)}" class="touch-target px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 ${
                        added ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'
                      }">${added ? '✓ Adicionado' : '+ Adicionar'}</button>
                    </div>`;
                }).join('')}
              </div>
              <div class="p-3.5 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
                <button type="button" data-action="close-modal" class="touch-target px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold">Continuar buscando</button>
                <button type="button" data-action="close-modal-open-cart" class="touch-target px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Ir para o Carrinho →</button>
              </div>
            </div>
          </div>`;
      }

      if (ctx.modal.type === 'auth') {
        const customers = IM.DB.state.profiles.filter((p) => p.role === 'cliente');
        return `
          <div class="im-modal-backdrop" data-action="close-modal-backdrop">
            <div class="im-modal-panel max-w-md">
              <div class="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
                <div class="font-bold text-base">👤 Conta, Login & Cadastro (T01/T02)</div>
                <button type="button" data-action="close-modal" class="touch-target px-2 text-slate-300 hover:text-white">✕</button>
              </div>
              <div class="im-modal-body p-4 space-y-4">
                <div>
                  <div class="text-xs font-bold uppercase text-slate-500 mb-2">Troca rápida de conta cliente (Demo)</div>
                  <div class="space-y-1.5">
                    ${customers.map((c) => `
                      <button type="button" data-action="switch-customer" data-id="${U.escapeHtml(c.id)}" class="w-full text-left px-3 py-2 rounded-xl border text-xs flex justify-between items-center ${
                        c.id === ctx.customerId ? 'bg-blue-50 border-blue-300 font-bold text-blue-900' : 'border-slate-200 hover:bg-slate-50'
                      }"><span>${U.escapeHtml(c.full_name)} (${U.escapeHtml(c.email)})</span><span>${c.id === ctx.customerId ? 'Ativo' : 'Entrar'}</span></button>`).join('')}
                  </div>
                </div>
                <form id="register-account-form" class="pt-3 border-t border-slate-200 space-y-2.5">
                  <div class="text-xs font-bold uppercase text-blue-700">Criar Nova Conta com Consentimento LGPD</div>
                  <input name="full_name" placeholder="Nome completo" required class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                  <input name="email" type="email" placeholder="E-mail" required class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                  <input name="phone" placeholder="Telefone (21) 9..." class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                  <select name="role" class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                    <option value="cliente">Sou Motorista (Cliente)</option>
                    <option value="prestador">Sou Oficina / Mecânico</option>
                  </select>
                  <label class="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                    <input type="checkbox" name="lgpd_accepted" required class="mt-0.5 rounded text-blue-600" />
                    <span>Aceito os Termos de Uso e a Política de Privacidade (LGPD — grava <code class="text-[10px]">lgpd_consent_at</code>).</span>
                  </label>
                  <button type="submit" class="w-full touch-target px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm">Criar Conta</button>
                </form>
              </div>
            </div>
          </div>`;
      }

      if (ctx.modal.type === 'review') {
        return `
          <div class="im-modal-backdrop" data-action="close-modal-backdrop">
            <div class="im-modal-panel max-w-md">
              <div class="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
                <div class="font-bold text-base">★ Avaliar Serviço Concluído</div>
                <button type="button" data-action="close-modal" class="touch-target px-2 text-slate-300 hover:text-white">✕</button>
              </div>
              <form id="review-form" class="im-modal-body p-4 space-y-3">
                <input type="hidden" name="ref_type" value="${U.escapeHtml(ctx.modal.refType)}" />
                <input type="hidden" name="ref_id" value="${U.escapeHtml(ctx.modal.refId)}" />
                <label class="block text-xs font-bold text-slate-700">Nota (1 a 5 estrelas)
                  <select name="rating" class="mt-1 w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                    <option value="5">★★★★★ (5 — Excelente)</option>
                    <option value="4">★★★★☆ (4 — Muito bom)</option>
                    <option value="3">★★★☆☆ (3 — Regular)</option>
                    <option value="2">★★☆☆☆ (2 — Ruim)</option>
                    <option value="1">★☆☆☆☆ (1 — Péssimo)</option>
                  </select>
                </label>
                <textarea name="comment" rows="3" placeholder="Comentário opcional sobre o atendimento..." class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"></textarea>
                <button type="submit" class="w-full touch-target px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm">Enviar Avaliação</button>
              </form>
            </div>
          </div>`;
      }

      if (ctx.modal.type === 'user') {
        const u = ctx.modal.userId ? findProfile(ctx.modal.userId) : null;
        return `
          <div class="im-modal-backdrop" data-action="close-modal-backdrop">
            <div class="im-modal-panel max-w-md">
              <div class="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
                <div class="font-bold text-base">${u ? 'Editar Usuário' : 'Novo Usuário'}</div>
                <button type="button" data-action="close-modal" class="touch-target px-2 text-slate-300 hover:text-white">✕</button>
              </div>
              <form id="admin-user-form" class="im-modal-body p-4 space-y-3">
                <input type="hidden" name="id" value="${U.escapeHtml(u ? u.id : '')}" />
                <input name="full_name" value="${U.escapeHtml(u ? u.full_name : '')}" placeholder="Nome completo" required class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input name="email" type="email" value="${U.escapeHtml(u ? u.email : '')}" placeholder="E-mail" required class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <input name="phone" value="${U.escapeHtml(u ? u.phone : '')}" placeholder="Telefone" class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                <select name="role" class="w-full touch-target px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                  <option value="cliente" ${!u || u.role === 'cliente' ? 'selected' : ''}>Cliente</option>
                  <option value="prestador" ${u && u.role === 'prestador' ? 'selected' : ''}>Prestador</option>
                  <option value="admin" ${u && u.role === 'admin' ? 'selected' : ''}>Admin</option>
                </select>
                <button type="submit" class="w-full touch-target px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm">Salvar Usuário</button>
              </form>
            </div>
          </div>`;
      }

      return '';
    },

    // =========================================================================
    // 10. MODO DISPLAY — ROTEIRO 60s (PRESENTER HUD / TELEPROMPTER NÃO-BLOQUEANTE)
    // =========================================================================
    renderPresenterHud(ctx) {
      if (!ctx.presenterOpen) return '';
      const steps = C.DEMO_STEPS || [];
      const curIdx = Math.max(0, Math.min(steps.length - 1, ctx.presenterStep || 0));
      const cur = steps[curIdx];
      if (!cur) return '';

      const sec = Math.max(0, Number(ctx.presenterTimerSec) || 0);
      const mm = String(Math.floor(sec / 60)).padStart(2, '0');
      const ss = String(sec % 60).padStart(2, '0');
      const pct = Math.min(100, Math.round((sec / 60) * 100));
      const barColor = sec >= 55 ? 'bg-rose-500' : (sec >= 40 ? 'bg-amber-400' : 'bg-emerald-400');
      const clockColor = sec >= 55 ? 'text-rose-400' : (sec >= 40 ? 'text-amber-300' : 'text-emerald-300');
      const visited = new Set(ctx.presenterVisited || []);

      // Em desktop (>= lg), se o carrinho lateral estiver aberto à direita, desloca o HUD para a esquerda
      const rightOffsetCls = ctx.cartOpen ? 'right-2 sm:right-4 lg:right-[472px]' : 'right-2 sm:right-4';
      const bottomPosCls = (ctx.view === 'driver' || ctx.view === 'workshop' || ctx.view === 'mechanic')
        ? 'bottom-[64px] md:bottom-3'
        : 'bottom-3';

      if (ctx.presenterMinimized) {
        return `
          <div class="im-presenter-hud fixed left-2 sm:left-4 ${rightOffsetCls} ${bottomPosCls} max-w-4xl mx-auto">
            <div class="bg-slate-900/95 backdrop-blur-md text-white rounded-2xl border border-slate-700 shadow-2xl px-3.5 py-2 flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span class="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black shrink-0">${U.escapeHtml(cur.timeRange)}</span>
                <span class="font-bold text-xs truncate">${curIdx + 1}/4 • ${U.escapeHtml(cur.shortTitle)}</span>
                <span class="font-mono text-xs font-extrabold ${clockColor} shrink-0" data-presenter-clock>${mm}:${ss}/01:00</span>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" data-action="presenter-timer-toggle" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold" title="Iniciar/Pausar">${ctx.presenterRunning ? '⏸' : '▶'}</button>
                <button type="button" data-action="presenter-prev" ${curIdx === 0 ? 'disabled' : ''} class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-bold">◀</button>
                <button type="button" data-action="presenter-next" ${curIdx === steps.length - 1 ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-xs font-bold">▶</button>
                <button type="button" data-action="toggle-presenter-min" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold" title="Expandir">▴</button>
                <button type="button" data-action="close-presenter" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-600 text-xs font-bold" title="Fechar">✕</button>
              </div>
            </div>
          </div>`;
      }

      return `
        <section class="im-presenter-hud fixed left-2 sm:left-4 ${rightOffsetCls} ${bottomPosCls} max-w-5xl mx-auto" aria-label="Modo Display Roteiro 60 segundos">
          <div class="bg-slate-900/95 backdrop-blur-md text-white rounded-2xl border border-slate-700/90 shadow-2xl overflow-hidden">
            <!-- Barra de progresso de 60s -->
            <div class="h-1.5 bg-slate-800 w-full overflow-hidden">
              <div class="${barColor} h-full transition-all duration-300" data-presenter-bar style="width:${pct}%"></div>
            </div>

            <div class="p-3 sm:p-3.5 space-y-2.5">
              <!-- Linha 1: Título Display + Pills dos 4 Passos + Cronômetro -->
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <span class="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black uppercase shrink-0">🎬 Display 60s</span>
                  ${steps.map((st, i) => {
                    const isCur = i === curIdx;
                    const isDone = visited.has(i) && !isCur;
                    return `
                      <button type="button" data-action="presenter-goto" data-idx="${i}" class="px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap border transition ${
                        isCur
                          ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm'
                          : (isDone ? 'bg-emerald-950/70 text-emerald-300 border-emerald-700/60 hover:bg-emerald-900/70' : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700')
                      }">
                        ${isDone ? '✓ ' : ''}${i + 1}. ${U.escapeHtml(st.shortTitle)} <span class="hidden md:inline opacity-75">(${U.escapeHtml(st.timeRange)})</span>
                      </button>`;
                  }).join('')}
                </div>

                <!-- Controles Cronômetro & Janela -->
                <div class="flex items-center gap-1.5 shrink-0 ml-auto">
                  <span class="font-mono text-xs sm:text-sm font-black px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 ${clockColor}" data-presenter-clock>${mm}:${ss} / 01:00</span>
                  <button type="button" data-action="presenter-timer-toggle" class="px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                    ctx.presenterRunning ? 'bg-amber-500 text-slate-950' : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }">${ctx.presenterRunning ? '⏸ Pausar' : '▶ Iniciar'}</button>
                  <button type="button" data-action="presenter-timer-reset" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold" title="Zerar cronômetro">↻</button>
                  <button type="button" data-action="toggle-presenter-min" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold" title="Minimizar barra">▾</button>
                  <button type="button" data-action="close-presenter" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-200 text-xs font-bold" title="Fechar Modo Display">✕</button>
                </div>
              </div>

              <!-- Linha 2: Teleprompter (Fala + Navegação Anterior/Próximo) -->
              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-800">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <span class="px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 text-[10px] font-bold">${U.escapeHtml(cur.timeRange)}</span>
                    <strong class="text-xs sm:text-sm text-white truncate">${U.escapeHtml(cur.title)}</strong>
                  </div>
                  <p class="text-[11px] sm:text-xs text-slate-300 mt-1 leading-relaxed">${U.escapeHtml(cur.cue)}</p>
                </div>

                <div class="flex items-center gap-2 shrink-0">
                  <button type="button" data-action="presenter-prev" ${curIdx === 0 ? 'disabled' : ''} class="touch-target px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 text-xs font-bold">
                    ◀ Anterior
                  </button>
                  <button type="button" data-action="presenter-goto" data-idx="${curIdx}" class="touch-target px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-300 text-xs font-bold" title="Reaplicar tela deste passo">
                    ⚡ Abrir Tela
                  </button>
                  ${curIdx < steps.length - 1 ? `
                    <button type="button" data-action="presenter-next" class="touch-target px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold shadow-sm">
                      Próximo (${curIdx + 2}/4) ▶
                    </button>` : `
                    <button type="button" data-action="reset-demo" class="touch-target px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-sm">
                      ↻ Resetar p/ Banca
                    </button>`}
                </div>
              </div>
            </div>
          </div>
        </section>`;
    }
  };

  IM.Views = Views;
})(window);

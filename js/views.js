/* IMecanic v7.2 — Consumer-Grade UI/UX (B2C + Partner SaaS + Modo Display 60s) */
(function (global) {
  'use strict';
  const IM = (global.IM = global.IM || {});
  const C = IM.Config;
  const U = IM.Utils;
  const I = IM.Icons;

  function findProfile(id) { return IM.DB.state.profiles.find((p) => p.id === id); }
  function findProvider(id) { return IM.DB.state.providers.find((p) => p.id === id); }
  function findVehicle(id) { return IM.DB.state.vehicles.find((v) => v.id === id); }

  function initials(name) {
    const parts = String(name || 'IM').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return String(name || 'IM').slice(0, 2).toUpperCase();
  }

  function minPriceForCatalog(catalogId, vehCategory) {
    const pkgs = IM.DB.state.packages.filter((k) => k.catalog_id === catalogId && k.active);
    let min = Infinity;
    pkgs.forEach((k) => {
      const pp = IM.DB.state.package_prices.find((p) => p.package_id === k.id && p.category === vehCategory);
      if (pp && pp.price_cents > 0 && pp.price_cents < min) min = pp.price_cents;
    });
    return min === Infinity ? null : min;
  }

  const Views = {
    renderAddressSuggestions(ctx) {
      if (!ctx.addressSuggestions || !ctx.addressSuggestions.length) return '';
      return `
        <div class="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl divide-y divide-slate-100 overflow-hidden z-30" role="listbox" aria-label="Sugestões de endereço">
          ${ctx.addressSuggestions.map((s, idx) => `
            <button type="button" role="option" data-action="pick-address" data-idx="${idx}" class="w-full text-left px-4 py-3 hover:bg-blue-50/70 text-xs sm:text-sm flex items-center justify-between gap-2 transition">
              <span class="truncate font-medium text-slate-800 flex items-center gap-2">${I.svg('mapPin', 'w-4 h-4 text-blue-600')} ${U.escapeHtml(s.name)}</span>
              <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 shrink-0">${U.escapeHtml(s.source)}</span>
            </button>`).join('')}
        </div>`;
    },

    renderGooglePlaceSuggestions(ctx) {
      const q = U.normalizeText(ctx.googleSearchQuery);
      const suggestions = q
        ? C.GOOGLE_PLACES_MOCK.filter((g) => U.normalizeText(g.name + ' ' + g.address).includes(q))
        : C.GOOGLE_PLACES_MOCK;
      if (!suggestions.length) {
        return '<div class="p-4 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 text-center">Nenhum estabelecimento encontrado. Você pode preencher manualmente ao lado.</div>';
      }
      return suggestions.map((g) => `
        <button type="button" data-action="pick-google-place" data-id="${U.escapeHtml(g.place_id)}" class="w-full text-left p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition">
          <div class="font-bold text-sm text-slate-900">${U.escapeHtml(g.name)}</div>
          <div class="text-xs text-slate-500 mt-0.5">${U.escapeHtml(g.address)}</div>
          <div class="text-[11px] text-blue-700 font-semibold mt-1">Google ★ ${g.rating} • ${U.escapeHtml(g.phone)}</div>
        </button>`).join('');
    },

    // =========================================================================
    // 1. CONSUMER HEADER + BOTTOM NAV + QUICK CART BAR
    // =========================================================================
    renderChrome(ctx) {
      const pendingBookings = IM.DB.state.bookings.filter((b) => b.status === 'pendente').length;
      const activeEmg = IM.DB.state.emergency_requests.filter((r) => ['ofertado', 'aceito', 'a_caminho', 'no_local'].includes(r.status)).length;
      const cartCount = ctx.cart.length;
      const activeCustomer = findProfile(ctx.customerId);

      // Navegação central limpa adaptada ao contexto (Consumer vs Partner/Banca)
      let centerNav = '';
      if (ctx.view === 'driver') {
        const dTab = (tab, icon, label, isSos) => {
          const on = ctx.driverTab === tab;
          return `
            <button type="button" data-action="set-driver-tab" data-id="${tab}" class="px-3.5 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-1.5 ${
              on
                ? (isSos ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200' : 'bg-blue-50 text-blue-700 ring-1 ring-blue-100')
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
            }">
              ${I.svg(icon, 'w-4 h-4')}<span>${label}</span>
            </button>`;
        };
        centerNav = `
          <nav class="hidden md:flex items-center gap-1" aria-label="Navegação do Motorista">
            ${dTab('search', 'search', 'Oficinas', false)}
            ${dTab('emergency', 'zap', 'Socorro 24h', true)}
            ${dTab('bookings', 'calendar', 'Reservas', false)}
            ${dTab('garage', 'car', 'Garagem', false)}
          </nav>`;
      } else {
        const modeMeta = {
          workshop: { label: 'Portal da Oficina', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: 'store' },
          mechanic: { label: 'App do Mecânico Móvel', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: 'wrench' },
          demo: { label: 'Estúdio Demo 50/50', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: 'columns' },
          admin: { label: 'Painel Administrativo', cls: 'bg-slate-100 text-slate-800 border-slate-200', icon: 'shield' },
          infra: { label: 'Engenharia, BD & Testes', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: 'database' }
        }[ctx.view] || { label: 'IMecanic', cls: 'bg-slate-100 text-slate-800 border-slate-200', icon: 'brand' };

        centerNav = `
          <div class="hidden md:flex items-center gap-2">
            <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border ${modeMeta.cls}">
              ${I.svg(modeMeta.icon, 'w-3.5 h-3.5')} ${modeMeta.label}
            </span>
            <button type="button" data-action="set-view" data-id="driver" class="px-3 py-1.5 rounded-full text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition">
              ← Voltar ao App do Motorista
            </button>
          </div>`;
      }

      const headerHtml = `
        <div class="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-3">
          <!-- Brand Mark -->
          <button type="button" data-action="set-view" data-id="driver" class="flex items-center gap-2.5 text-left group shrink-0">
            <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-blue-700 flex items-center justify-center text-white shadow-sm shadow-blue-600/20 group-hover:scale-105 transition">
              ${I.svg('brand', 'w-5 h-5')}
            </div>
            <div class="leading-tight">
              <div class="font-display font-extrabold text-slate-900 text-base sm:text-lg tracking-tight">IMecanic</div>
              <div class="hidden sm:block text-[11px] font-medium text-slate-500">Cuidado automotivo</div>
            </div>
          </button>

          ${centerNav}

          <!-- Ações direitas limpas (Consumer-First) -->
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" data-action="open-cart" class="touch-target relative px-3 py-2 rounded-xl border transition flex items-center gap-2 text-xs sm:text-sm font-semibold ${
              cartCount > 0
                ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600 shadow-sm shadow-blue-600/20'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
            }" aria-label="Abrir carrinho">
              ${I.svg('cart', 'w-4 h-4')}
              <span class="hidden sm:inline">Carrinho</span>
              ${cartCount > 0 ? `<span class="px-1.5 py-0.5 rounded-full text-[11px] font-bold bg-white text-blue-700">${cartCount}</span>` : ''}
            </button>

            <button type="button" data-action="open-auth" class="hidden sm:inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold transition" title="Minha conta e privacidade">
              <span class="w-7 h-7 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center">${U.escapeHtml(initials(activeCustomer ? activeCustomer.full_name : 'U'))}</span>
              <span class="max-w-[85px] truncate">${U.escapeHtml(activeCustomer ? activeCustomer.full_name.split(' ')[0] : 'Entrar')}</span>
            </button>

            <button type="button" data-action="toggle-menu" class="touch-target px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition relative" aria-label="Menu de Perfis e Apresentação">
              ${I.svg('menu', 'w-4 h-4')}
              <span class="hidden sm:inline">Menu</span>
              ${(pendingBookings + activeEmg > 0) ? `<span class="w-2 h-2 rounded-full bg-amber-500 im-pulse"></span>` : ''}
            </button>
          </div>
        </div>`;

      // Bottom Nav (Mobile < md) com SVGs limpos
      let bottomNavHtml = '';
      if (ctx.view === 'driver') {
        const item = (tab, icon, label, isSos) => {
          const on = ctx.driverTab === tab;
          return `
            <button type="button" data-action="set-driver-tab" data-id="${tab}" class="touch-target flex-1 flex flex-col items-center justify-center py-2 text-[11px] font-semibold transition ${
              on ? (isSos ? 'text-amber-600' : 'text-blue-600') : 'text-slate-500'
            }">
              <span class="mb-0.5">${I.svg(icon, 'w-5 h-5')}</span>
              <span>${label}</span>
            </button>`;
        };
        bottomNavHtml = `
          <div class="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 bottom-nav-safe shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
            <div class="flex items-stretch justify-around px-1">
              ${item('search', 'search', 'Explorar', false)}
              ${item('emergency', 'zap', 'Socorro', true)}
              ${item('bookings', 'calendar', 'Reservas', false)}
              ${item('garage', 'car', 'Garagem', false)}
            </div>
          </div>`;
      } else if (ctx.view === 'workshop' || ctx.view === 'mechanic') {
        const wItem = (view, tab, icon, label) => {
          const on = ctx.view === view && (view === 'mechanic' || ctx.workshopTab === tab);
          return `
            <button type="button" data-action="${view === 'mechanic' ? 'set-view' : 'set-workshop-tab'}" data-id="${view === 'mechanic' ? 'mechanic' : tab}" class="touch-target flex-1 flex flex-col items-center justify-center py-2 text-[11px] font-semibold transition ${
              on ? 'text-blue-600' : 'text-slate-500'
            }">
              <span class="mb-0.5">${I.svg(icon, 'w-5 h-5')}</span>
              <span>${label}</span>
            </button>`;
        };
        bottomNavHtml = `
          <div class="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 bottom-nav-safe shadow-[0_-4px_20px_rgba(15,23,42,0.06)]">
            <div class="flex items-stretch justify-around px-1">
              ${wItem('workshop', 'panel', 'calendar', 'Agenda')}
              ${wItem('workshop', 'packages', 'clipboardCheck', 'Pacotes')}
              ${wItem('workshop', 'hours', 'clock', 'Horários')}
              ${wItem('mechanic', 'sos', 'wrench', 'Socorro')}
            </div>
          </div>`;
      }

      // Barra flutuante rápida do carrinho (<= 4 toques)
      let quickCartBar = '';
      if (cartCount > 0 && ctx.view === 'driver' && !ctx.cartOpen) {
        const totalCents = ctx.cart.reduce((s, it) => s + it.price_cents, 0);
        const shopsCount = new Set(ctx.cart.map((it) => it.provider_id)).size;
        const bottomCls = ctx.presenterOpen
          ? (ctx.presenterMinimized ? 'bottom-[126px] md:bottom-[76px]' : 'bottom-[210px] md:bottom-[178px]')
          : 'bottom-[70px] md:bottom-5';
        quickCartBar = `
          <div class="fixed left-3 right-3 ${bottomCls} md:left-auto md:right-6 md:max-w-md z-30">
            <div class="bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700/80 px-4 py-3 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="text-xs text-slate-300 truncate">${cartCount} serviço(s) • ${shopsCount} oficina(s)${shopsCount > 1 ? ' • Rota VRP pronta' : ''}</div>
                <div class="font-display font-bold text-base text-emerald-400">${U.formatBRL(totalCents)}</div>
              </div>
              <button type="button" data-action="open-cart" class="touch-target px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold shrink-0 flex items-center gap-1.5">
                <span>Agendar</span>${I.svg('chevronRight', 'w-4 h-4')}
              </button>
            </div>
          </div>`;
      }

      return { headerHtml, bottomNavHtml, quickCartBar };
    },

    renderMenuDrawer(ctx) {
      if (!ctx.menuOpen) return '';
      const activeCustomer = findProfile(ctx.customerId);
      const pendingBks = IM.DB.state.bookings.filter((b) => b.status === 'pendente').length;
      const activeEmg = IM.DB.state.emergency_requests.filter((r) => ['ofertado', 'aceito', 'a_caminho', 'no_local'].includes(r.status)).length;

      const navItem = (action, id, icon, title, sub, active, badge) => `
        <button type="button" data-action="${action}" data-id="${id}" class="w-full text-left px-3.5 py-3 rounded-xl border transition flex items-center gap-3 ${
          active ? 'bg-blue-50 border-blue-200 text-blue-900' : 'bg-white border-slate-200/90 hover:bg-slate-50 text-slate-800'
        }">
          <div class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}">
            ${I.svg(icon, 'w-4 h-4')}
          </div>
          <div class="min-w-0 flex-1">
            <div class="font-semibold text-sm flex items-center gap-2">
              <span class="truncate">${title}</span>
              ${badge > 0 ? `<span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">${badge}</span>` : ''}
            </div>
            <div class="text-xs text-slate-500 truncate">${sub}</div>
          </div>
        </button>`;

      return `
        <div class="im-drawer-backdrop" data-action="close-menu"></div>
        <aside class="im-drawer-panel" role="dialog" aria-label="Menu de Perfis e Apresentação">
          <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-9 h-9 rounded-full bg-slate-900 text-white font-bold text-xs flex items-center justify-center shrink-0">${U.escapeHtml(initials(activeCustomer ? activeCustomer.full_name : 'IM'))}</div>
              <div class="min-w-0">
                <div class="font-display font-bold text-sm text-slate-900 truncate">${U.escapeHtml(activeCustomer ? activeCustomer.full_name : 'IMecanic')}</div>
                <div class="text-xs text-slate-500 truncate">Trocar perfil ou abrir ferramentas da banca</div>
              </div>
            </div>
            <button type="button" data-action="close-menu" class="touch-target flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900">${I.svg('x', 'w-5 h-5')}</button>
          </div>

          <div class="flex-1 overflow-y-auto p-4 space-y-5 bg-[#f8fafc]">
            <div>
              <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-1">Perfis do Aplicativo</div>
              <div class="space-y-2">
                ${navItem('set-view', 'driver', 'car', 'App do Motorista', 'Buscar oficinas, comparar preços e pedir socorro', ctx.view === 'driver', 0)}
                ${navItem('set-view', 'workshop', 'store', 'Portal da Oficina', 'Receber reservas, gerenciar pacotes e horários', ctx.view === 'workshop', pendingBks)}
                ${navItem('set-view', 'mechanic', 'wrench', 'App do Mecânico Móvel', 'Ficar online e aceitar chamados em até 60s', ctx.view === 'mechanic', activeEmg)}
              </div>
            </div>

            <div>
              <div class="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2 px-1">Estúdio de Apresentação (Banca)</div>
              <div class="space-y-2">
                ${navItem('set-view', 'demo', 'columns', 'Demo Split-Screen (50/50)', 'Motorista e Prestador sincronizados lado a lado', ctx.view === 'demo', 0)}
                ${navItem('open-demo-guide', '', 'play', 'Modo Display • Roteiro 60s', 'Teleprompter flutuante com cronômetro ao vivo', ctx.presenterOpen, 0)}
                ${navItem('set-view', 'admin', 'shield', 'Painel Admin & Moderação', 'Métricas de negócio, GMV e gestão de contas', ctx.view === 'admin', 0)}
                ${navItem('set-view', 'infra', 'database', 'Engenharia, BD & Testes', 'Diagnóstico, 12 tabelas e suíte CT01–CT16', ctx.view === 'infra', 0)}
              </div>
            </div>

            <div class="pt-3 border-t border-slate-200 space-y-2">
              <button type="button" data-action="open-auth" class="w-full touch-target px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 font-semibold text-sm flex items-center justify-center gap-2">
                ${I.svg('user', 'w-4 h-4')}<span>Trocar Conta / Cadastro LGPD</span>
              </button>
              <button type="button" data-action="reset-demo" class="w-full touch-target px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-sm flex items-center justify-center gap-2">
                ${I.svg('refresh', 'w-4 h-4')}<span>Resetar Dados da Demonstração</span>
              </button>
            </div>
          </div>
        </aside>`;
    },

    // =========================================================================
    // 2. APP DO MOTORISTA (Consumer-Grade B2C Experience)
    // =========================================================================
    renderDriver(ctx) {
      let content = '';
      if (ctx.driverTab === 'search') content = this.renderDriverSearch(ctx);
      else if (ctx.driverTab === 'emergency') content = this.renderDriverEmergency(ctx);
      else if (ctx.driverTab === 'bookings') content = this.renderDriverBookings(ctx);
      else content = this.renderDriverGarage(ctx);

      return `<div class="max-w-7xl mx-auto px-3 sm:px-6 pt-5">${content}</div>`;
    },

    renderDriverSearch(ctx) {
      const vehicles = IM.API.listVehicles(ctx.customerId);
      const selectedVeh = vehicles.find((v) => v.id === ctx.selectedVehicleId) || vehicles[0];
      const vehCategory = selectedVeh ? selectedVeh.category : 'hatch';
      const catalog = IM.DB.state.service_catalog;
      const selectedCatObj = catalog.find((c) => c.id === ctx.selectedCatalogId) || catalog[0];

      const results = IM.API.searchWorkshops({
        catalog_id: ctx.selectedCatalogId,
        lat: ctx.driverPos.lat,
        lng: ctx.driverPos.lng,
        vehicle_category: vehCategory,
        radius_km: ctx.radiusKm,
        sort_by: ctx.sortBy
      });

      const cartPkgIds = new Set(ctx.cart.map((it) => it.package_id));

      // Slot dedicado para atualização cirúrgica do autocomplete (sem perder foco/teclado mobile)
      const addrDropdown = `<div id="addr-suggestions-slot">${this.renderAddressSuggestions(ctx)}</div>`;

      // HERO CONSUMER LIMPO + BARRA UNIFICADA DE BUSCA + BANNER SOCORRO
      const heroHtml = `
        <section class="im-hero-surface rounded-3xl p-4 sm:p-6 mb-5">
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center mb-5">
            <div class="lg:col-span-8">
              <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold mb-2">
                ${I.svg('shield', 'w-3.5 h-3.5')} Preço fechado antes de sair de casa
              </div>
              <h1 class="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 leading-tight">
                Qual cuidado seu carro precisa hoje?
              </h1>
              <p class="text-sm text-slate-500 mt-1">
                Compare oficinas verificadas perto de você, veja o valor exato para seu veículo e agende online.
              </p>
            </div>

            <!-- Card discreto e confiável de Socorro 24h -->
            <div class="lg:col-span-4">
              <button type="button" data-action="set-driver-tab" data-id="emergency" class="w-full text-left rounded-2xl bg-slate-900 hover:bg-slate-800 text-white p-4 shadow-md transition group flex items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
                    ${I.svg('zap', 'w-5 h-5')}
                  </div>
                  <div class="min-w-0">
                    <div class="font-display font-bold text-sm text-white">Teve pane na via?</div>
                    <div class="text-xs text-slate-300 truncate">Mecânico em 60s • Visita com teto +25%</div>
                  </div>
                </div>
                <span class="text-amber-400 group-hover:translate-x-0.5 transition">${I.svg('chevronRight', 'w-5 h-5')}</span>
              </button>
            </div>
          </div>

          <!-- Barra de busca unificada estilo iFood/Airbnb -->
          <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-2 flex flex-col lg:flex-row items-stretch gap-2">
            <div class="flex-1 relative flex items-center">
              <span class="pl-3 text-slate-400 pointer-events-none">${I.svg('mapPin', 'w-4 h-4')}</span>
              <input id="addr-search-input" type="text" value="${U.escapeHtml(ctx.addressQuery)}" placeholder="Buscar bairro ou rua no Rio (ex.: Tijuca, Vila Isabel, Méier)..." class="w-full touch-target px-2.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 bg-transparent outline-none" />
              <div class="flex items-center gap-1 pr-1 shrink-0">
                <button type="button" data-action="use-gps" class="touch-target px-2.5 rounded-xl text-blue-600 hover:bg-blue-50 text-xs font-semibold flex items-center gap-1 transition" title="Usar minha localização atual">
                  ${I.svg('locate', 'w-4 h-4')}<span class="hidden sm:inline">GPS</span>
                </button>
                <button type="button" data-action="run-addr-search" class="touch-target px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition">
                  Buscar
                </button>
              </div>
              ${addrDropdown}
            </div>

            <div class="hidden lg:block w-px bg-slate-200 my-1.5"></div>

            <!-- Seletor de Veículo Integrado -->
            <div class="flex items-center gap-2 lg:w-64 px-2.5 rounded-xl bg-slate-50/80 border border-slate-200/60 lg:border-0 lg:bg-transparent">
              <span class="text-slate-500">${I.svg('car', 'w-4 h-4')}</span>
              <select id="driver-vehicle-select" data-change="select-vehicle" class="w-full touch-target py-2 text-sm font-semibold text-slate-800 bg-transparent outline-none cursor-pointer">
                ${vehicles.length ? vehicles.map((v) => `<option value="${U.escapeHtml(v.id)}" ${selectedVeh && v.id === selectedVeh.id ? 'selected' : ''}>${U.escapeHtml(v.model)} (${U.categoryLabel(v.category)})</option>`).join('') : '<option value="">Cadastre um veículo</option>'}
              </select>
            </div>
          </div>

          <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 px-1">
            <div class="flex flex-wrap items-center gap-2">
              <span>Perto de <strong class="text-slate-800">${U.escapeHtml(ctx.driverPos.label)}</strong></span>
              <span class="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-semibold text-slate-500">${U.escapeHtml(ctx.driverPos.source)}</span>
              <button type="button" data-action="enable-map-pick" class="text-blue-600 hover:text-blue-700 font-semibold hover:underline">
                ${IM.Map.clickPickMode ? 'Toque no mapa para reposicionar...' : 'Ajustar pino no mapa'}
              </button>
            </div>
            <span class="hidden sm:inline text-slate-400">Preços exibidos para categoria <strong class="text-slate-600">${U.categoryLabel(vehCategory)}</strong></span>
          </div>
        </section>`;

      // CARDS VISUAIS DE CATEGORIAS DE SERVIÇO (com preço "A partir de")
      const categoriesHtml = `
        <section class="mb-6">
          <div class="flex items-center justify-between mb-3 px-0.5">
            <h2 class="font-display font-bold text-base text-slate-900">Escolha o serviço</h2>
            <span class="text-xs text-slate-500">Pacotes padronizados</span>
          </div>
          <div class="flex lg:grid lg:grid-cols-6 gap-2.5 overflow-x-auto no-scrollbar pb-1">
            ${catalog.map((c) => {
              const active = ctx.selectedCatalogId === c.id;
              const ic = I.catalogIcon(c.id);
              const minP = minPriceForCatalog(c.id, vehCategory);
              return `
                <button type="button" data-action="select-catalog" data-id="${U.escapeHtml(c.id)}" class="min-w-[148px] lg:min-w-0 text-left p-3.5 rounded-2xl border transition flex flex-col justify-between gap-2.5 ${
                  active
                    ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-600/20'
                    : 'bg-white text-slate-800 border-slate-200/90 hover:border-blue-300 hover:shadow-sm'
                }">
                  <div class="w-9 h-9 rounded-xl flex items-center justify-center ${active ? 'bg-white/20 text-white' : ic.bg}">
                    ${I.svg(ic.icon, 'w-5 h-5')}
                  </div>
                  <div>
                    <div class="font-bold text-xs sm:text-[13px] leading-snug">${U.escapeHtml(c.name)}</div>
                    <div class="text-[11px] mt-0.5 ${active ? 'text-blue-100' : 'text-slate-500'}">
                      ${minP ? 'A partir de ' + U.formatBRL(minP) : 'Consultar'}
                    </div>
                  </div>
                </button>`;
            }).join('')}
          </div>
        </section>`;

      // Barra de Filtros & Ordenação limpa
      const sortPill = (val, lbl) => {
        const on = ctx.sortBy === val;
        return `<button type="button" data-action="set-sort-pill" data-id="${val}" class="px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
          on ? 'bg-slate-900 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
        }">${lbl}</button>`;
      };

      const toolbarHtml = `
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 class="font-display font-bold text-lg text-slate-900">
              ${results.length} ${results.length === 1 ? 'oficina disponível' : 'oficinas disponíveis'}
            </h2>
            <p class="text-xs text-slate-500">${U.escapeHtml(selectedCatObj ? selectedCatObj.name : '')} • até ${ctx.radiusKm} km</p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            ${sortPill('score', 'Recomendadas')}
            ${sortPill('price', 'Menor preço')}
            ${sortPill('distance', 'Mais perto')}
            ${sortPill('rating', 'Melhor nota')}
            <select data-change="select-radius" class="px-3 py-1.5 rounded-full border border-slate-200 bg-white text-xs font-semibold text-slate-700 outline-none">
              ${[5, 10, 15, 25].map((r) => `<option value="${r}" ${ctx.radiusKm === r ? 'selected' : ''}>Raio ${r} km</option>`).join('')}
            </select>
            <label class="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer select-none px-3 py-1.5 rounded-full border transition ${
              ctx.bancaFormulaMode ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800'
            }" title="Exibe decomposição do algoritmo de ranking">
              <input type="checkbox" data-change="toggle-banca-mode" ${ctx.bancaFormulaMode ? 'checked' : ''} class="hidden" />
              ${I.svg('sliders', 'w-3.5 h-3.5')}<span>Transparência</span>
            </label>
          </div>
        </div>`;

      // Toggle Mobile Lista | Mapa
      const mobileToggle = `
        <div class="lg:hidden flex items-center gap-1 bg-slate-200/70 p-1 rounded-2xl mb-4">
          <button type="button" data-action="set-mobile-view" data-id="list" class="touch-target flex-1 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            ctx.mobileSearchMode === 'list' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }">${I.svg('list', 'w-4 h-4')} Lista (${results.length})</button>
          <button type="button" data-action="set-mobile-view" data-id="map" class="touch-target flex-1 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            ctx.mobileSearchMode === 'map' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
          }">${I.svg('map', 'w-4 h-4')} Mapa &amp; Rotas</button>
        </div>`;

      // Cards de Oficinas (Consumer-Grade, escaneáveis e limpos)
      const listHtml = results.length
        ? results.map((r, idx) => {
            const p = r.provider;
            const inCart = cartPkgIds.has(r.package.id);
            const isExpanded = ctx.bancaFormulaMode || ctx.expandedScores[p.id];

            let tagHtml = '';
            if (r.highlight) {
              const clsMap = {
                best: 'bg-blue-50 text-blue-700 border-blue-200/80',
                price: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
                dist: 'bg-sky-50 text-sky-700 border-sky-200/80',
                warn: 'bg-rose-50 text-rose-700 border-rose-200/80'
              };
              const cleanLabel = r.highlight.label.replace(/^[★↓◎]\s*/, '');
              tagHtml = `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${clsMap[r.highlight.type] || ''}">${U.escapeHtml(cleanLabel)}</span>`;
            }

            const scoreBars = isExpanded
              ? `<div class="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
                  ${[
                    ['Preço (35%)', r.breakdown.price, 'bg-blue-600'],
                    ['Distância (30%)', r.breakdown.distance, 'bg-emerald-500'],
                    ['Nota (25%)', r.breakdown.rating, 'bg-amber-500'],
                    ['Agenda (10%)', r.breakdown.slot, 'bg-indigo-500']
                  ].map(([lbl, pct, col]) => `
                    <div>
                      <div class="flex justify-between text-slate-500 mb-1"><span>${lbl}</span><strong class="text-slate-800">${pct}%</strong></div>
                      <div class="h-1.5 bg-slate-100 rounded-full overflow-hidden"><div class="${col} h-full rounded-full" style="width:${pct}%"></div></div>
                    </div>`).join('')}
                </div>`
              : '';

            return `
              <article class="im-card im-card-hover p-4 sm:p-5">
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-start gap-3 min-w-0">
                    <div class="w-11 h-11 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-700 text-white font-display font-bold text-sm flex items-center justify-center shrink-0 shadow-sm relative">
                      ${U.escapeHtml(initials(p.name))}
                      <span class="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-extrabold border-2 border-white flex items-center justify-center">${idx + 1}</span>
                    </div>
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <h3 class="font-display font-bold text-slate-900 text-base leading-snug truncate">${U.escapeHtml(p.name)}</h3>
                        ${p.verified ? `<span class="text-emerald-600" title="Oficina verificada">${I.svg('shield', 'w-4 h-4')}</span>` : ''}
                      </div>
                      <p class="text-xs text-slate-500 truncate mt-0.5">${U.escapeHtml(p.address)}</p>
                      <div class="flex flex-wrap items-center gap-2 mt-2">
                        ${tagHtml}
                        <span class="inline-flex items-center gap-1 text-xs font-bold text-slate-800">
                          <span class="text-amber-500">${I.svg('star', 'w-3.5 h-3.5')}</span> ${p.rating_avg.toFixed(1)}
                          <span class="font-normal text-slate-400">(${p.rating_count})</span>
                        </span>
                        <span class="text-[11px] text-slate-400">• Google ${Number(p.google_rating || 4.6).toFixed(1)}</span>
                      </div>
                    </div>
                  </div>

                  <div class="text-right shrink-0">
                    <div class="text-[10px] font-bold uppercase tracking-wide text-slate-400">Preço fechado</div>
                    <div class="font-display text-xl font-extrabold text-slate-900">${U.formatBRL(r.price_cents)}</div>
                    <div class="text-[11px] text-slate-500">${U.formatDuration(r.package.duration_minutes)}${r.package.warranty_days > 0 ? ` • ${r.package.warranty_days}d gar.` : ''}</div>
                  </div>
                </div>

                <!-- Metadados rápidos -->
                <div class="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100/90 font-medium">
                    ${I.svg('mapPin', 'w-3.5 h-3.5 text-slate-500')} ${U.formatKm(r.distance_m)} (~${r.eta_minutes} min)
                  </span>
                  <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100/90 font-medium">
                    ${I.svg('clock', 'w-3.5 h-3.5 text-slate-500')} ${r.next_slot ? 'Livre ' + U.escapeHtml(r.next_slot.label) : 'Ver horários'}
                  </span>
                  ${r.package.included_items.slice(0, 3).map((item) => `
                    <span class="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 border border-slate-100 text-[11px] text-slate-600">
                      ${I.svg('check', 'w-3 h-3 text-emerald-600')} ${U.escapeHtml(item)}
                    </span>`).join('')}
                </div>

                <!-- Revelação Progressiva do Ranking -->
                <div class="mt-2.5">
                  <button type="button" data-action="toggle-score" data-id="${U.escapeHtml(p.id)}" class="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-blue-600 transition">
                    <span>Por que esta posição? (${r.score_100}/100)</span>
                    ${I.svg('chevronDown', 'w-3.5 h-3.5 transition ' + (isExpanded ? 'rotate-180' : ''))}
                  </button>
                  ${scoreBars}
                </div>

                <!-- Ações limpas -->
                <div class="mt-3.5 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5">
                    <button type="button" data-action="route-shop" data-id="${U.escapeHtml(p.id)}" class="touch-target px-3 py-1.5 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 text-xs font-semibold flex items-center gap-1.5 transition">
                      ${I.svg('route', 'w-4 h-4')}<span>Traçar rota</span>
                    </button>
                    <button type="button" data-action="open-catalog" data-id="${U.escapeHtml(p.id)}" class="touch-target px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 text-xs font-semibold transition">
                      Ver catálogo (${r.total_packages_count})
                    </button>
                  </div>
                  <button type="button" data-action="toggle-cart-pkg" data-provider="${U.escapeHtml(p.id)}" data-pkg="${U.escapeHtml(r.package.id)}" class="touch-target px-4 py-2 rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 transition ml-auto ${
                    inCart ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }">
                    ${I.svg(inCart ? 'check' : 'plus', 'w-4 h-4')}
                    <span>${inCart ? 'No carrinho' : 'Adicionar'}</span>
                  </button>
                </div>
              </article>`;
          }).join('')
        : `<div class="im-card p-10 text-center">
            <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">${I.svg('search', 'w-6 h-6')}</div>
            <h3 class="font-display font-bold text-slate-900 text-base">Nenhuma oficina encontrada até ${ctx.radiusKm} km</h3>
            <p class="text-sm text-slate-500 mt-1">Amplie o raio ou ajuste o pino no mapa para explorar oficinas parceiras.</p>
            <button type="button" data-action="expand-radius" class="mt-4 touch-target px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold">Ampliar raio para 25 km</button>
          </div>`;

      const routeBanner = ctx.activeRouteInfo
        ? `<div class="mb-3 px-3.5 py-2.5 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-2 text-xs">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-blue-600">${I.svg('route', 'w-4 h-4')}</span>
              <div class="truncate">
                <strong class="text-blue-950">${U.escapeHtml(ctx.activeRouteInfo.title)}</strong>
                <span class="text-blue-700 ml-1">${U.formatKm(ctx.activeRouteInfo.distance_m)} • ~${ctx.activeRouteInfo.duration_min} min</span>
                <span class="ml-1 px-1.5 py-0.5 rounded bg-white text-blue-700 font-bold text-[10px]">${U.escapeHtml(ctx.activeRouteInfo.mode)}</span>
              </div>
            </div>
            <button type="button" data-action="clear-route" class="text-blue-700 hover:text-blue-950 p-1">${I.svg('x', 'w-4 h-4')}</button>
          </div>`
        : '';

      const osmBtnLabel = ctx.osmLoading
        ? 'Buscando mapa público...'
        : (ctx.osmShops.length ? `${ctx.osmShops.length} públicas (${ctx.osmSource || 'OSM'})` : 'Explorar oficinas públicas (OSM)');

      const mapColHtml = `
        <div class="space-y-3">
          <div class="im-card p-3.5">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div class="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold text-slate-600">
                <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-red-500"></span> Você</span>
                <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-blue-600"></span> Parceiras</span>
                <span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-emerald-600"></span> Mecânicos</span>
                ${ctx.osmShops.length ? `<span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-full bg-slate-600"></span> Públicas</span>` : ''}
              </div>
              <button type="button" data-action="load-osm-shops" class="px-3 py-1.5 rounded-xl text-[11px] font-bold border flex items-center gap-1.5 transition ${
                ctx.osmLoading ? 'bg-slate-100 text-slate-400 border-slate-200' : (ctx.osmShops.length ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100' : 'bg-slate-900 hover:bg-slate-800 text-white border-slate-900')
              }" ${ctx.osmLoading ? 'disabled' : ''}>
                ${I.svg('globe', 'w-3.5 h-3.5')}<span>${U.escapeHtml(osmBtnLabel)}</span>
              </button>
            </div>
            ${routeBanner}
            <div id="main-map" class="map-box-main"></div>
            <p class="mt-2.5 text-[11px] text-slate-500 leading-relaxed">
              Arraste o pino vermelho para explorar outro bairro. Os pontos públicos usam OpenStreetMap (licença aberta ODbL, sem scraping) e podem ser reivindicados pelo dono.
            </p>
          </div>

          <!-- Feature Card de Produto: Roteirizador Multi-Oficina (VRP) -->
          <div class="rounded-2xl bg-gradient-to-br from-indigo-50 via-purple-50/70 to-white border border-indigo-200/80 p-4 flex items-center justify-between gap-3">
            <div class="flex items-start gap-3 min-w-0">
              <div class="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                ${I.svg('route', 'w-4 h-4')}
              </div>
              <div class="min-w-0">
                <div class="font-display font-bold text-xs sm:text-sm text-indigo-950">Vai fazer serviços em mais de uma oficina?</div>
                <p class="text-[11px] text-indigo-800/80 mt-0.5">Nosso roteirizador calcula a ordem mais curta e encaixa os horários automaticamente.</p>
              </div>
            </div>
            <button type="button" data-action="simulate-vrp-combo" class="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 shadow-sm transition">
              Testar rota
            </button>
          </div>
        </div>`;

      return `
        ${heroHtml}
        ${categoriesHtml}
        ${toolbarHtml}
        ${mobileToggle}
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div class="lg:col-span-7 space-y-3.5 ${ctx.mobileSearchMode === 'map' ? 'hidden lg:block' : 'block'}">
            ${listHtml}
          </div>
          <div class="lg:col-span-5 lg:sticky lg:top-20 ${ctx.mobileSearchMode === 'list' ? 'hidden lg:block' : 'block'}">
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
        const secLeft = roundOffers.length ? Math.max(0, Math.ceil((new Date(roundOffers[0].expires_at).getTime() - Date.now()) / 1000)) : 0;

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
          <div class="im-card border-2 border-amber-300 p-5 space-y-4">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700">
                  <span class="w-2 h-2 rounded-full bg-amber-500 im-pulse"></span> Socorro em andamento
                </div>
                <h2 class="font-display font-bold text-lg text-slate-900 mt-1">${U.escapeHtml(active.description)}</h2>
                <p class="text-xs text-slate-500 mt-0.5 flex items-center gap-1">${I.svg('mapPin', 'w-3.5 h-3.5')} ${U.escapeHtml(active.address_label)}</p>
              </div>
              ${U.statusBadge(active.status)}
            </div>

            <div class="grid grid-cols-5 gap-1.5">
              ${steps.map((st, i) => `
                <div class="text-center">
                  <div class="h-1.5 rounded-full mb-1.5 ${i <= curIdx ? 'bg-amber-500' : 'bg-slate-200'}"></div>
                  <div class="text-[10px] font-semibold ${i <= curIdx ? 'text-slate-900' : 'text-slate-400'}">${st.label}</div>
                </div>`).join('')}
            </div>

            ${active.status === 'ofertado' ? `
              <div class="bg-indigo-50/80 border border-indigo-200 rounded-2xl p-4 space-y-2.5">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold text-indigo-950">Rodada ${active.round}/3 • Raio ${active.radius_km} km</span>
                  <span class="font-display text-base font-extrabold text-indigo-700" data-countdown="${U.escapeHtml(active.id)}">${secLeft}s</span>
                </div>
                <div class="h-2 bg-indigo-200/80 rounded-full overflow-hidden">
                  <div class="bg-indigo-600 h-full rounded-full transition-all" style="width:${Math.round((secLeft / 60) * 100)}%"></div>
                </div>
                <div class="text-xs text-indigo-900">${roundOffers.length} mecânico(s) mais próximo(s) notificado(s) simultaneamente.</div>
                <div class="flex flex-wrap gap-2 pt-1">
                  <button type="button" data-action="advance-round" data-id="${U.escapeHtml(active.id)}" class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold">
                    Simular +60s (ampliar raio)
                  </button>
                  <button type="button" data-action="set-view" data-id="mechanic" class="px-3 py-1.5 rounded-xl bg-white border border-indigo-200 text-indigo-800 text-xs font-bold">
                    Abrir App do Mecânico →
                  </button>
                </div>
              </div>` : ''}

            ${mech ? `
              <div class="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-10 h-10 rounded-xl bg-emerald-600 text-white font-bold text-xs flex items-center justify-center shrink-0">${U.escapeHtml(initials(mech.name))}</div>
                  <div class="min-w-0">
                    <div class="text-[11px] font-bold text-emerald-700">Mecânico designado • ETA ~${active.eta_minutes} min</div>
                    <div class="font-bold text-slate-900 truncate">${U.escapeHtml(mech.name)}</div>
                    <div class="text-xs text-slate-600 flex items-center gap-1.5">
                      <span class="text-amber-500">${I.svg('star', 'w-3 h-3')}</span> ${mech.rating_avg.toFixed(1)} • ${U.escapeHtml(mech.phone)}
                    </div>
                  </div>
                </div>
                <button type="button" data-action="simulate-mech-drop" data-id="${U.escapeHtml(active.id)}" class="px-2.5 py-1.5 rounded-xl bg-white border border-emerald-200 text-emerald-800 text-[11px] font-semibold shrink-0" title="Simular perda de conexão >120s (CT07)">
                  Testar queda &gt;120s
                </button>
              </div>` : ''}

            <div class="grid grid-cols-2 gap-3 bg-slate-50 rounded-2xl p-3.5 border border-slate-200/80">
              <div>
                <div class="text-[11px] text-slate-500">Estimativa inicial</div>
                <div class="font-display font-bold text-base text-slate-900">${U.formatBRL(active.estimated_price_cents)}</div>
              </div>
              <div>
                <div class="text-[11px] text-emerald-700 font-semibold">Teto visita/diagnóstico (+25%)</div>
                <div class="font-display font-bold text-base text-emerald-700">${U.formatBRL(active.price_cap_cents)}</div>
              </div>
            </div>

            ${['aberto', 'ofertado', 'aceito'].includes(active.status) ? `
              <button type="button" data-action="cancel-emergency" data-id="${U.escapeHtml(active.id)}" class="w-full touch-target px-4 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition">
                Cancelar chamado ${active.status === 'aceito' ? '(taxa de deslocamento: ' + U.formatBRL(C.CANCEL_AFTER_ACCEPT_FEE_CENTS) + ')' : '(sem custo)'}
              </button>` : ''}
          </div>`;
      } else {
        const demandLabel = est.multiplier > 1.05 ? `Demanda elevada (${est.multiplier}x)` : 'Tarifa padrão (1,0x)';
        leftCard = `
          <form id="emergency-form" class="im-card p-5 space-y-4">
            <div class="flex items-start justify-between gap-2">
              <div>
                <div class="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 mb-1">
                  ${I.svg('zap', 'w-4 h-4')} Socorro Mecânico 24h
                </div>
                <h2 class="font-display font-bold text-xl text-slate-900">Chamar mecânico até você</h2>
                <p class="text-xs text-slate-500 mt-0.5">Enviamos seu pedido aos mecânicos online mais próximos em rodadas de 60s.</p>
              </div>
              <span class="px-2.5 py-1 rounded-full text-xs font-bold shrink-0 inline-flex items-center gap-1.5 ${est.online_count > 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}">
                <span class="w-2 h-2 rounded-full ${est.online_count > 0 ? 'bg-emerald-500' : 'bg-rose-500'}"></span> ${est.online_count} online
              </span>
            </div>

            ${est.online_count === 0 ? `<div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">Nenhum mecânico online agora. Você pode testar o esgotamento de rodadas ou ativar um mecânico no App do Mecânico.</div>` : ''}

            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1.5">Veículo em pane</label>
              <select name="vehicle_id" class="w-full touch-target px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium bg-slate-50/70 focus:bg-white focus:border-blue-500 outline-none" required>
                ${vehicles.map((v) => `<option value="${U.escapeHtml(v.id)}" ${selectedVeh && v.id === selectedVeh.id ? 'selected' : ''}>${U.escapeHtml(v.make)} ${U.escapeHtml(v.model)} (${U.escapeHtml(v.plate)})</option>`).join('')}
              </select>
            </div>

            <!-- Chips de 1 toque para motorista em estresse na via -->
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1.5">O que houve? (toque rápido ou descreva)</label>
              <div class="flex flex-wrap gap-1.5 mb-2">
                ${(C.EMERGENCY_QUICK_SYMPTOMS || []).map((s, idx) => `
                  <button type="button" data-action="pick-sos-symptom" data-idx="${idx}" class="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 hover:bg-amber-100 hover:text-amber-900 text-slate-700 transition">
                    ${U.escapeHtml(s.label)}
                  </button>`).join('')}
              </div>
              <textarea id="sos-desc-input" name="description" rows="3" minlength="5" maxlength="500" required placeholder="Descreva o problema e um ponto de referência..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-amber-500 text-sm outline-none">${U.escapeHtml(ctx.emergencyDraftDesc)}</textarea>
            </div>

            <!-- Card de Garantia de Preço em 2 Camadas (Visita +25% | Peças sob aprovação) -->
            <div class="rounded-2xl bg-slate-900 text-white p-4 space-y-2.5">
              <div class="flex items-center justify-between text-xs text-slate-300">
                <span>${demandLabel}</span>
                <span class="inline-flex items-center gap-1">${I.svg('clock', 'w-3.5 h-3.5')} Chegada ~${est.eta_minutes} min</span>
              </div>
              <div class="flex items-end justify-between gap-2">
                <div>
                  <div class="text-[11px] text-slate-400">Estimativa da visita</div>
                  <div class="font-display text-2xl font-extrabold">${U.formatBRL(est.estimated_price_cents)}</div>
                </div>
                <div class="text-right">
                  <div class="text-[11px] text-emerald-300 font-semibold">Teto visita &amp; diagnóstico (+25%)</div>
                  <div class="font-display text-lg font-bold text-emerald-400">${U.formatBRL(est.price_cap_cents)}</div>
                </div>
              </div>
              <div class="text-[11px] text-slate-200 pt-2 border-t border-slate-800 space-y-1.5">
                <div class="flex items-start gap-1.5">
                  <span class="text-emerald-400 mt-0.5">${I.svg('shield', 'w-4 h-4')}</span>
                  <span><strong>Camada 1 — Visita garantida:</strong> deslocamento, diagnóstico e reparo rápido (ex.: carga de bateria, estepe, fusível) nunca passam de <strong>${U.formatBRL(est.price_cap_cents)}</strong>.</span>
                </div>
                <div class="flex items-start gap-1.5 text-slate-300">
                  <span class="text-amber-400 mt-0.5">${I.svg('check', 'w-4 h-4')}</span>
                  <span><strong>Camada 2 — Peças ou reparo extra:</strong> orçamento separado, feito somente se você aprovar. Se recusar, paga apenas a visita inicial.</span>
                </div>
              </div>
              <details class="text-[11px] text-slate-400 pt-0.5">
                <summary class="cursor-pointer hover:text-white font-semibold">Ver composição da visita</summary>
                <div class="mt-1.5 space-y-0.5 text-slate-300 pl-1">
                  <div>• Diagnóstico e atendimento inicial: ${U.formatBRL(est.diagnostic_cents)}</div>
                  <div>• Deslocamento (${est.distance_km_billed} km × ${U.formatBRL(est.per_km_cents)}): ${U.formatBRL(est.distance_km_billed * est.per_km_cents)}</div>
                  <div>• Ajuste de demanda (limitado a 1,3x): ${est.multiplier}x</div>
                  <div>• Margem máxima de campo (+25%): absorve variação de rota ou pequenos insumos sem surpresa</div>
                </div>
              </details>
            </div>

            <label class="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input type="checkbox" name="aceitou_preco" required class="mt-0.5 rounded text-amber-600" />
              <span>Aceito a estimativa de <strong>${U.formatBRL(est.estimated_price_cents)}</strong> e o teto de <strong>${U.formatBRL(est.price_cap_cents)}</strong> (+25%) para visita, diagnóstico e reparo rápido (peças extras só com minha aprovação).</span>
            </label>

            <button type="submit" class="w-full touch-target px-4 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-sm shadow-sm flex items-center justify-center gap-2 transition">
              ${I.svg('zap', 'w-4 h-4')}<span>Chamar Mecânico Agora</span>
            </button>
          </form>`;
      }

      const history = allMine.filter((r) => ['concluido', 'cancelado', 'sem_atendimento'].includes(r.status));
      const historyHtml = history.length
        ? `<div class="mt-4 im-card p-4">
            <h3 class="font-display font-bold text-sm text-slate-900 mb-3">Atendimentos anteriores</h3>
            <div class="space-y-2.5">
              ${history.map((r) => {
                const mech = r.accepted_provider_id ? findProvider(r.accepted_provider_id) : null;
                const alreadyRev = IM.DB.state.reviews.some((rev) => rev.author_id === ctx.customerId && rev.request_id === r.id);
                return `
                  <div class="p-3 rounded-xl border border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <div class="font-bold text-slate-900">${U.escapeHtml(r.description)}</div>
                      <div class="text-slate-500 mt-0.5">${mech ? U.escapeHtml(mech.name) + ' • ' : ''}${U.formatDateTimeSP(r.created_at)}${r.final_price_cents ? ' • Final: <strong class="text-slate-800">' + U.formatBRL(r.final_price_cents) + '</strong>' : ''}</div>
                    </div>
                    <div class="flex items-center gap-2">
                      ${U.statusBadge(r.status)}
                      ${r.status === 'concluido' && !alreadyRev ? `<button type="button" data-action="open-review" data-type="emergency" data-id="${U.escapeHtml(r.id)}" class="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold">Avaliar</button>` : ''}
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </div>`
        : '';

      return `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div class="lg:col-span-6">${leftCard}${historyHtml}</div>
          <div class="lg:col-span-6 im-card p-3.5">
            <div class="flex items-center justify-between mb-2.5 text-xs">
              <strong class="text-slate-800 font-display">Cobertura de Despacho (5 / 10 / 20 km)</strong>
              <span class="text-slate-500">${active ? 'Local confirmado' : 'Arraste o pino SOS se precisar'}</span>
            </div>
            <div id="emergency-map" class="map-box-emergency"></div>
          </div>
        </div>`;
    },

    renderDriverBookings(ctx) {
      const list = IM.API.listBookingsForActor(ctx.customerId);
      if (!list.length) {
        return `
          <div class="im-card p-10 text-center max-w-xl mx-auto">
            <div class="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">${I.svg('calendar', 'w-6 h-6')}</div>
            <h2 class="font-display font-bold text-lg text-slate-900">Nenhum agendamento ainda</h2>
            <p class="text-sm text-slate-500 mt-1">Escolha um serviço com preço fechado e reserve o melhor horário sem precisar ligar.</p>
            <button type="button" data-action="set-driver-tab" data-id="search" class="mt-5 touch-target px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold">Explorar oficinas</button>
          </div>`;
      }

      return `
        <div class="max-w-4xl mx-auto space-y-3.5">
          <h1 class="font-display font-bold text-xl text-slate-900 mb-2">Meus Agendamentos</h1>
          ${list.map((bk) => {
            const prov = findProvider(bk.provider_id);
            const veh = findVehicle(bk.vehicle_id);
            const alreadyRev = IM.DB.state.reviews.some((r) => r.author_id === ctx.customerId && r.booking_id === bk.id);
            const itemsText = (bk.items || []).map((i) => i.title).join(' + ');
            return `
              <div class="im-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div class="space-y-1.5">
                  <div class="flex flex-wrap items-center gap-2">
                    ${U.statusBadge(bk.status)}
                    <span class="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">${I.svg('clock', 'w-3.5 h-3.5')} ${U.formatDateTimeSP(bk.starts_at)} – ${U.formatTimeSP(bk.ends_at)}</span>
                  </div>
                  <div class="font-display font-bold text-base text-slate-900">${U.escapeHtml(prov ? prov.name : 'Oficina')}</div>
                  <div class="text-xs text-slate-600">${U.escapeHtml(itemsText)} • ${U.formatDuration(bk.total_duration_minutes)}</div>
                  <div class="text-xs text-slate-500 flex items-center gap-2">
                    <span>${veh ? U.escapeHtml(veh.make + ' ' + veh.model + ' (' + veh.plate + ')') : '—'}</span>
                    <span>•</span>
                    <strong class="text-slate-900 text-sm">${U.formatBRL(bk.price_cents)}</strong>
                  </div>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  ${['pendente', 'confirmado'].includes(bk.status) ? `<button type="button" data-action="cancel-booking" data-id="${U.escapeHtml(bk.id)}" class="touch-target px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold">Cancelar</button>` : ''}
                  ${bk.status === 'concluido' && !alreadyRev ? `<button type="button" data-action="open-review" data-type="booking" data-id="${U.escapeHtml(bk.id)}" class="touch-target px-3.5 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold flex items-center gap-1">${I.svg('star', 'w-3.5 h-3.5')} Avaliar</button>` : ''}
                  ${alreadyRev ? `<span class="text-xs font-bold text-emerald-700 inline-flex items-center gap-1">${I.svg('check', 'w-4 h-4')} Avaliado</span>` : ''}
                </div>
              </div>`;
          }).join('')}
        </div>`;
    },

    renderDriverGarage(ctx) {
      const vehicles = IM.API.listVehicles(ctx.customerId);
      const profile = findProfile(ctx.customerId);

      return `
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div class="lg:col-span-7 im-card p-5 space-y-4">
            <div>
              <h1 class="font-display font-bold text-lg text-slate-900">Minha Garagem</h1>
              <p class="text-xs text-slate-500 mt-0.5">A categoria do veículo define automaticamente o valor fechado de cada serviço.</p>
            </div>

            <div class="space-y-2.5">
              ${vehicles.map((v) => `
                <div class="p-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/50 flex items-center justify-between gap-3">
                  <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">${I.svg('car', 'w-5 h-5')}</div>
                    <div>
                      <div class="font-bold text-sm text-slate-900">${U.escapeHtml(v.make)} ${U.escapeHtml(v.model)} (${v.year})</div>
                      <div class="text-xs text-slate-500">Placa <strong class="font-mono text-slate-800">${U.escapeHtml(v.plate)}</strong> • ${U.categoryLabel(v.category)}</div>
                    </div>
                  </div>
                  <button type="button" data-action="delete-vehicle" data-id="${U.escapeHtml(v.id)}" class="touch-target px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50">Excluir</button>
                </div>`).join('') || '<p class="text-sm text-slate-500">Nenhum veículo cadastrado.</p>'}
            </div>

            <form id="vehicle-form" class="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input name="plate" placeholder="Placa (ABC1D23 ou ABC1234)" required class="touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm uppercase outline-none focus:border-blue-500" />
              <select name="category" class="touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm outline-none" required>
                ${C.VEHICLE_CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join('')}
              </select>
              <input name="make" placeholder="Marca (ex.: Volkswagen)" required class="touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm outline-none focus:border-blue-500" />
              <input name="model" placeholder="Modelo (ex.: Gol 1.6)" required class="touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm outline-none focus:border-blue-500" />
              <input name="year" type="number" min="1980" max="2100" value="2020" required class="touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm outline-none focus:border-blue-500" />
              <button type="submit" class="touch-target px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-1.5">${I.svg('plus', 'w-4 h-4')} Adicionar veículo</button>
            </form>
          </div>

          <div class="lg:col-span-5 im-card p-5 space-y-4">
            <div class="flex items-center gap-2">
              <span class="text-emerald-600">${I.svg('lock', 'w-5 h-5')}</span>
              <h2 class="font-display font-bold text-lg text-slate-900">Privacidade &amp; LGPD</h2>
            </div>
            <div class="text-xs text-slate-600 space-y-1.5 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
              <div><strong>Titular:</strong> ${U.escapeHtml(profile ? profile.full_name : '—')}</div>
              <div><strong>E-mail:</strong> ${U.escapeHtml(profile ? profile.email : '—')}</div>
              <div><strong>Consentimento:</strong> ${U.formatDateTimeSP(profile && profile.lgpd_consent_at)}</div>
              <p class="pt-1.5 text-slate-500 leading-relaxed">Coleta mínima sem CPF; sua localização exata só é compartilhada durante o atendimento e é ocultada do prestador após a conclusão.</p>
            </div>
            <div class="flex flex-col gap-2">
              <button type="button" data-action="export-lgpd" class="touch-target w-full px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold">
                Exportar meus dados (JSON)
              </button>
              <button type="button" data-action="open-auth" class="touch-target w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold">
                Trocar conta / Novo cadastro
              </button>
              <button type="button" data-action="delete-my-account" class="touch-target w-full px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-sm font-bold">
                Excluir minha conta e todos os dados
              </button>
            </div>
          </div>
        </div>`;
    },

    // =========================================================================
    // 3. PORTAL DA OFICINA (Partner SaaS UI)
    // =========================================================================
    renderWorkshop(ctx) {
      const workshops = IM.DB.state.providers.filter((p) => p.kind === 'oficina');
      const current = workshops.find((w) => w.id === ctx.selectedWorkshopId) || workshops[0];
      if (!current) return '<div class="p-6 text-center text-slate-500">Nenhuma oficina cadastrada.</div>';

      const subTabs = [
        { id: 'panel', icon: 'calendar', label: 'Reservas' },
        { id: 'packages', icon: 'clipboardCheck', label: 'Pacotes & Preços' },
        { id: 'hours', icon: 'clock', label: 'Horários' },
        { id: 'register', icon: 'mapPin', label: 'Cadastro Assistido' }
      ];

      const headerBar = `
        <div class="im-card p-4 sm:p-5 mb-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div class="text-[11px] font-bold uppercase tracking-wider text-blue-600">Portal do Parceiro</div>
            <div class="flex flex-wrap items-center gap-2.5 mt-1">
              <select data-change="select-workshop" class="touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 font-display text-sm font-bold text-slate-900">
                ${workshops.map((w) => `<option value="${U.escapeHtml(w.id)}" ${w.id === current.id ? 'selected' : ''}>${U.escapeHtml(w.name)}</option>`).join('')}
              </select>
              <span class="inline-flex items-center gap-1 text-xs font-bold text-slate-700">
                <span class="text-amber-500">${I.svg('star', 'w-3.5 h-3.5')}</span> ${current.rating_avg.toFixed(1)} (${current.rating_count})
              </span>
            </div>
          </div>
          <div class="flex gap-1.5 overflow-x-auto no-scrollbar">
            ${subTabs.map((t) => `
              <button type="button" data-action="set-workshop-tab" data-id="${t.id}" class="px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition ${
                ctx.workshopTab === t.id ? 'bg-slate-900 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
              }">${I.svg(t.icon, 'w-3.5 h-3.5')} ${t.label}</button>`).join('')}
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
            <div class="im-card p-4"><div class="text-xs font-medium text-slate-500">Pendentes</div><div class="font-display text-2xl font-extrabold text-amber-600 mt-0.5">${pending.length}</div></div>
            <div class="im-card p-4"><div class="text-xs font-medium text-slate-500">Confirmadas</div><div class="font-display text-2xl font-extrabold text-blue-600 mt-0.5">${confirmed.length}</div></div>
            <div class="im-card p-4"><div class="text-xs font-medium text-slate-500">Receita</div><div class="font-display text-xl sm:text-2xl font-extrabold text-emerald-600 mt-0.5">${U.formatBRL(revenue)}</div></div>
          </div>
          <div class="space-y-3">
            ${bks.length ? bks.map((bk) => {
              const cust = findProfile(bk.customer_id);
              const veh = findVehicle(bk.vehicle_id);
              return `
                <div class="im-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div class="flex items-center gap-2 mb-1">
                      ${U.statusBadge(bk.status)}
                      <span class="text-xs font-semibold text-slate-600">${U.formatDateTimeSP(bk.starts_at)} – ${U.formatTimeSP(bk.ends_at)}</span>
                    </div>
                    <div class="font-display font-bold text-slate-900">${U.escapeHtml(cust ? cust.full_name : 'Cliente')} • ${U.formatBRL(bk.price_cents)}</div>
                    <div class="text-xs text-slate-500 mt-0.5">${U.escapeHtml((bk.items || []).map((i) => i.title).join(' + '))} • ${veh ? U.escapeHtml(veh.model + ' (' + veh.plate + ')') : '—'}</div>
                  </div>
                  <div class="flex flex-wrap gap-2">
                    ${bk.status === 'pendente' ? `
                      <button type="button" data-action="bk-transition" data-id="${U.escapeHtml(bk.id)}" data-to="confirmado" class="touch-target px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold">Confirmar</button>
                      <button type="button" data-action="bk-transition" data-id="${U.escapeHtml(bk.id)}" data-to="recusado" class="touch-target px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold">Recusar</button>` : ''}
                    ${bk.status === 'confirmado' ? `
                      <button type="button" data-action="bk-transition" data-id="${U.escapeHtml(bk.id)}" data-to="concluido" class="touch-target px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">Concluir serviço</button>
                      <button type="button" data-action="bk-transition" data-id="${U.escapeHtml(bk.id)}" data-to="nao_compareceu" class="touch-target px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold">Não compareceu</button>` : ''}
                  </div>
                </div>`;
            }).join('') : '<div class="im-card p-10 text-center text-sm text-slate-500">Nenhuma reserva recebida ainda. Agende pelo App do Motorista ou no Demo 50/50 para ver em tempo real.</div>'}
          </div>`;
      } else if (ctx.workshopTab === 'packages') {
        const pkgs = IM.DB.state.packages.filter((k) => k.provider_id === current.id);
        body = `
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div class="lg:col-span-7 space-y-3">
              ${pkgs.map((k) => {
                const prices = IM.DB.state.package_prices.filter((pp) => pp.package_id === k.id);
                return `
                  <div class="im-card p-4 flex flex-col sm:flex-row justify-between gap-3">
                    <div>
                      <div class="flex items-center gap-2">
                        <span class="font-display font-bold text-slate-900">${U.escapeHtml(k.title)}</span>
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${k.active ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600'}">${k.active ? 'Ativo' : 'Pausado'}</span>
                      </div>
                      <div class="text-xs text-slate-500 mt-0.5">${U.formatDuration(k.duration_minutes)} • Garantia ${k.warranty_days}d • ${U.escapeHtml(k.included_items.join(', '))}</div>
                      <div class="flex flex-wrap gap-1.5 mt-2.5">
                        ${prices.map((pr) => `<span class="px-2.5 py-1 rounded-lg bg-slate-100 text-[11px] font-semibold text-slate-700">${U.categoryLabel(pr.category)}: ${U.formatBRL(pr.price_cents)}</span>`).join('')}
                      </div>
                    </div>
                    <button type="button" data-action="toggle-pkg-active" data-id="${U.escapeHtml(k.id)}" class="touch-target px-3.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold self-start">${k.active ? 'Pausar' : 'Reativar'}</button>
                  </div>`;
              }).join('')}
            </div>
            <form id="package-form" class="lg:col-span-5 im-card p-5 space-y-3 self-start">
              <h3 class="font-display font-bold text-base text-slate-900">Publicar novo pacote</h3>
              <select name="catalog_id" class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm">
                ${IM.DB.state.service_catalog.map((c) => `<option value="${U.escapeHtml(c.id)}">${U.escapeHtml(c.name)}</option>`).join('')}
              </select>
              <input name="title" placeholder="Título do pacote (ex.: Revisão Premium)" required class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm" />
              <input name="items" placeholder="Itens inclusos separados por vírgula" value="Óleo sintético, Filtro, Diagnóstico OBD" class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm" />
              <div class="grid grid-cols-2 gap-2">
                <input name="duration" type="number" min="15" max="600" value="60" placeholder="Duração (min)" required class="touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm" />
                <input name="warranty" type="number" min="0" value="90" placeholder="Garantia (dias)" class="touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm" />
              </div>
              <div class="grid grid-cols-2 gap-2 text-xs font-semibold text-slate-600">
                <label>Hatch (R$)<input name="price_hatch" value="239,00" class="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 font-normal text-slate-900" /></label>
                <label>Sedã (R$)<input name="price_sedan" value="269,00" class="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 font-normal text-slate-900" /></label>
                <label>SUV (R$)<input name="price_suv" value="309,00" class="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 font-normal text-slate-900" /></label>
                <label>Moto (R$)<input name="price_moto" value="169,00" class="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 font-normal text-slate-900" /></label>
              </div>
              <button type="submit" class="w-full touch-target px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold">Publicar pacote</button>
            </form>
          </div>`;
      } else if (ctx.workshopTab === 'hours') {
        const rules = IM.DB.state.availability.filter((a) => a.provider_id === current.id).sort((a, b) => a.weekday - b.weekday);
        body = `
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div class="lg:col-span-7 im-card p-5 space-y-2.5">
              <h3 class="font-display font-bold text-base text-slate-900 mb-2">Grade semanal de atendimento</h3>
              ${rules.map((r) => `
                <div class="p-3.5 rounded-xl border border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <strong>${U.weekdayName(r.weekday)}</strong>: ${r.start_time} – ${r.end_time}
                    <span class="text-xs text-slate-500 ml-1">(slots ${r.slot_minutes}min • ${r.capacity} vaga(s))</span>
                  </div>
                  <button type="button" data-action="delete-avail" data-id="${U.escapeHtml(r.id)}" class="text-xs font-bold text-rose-600 hover:underline">Remover</button>
                </div>`).join('')}
            </div>
            <form id="avail-form" class="lg:col-span-5 im-card p-5 space-y-3 self-start">
              <h3 class="font-display font-bold text-base text-slate-900">Definir horário</h3>
              <select name="weekday" class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm">
                ${[0, 1, 2, 3, 4, 5, 6].map((d) => `<option value="${d}" ${d === 1 ? 'selected' : ''}>${U.weekdayName(d)}</option>`).join('')}
              </select>
              <div class="grid grid-cols-2 gap-2 text-xs font-semibold text-slate-600">
                <label>Início<input name="start_time" type="time" value="08:00" required class="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900" /></label>
                <label>Fim<input name="end_time" type="time" value="18:00" required class="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900" /></label>
              </div>
              <div class="grid grid-cols-2 gap-2 text-xs font-semibold text-slate-600">
                <label>Slot (min)<select name="slot_minutes" class="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900"><option value="30">30</option><option value="60" selected>60</option><option value="90">90</option><option value="120">120</option></select></label>
                <label>Capacidade<input name="capacity" type="number" min="1" max="10" value="2" required class="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-900" /></label>
              </div>
              <button type="submit" class="w-full touch-target px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold">Salvar horário</button>
            </form>
          </div>`;
      } else {
        const d = ctx.registerDraft;
        body = `
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div class="lg:col-span-5 im-card p-5 space-y-3">
              <div class="text-xs font-bold uppercase tracking-wider text-blue-600">Passo 1 • Busca Assistida</div>
              <p class="text-xs text-slate-500">Busque o estabelecimento via integração Google Places (sem raspagem de dados) ou reivindique uma oficina pública no mapa.</p>
              <input id="google-place-query" value="${U.escapeHtml(ctx.googleSearchQuery)}" placeholder="Buscar nome da oficina..." class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm" />
              <div id="google-places-slot" class="space-y-2">
                ${this.renderGooglePlaceSuggestions(ctx)}
              </div>
            </div>

            <form id="provider-register-form" class="lg:col-span-7 im-card p-5 space-y-3.5">
              <div class="flex items-center justify-between gap-2">
                <div class="text-xs font-bold uppercase tracking-wider text-emerald-700">Passo 2 • Revisão &amp; Titularidade</div>
                ${d.source ? `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">Importado via ${U.escapeHtml(d.source)}</span>` : ''}
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input name="name" value="${U.escapeHtml(d.name)}" placeholder="Nome da oficina ou mecânico" required class="touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm" />
                <select name="kind" class="touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm">
                  <option value="oficina" ${d.kind === 'oficina' ? 'selected' : ''}>Oficina Física</option>
                  <option value="mecanico_movel" ${d.kind === 'mecanico_movel' ? 'selected' : ''}>Mecânico Móvel</option>
                </select>
                <input name="address" value="${U.escapeHtml(d.address)}" placeholder="Endereço completo" required class="sm:col-span-2 touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm" />
                <input name="phone" value="${U.escapeHtml(d.phone)}" placeholder="Telefone / WhatsApp" class="touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm" />
                <input name="google_place_id" value="${U.escapeHtml(d.google_place_id)}" placeholder="Código de verificação do local (opcional)" class="touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-100/80 text-xs font-mono" />
              </div>
              <div>
                <div class="text-xs font-semibold text-slate-600 mb-1.5">Ajuste o ponto no mapa (${Number(d.lat).toFixed(4)}, ${Number(d.lng).toFixed(4)}):</div>
                <div id="picker-map" class="map-box-picker"></div>
              </div>
              <label class="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                <input type="checkbox" name="confirmou_responsavel" required class="mt-0.5 rounded text-blue-600" />
                <span><strong>Sou o responsável legal</strong> por este negócio e autorizo a publicação destes dados confirmados.</span>
              </label>
              <button type="submit" class="w-full touch-target px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm">
                Confirmar e cadastrar prestador
              </button>
            </form>
          </div>`;
      }

      return `<div class="max-w-7xl mx-auto px-3 sm:px-6 pt-5">${headerBar}${body}</div>`;
    },

    // =========================================================================
    // 4. APP DO MECÂNICO MÓVEL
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
        <div class="max-w-4xl mx-auto px-3 sm:px-6 pt-5 space-y-4">
          <div class="im-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div class="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Operação de Socorro Móvel</div>
              <select data-change="select-mechanic" class="mt-1 touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 font-display text-sm font-bold text-slate-900">
                ${mechs.map((m) => `<option value="${U.escapeHtml(m.id)}" ${m.id === current.id ? 'selected' : ''}>${U.escapeHtml(m.name)} (${m.is_online ? 'Online' : 'Offline'})</option>`).join('')}
              </select>
              <div class="text-xs text-slate-500 mt-1">Presença verificada a cada 30s • Sinal atualizado às ${U.formatTimeSP(current.last_seen_at)}</div>
            </div>
            <button type="button" data-action="toggle-mech-online" data-id="${U.escapeHtml(current.id)}" class="touch-target px-4 py-2.5 rounded-xl font-bold text-sm shadow-sm flex items-center gap-2 ${
              current.is_online ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
            }">
              <span class="w-2.5 h-2.5 rounded-full ${current.is_online ? 'bg-white' : 'bg-slate-500'}"></span>
              <span>${current.is_online ? 'Online • Recebendo' : 'Offline • Ficar online'}</span>
            </button>
          </div>

          ${offers.map((off) => {
            const req = IM.DB.state.emergency_requests.find((r) => r.id === off.request_id);
            if (!req) return '';
            const sec = Math.max(0, Math.ceil((new Date(off.expires_at).getTime() - Date.now()) / 1000));
            return `
              <div class="im-card border-2 border-amber-400 bg-amber-50/40 p-5 space-y-3">
                <div class="flex items-center justify-between">
                  <span class="px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold">NOVA OFERTA • RODADA ${off.round}</span>
                  <span class="font-display text-xl font-extrabold text-amber-700" data-countdown="${U.escapeHtml(req.id)}">${sec}s</span>
                </div>
                <div class="font-display font-bold text-slate-900 text-base">${U.escapeHtml(req.description)}</div>
                <div class="text-xs text-slate-700">${U.escapeHtml(req.address_label)} • Distância: <strong>${U.formatKm(off.distance_m)}</strong> (~${off.eta_minutes} min)</div>
                <div class="text-sm font-bold text-emerald-800">Visita estimada: ${U.formatBRL(req.estimated_price_cents)} • Teto (+25%): ${U.formatBRL(req.price_cap_cents)}</div>
                <div class="grid grid-cols-2 gap-2.5 pt-1">
                  <button type="button" data-action="decline-offer" data-req="${U.escapeHtml(req.id)}" data-prov="${U.escapeHtml(current.id)}" class="touch-target px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-bold text-sm">Recusar</button>
                  <button type="button" data-action="accept-offer" data-req="${U.escapeHtml(req.id)}" data-prov="${U.escapeHtml(current.id)}" class="touch-target px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow-sm">Aceitar chamado</button>
                </div>
              </div>`;
          }).join('')}

          ${activeJob ? `
            <div class="im-card border-2 border-blue-400 p-5 space-y-3.5">
              <div class="flex items-center justify-between">
                <span class="font-display font-bold text-blue-900">Atendimento em andamento</span>
                ${U.statusBadge(activeJob.status)}
              </div>
              <div class="font-bold text-slate-900">${U.escapeHtml(activeJob.description)}</div>
              <div class="text-xs text-slate-600">${U.escapeHtml(activeJob.address_label)} • Teto da visita (+25%): <strong>${U.formatBRL(activeJob.price_cap_cents)}</strong></div>
              <div class="flex flex-wrap gap-2 pt-2">
                ${activeJob.status === 'aceito' ? `<button type="button" data-action="emg-status" data-id="${U.escapeHtml(activeJob.id)}" data-to="a_caminho" class="touch-target px-4 py-2.5 rounded-xl bg-sky-600 text-white font-bold text-sm">Iniciar deslocamento</button>` : ''}
                ${activeJob.status === 'a_caminho' ? `<button type="button" data-action="emg-status" data-id="${U.escapeHtml(activeJob.id)}" data-to="no_local" class="touch-target px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm">Cheguei no local</button>` : ''}
                ${activeJob.status === 'no_local' ? `
                  <form id="emg-finish-form" data-id="${U.escapeHtml(activeJob.id)}" class="w-full flex flex-col sm:flex-row gap-2">
                    <input name="final_price" value="${(activeJob.estimated_price_cents / 100).toFixed(2).replace('.', ',')}" required class="touch-target flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-sm" placeholder="Valor final (R$)" />
                    <button type="submit" class="touch-target px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-sm">Concluir atendimento</button>
                  </form>` : ''}
              </div>
            </div>` : (!offers.length ? '<div class="im-card p-10 text-center text-sm text-slate-500">Nenhuma oferta ativa no momento. Abra um chamado na aba Socorro 24h ou no Demo 50/50.</div>' : '')}

          ${doneJobs.length ? `
            <div class="im-card p-5 space-y-2.5">
              <h3 class="font-display font-bold text-sm text-slate-900">Concluídos (Proteção LGPD)</h3>
              ${doneJobs.map((j) => `
                <div class="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs flex justify-between items-center gap-2">
                  <div>
                    <div class="font-bold text-slate-800">${U.escapeHtml(j.description)}</div>
                    <div class="text-emerald-700 font-medium inline-flex items-center gap-1 mt-0.5">${I.svg('lock', 'w-3 h-3')} ${U.escapeHtml(j.address_label)}</div>
                  </div>
                  <strong>${U.formatBRL(j.final_price_cents)}</strong>
                </div>`).join('')}
            </div>` : ''}
        </div>`;
    },

    // =========================================================================
    // 5. ESTÚDIO DEMO SPLIT-SCREEN (50/50)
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
        <div class="im-card p-5 space-y-4">
          <div class="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <span class="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold uppercase">Lado A • Motorista</span>
              <h3 class="font-display font-bold text-slate-900 text-base mt-1">Busca, Combo VRP &amp; Socorro</h3>
            </div>
            <button type="button" data-action="simulate-vrp-combo" class="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5">
              ${I.svg('route', 'w-3.5 h-3.5')}<span>Combo VRP</span>
            </button>
          </div>

          <div class="space-y-2">
            <div class="text-xs font-semibold text-slate-500">Top 3 — Revisão Básica (${veh ? U.escapeHtml(veh.model) : 'Hatch'})</div>
            ${topShops.map((r) => `
              <div class="p-3 rounded-xl border border-slate-200/90 bg-slate-50/40 flex items-center justify-between gap-2 text-xs">
                <div class="min-w-0">
                  <div class="font-bold text-slate-900 truncate">${U.escapeHtml(r.provider.name)}</div>
                  <div class="text-slate-500">${U.formatKm(r.distance_m)} • ★ ${r.provider.rating_avg.toFixed(1)} • Score ${r.score_100}</div>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <strong class="font-display text-sm text-slate-900">${U.formatBRL(r.price_cents)}</strong>
                  <button type="button" data-action="demo-quick-book" data-provider="${U.escapeHtml(r.provider.id)}" data-pkg="${U.escapeHtml(r.package.id)}" class="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold">Agendar</button>
                </div>
              </div>`).join('')}
          </div>

          <div class="pt-3 border-t border-slate-100 space-y-2">
            <div class="text-xs font-bold text-amber-700">Socorro Mecânico (Visita com teto +25% • Peças sob aprovação)</div>
            ${openEmg ? `
              <div class="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-xs space-y-1.5">
                <div class="flex justify-between items-center gap-2">
                  <strong class="text-slate-900">${U.escapeHtml(openEmg.description)}</strong>
                  ${U.statusBadge(openEmg.status)}
                </div>
                <div class="text-slate-700">Estimativa: <strong>${U.formatBRL(openEmg.estimated_price_cents)}</strong> • Teto (+25%): <strong>${U.formatBRL(openEmg.price_cap_cents)}</strong> • Rodada ${openEmg.round} (${openEmg.radius_km} km)</div>
              </div>` : `
              <button type="button" data-action="demo-quick-sos" class="w-full touch-target px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5">
                ${I.svg('zap', 'w-4 h-4')}<span>Disparar Socorro de Demonstração (Av. Maracanã)</span>
              </button>`}
          </div>
        </div>`;

      const rightPane = `
        <div class="im-card p-5 space-y-4">
          <div class="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase">Lado B • Oficina &amp; Mecânico</span>
              <h3 class="font-display font-bold text-slate-900 text-base mt-1">Sincronização em Tempo Real</h3>
            </div>
            <span class="text-xs font-bold text-emerald-700 flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-emerald-500 im-pulse"></span> Ao vivo</span>
          </div>

          <div class="space-y-2">
            <div class="text-xs font-semibold text-slate-500">Reservas Recebidas (${IM.DB.state.bookings.length})</div>
            ${IM.DB.state.bookings.slice(-3).reverse().map((bk) => {
              const p = findProvider(bk.provider_id);
              return `
                <div class="p-3 rounded-xl border border-slate-200/90 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div class="font-bold text-slate-900">${U.escapeHtml(p ? p.name : 'Oficina')} • ${U.formatBRL(bk.price_cents)}</div>
                    <div class="text-slate-500 mt-0.5">${U.formatDateTimeSP(bk.starts_at)} • ${U.statusBadge(bk.status)}</div>
                  </div>
                  ${bk.status === 'pendente' ? `<button type="button" data-action="bk-transition" data-id="${U.escapeHtml(bk.id)}" data-to="confirmado" class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold">Confirmar</button>` : ''}
                </div>`;
            }).join('') || '<div class="text-xs text-slate-400 italic p-2">Clique em "Agendar" no Lado A para ver o pedido chegar instantaneamente aqui.</div>'}
          </div>

          <div class="pt-3 border-t border-slate-100 space-y-2">
            <div class="text-xs font-semibold text-slate-500">Despacho de Socorro (Primeiro a aceitar leva)</div>
            ${openEmg ? (() => {
              const firstOff = IM.DB.state.dispatch_offers.find((o) => o.request_id === openEmg.id && o.response === 'enviada');
              const mech = firstOff ? findProvider(firstOff.provider_id) : (openEmg.accepted_provider_id ? findProvider(openEmg.accepted_provider_id) : null);
              if (openEmg.status === 'ofertado' && firstOff && mech) {
                return `
                  <div class="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-xs space-y-2">
                    <div class="font-bold text-indigo-950">Oferta recebida por ${U.escapeHtml(mech.name)} (${U.formatKm(firstOff.distance_m)})</div>
                    <button type="button" data-action="accept-offer" data-req="${U.escapeHtml(openEmg.id)}" data-prov="${U.escapeHtml(mech.id)}" class="w-full touch-target px-3 py-2 rounded-xl bg-emerald-600 text-white font-bold">
                      Aceitar chamado (Exclusivo)
                    </button>
                  </div>`;
              }
              return `
                <div class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-2">
                  <div class="font-bold text-emerald-950">Aceito por ${U.escapeHtml(mech ? mech.name : 'Mecânico')} • ${U.statusBadge(openEmg.status)}</div>
                  <div class="flex flex-wrap gap-2">
                    ${openEmg.status === 'aceito' ? `<button type="button" data-action="emg-status" data-id="${U.escapeHtml(openEmg.id)}" data-to="a_caminho" class="px-3 py-1.5 rounded-xl bg-sky-600 text-white font-bold">A caminho</button>` : ''}
                    ${openEmg.status === 'a_caminho' ? `<button type="button" data-action="emg-status" data-id="${U.escapeHtml(openEmg.id)}" data-to="no_local" class="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-bold">No local</button>` : ''}
                    ${openEmg.status === 'no_local' ? `<button type="button" data-action="demo-finish-sos" data-id="${U.escapeHtml(openEmg.id)}" class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold">Concluir (${U.formatBRL(openEmg.estimated_price_cents)})</button>` : ''}
                  </div>
                </div>`;
            })() : '<div class="text-xs text-slate-400 italic p-2">Dispare o socorro no Lado A para ver a oferta exclusiva de 60s aqui.</div>'}
          </div>
        </div>`;

      return `
        <div class="max-w-7xl mx-auto px-3 sm:px-6 pt-5 space-y-4">
          <div class="rounded-2xl bg-slate-900 text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-md">
            <div>
              <div class="text-xs font-bold text-amber-400 uppercase tracking-wider">Estúdio de Demonstração (Banca 60s)</div>
              <div class="text-sm text-slate-200 mt-0.5">Visualize os dois lados do marketplace reagindo em tempo real na mesma tela.</div>
            </div>
            <div class="flex gap-2">
              <button type="button" data-action="open-demo-guide" class="px-3.5 py-2 rounded-xl ${ctx.presenterOpen ? 'bg-emerald-400 text-slate-950' : 'bg-amber-400 text-slate-950'} text-xs font-bold flex items-center gap-1.5">
                ${I.svg('play', 'w-3.5 h-3.5')}<span>${ctx.presenterOpen ? 'Display 60s Ativo' : 'Ativar Display 60s'}</span>
              </button>
              <button type="button" data-action="reset-demo" class="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold flex items-center gap-1.5">
                ${I.svg('refresh', 'w-3.5 h-3.5')}<span>Reset</span>
              </button>
            </div>
          </div>

          <div class="lg:hidden flex gap-1 bg-slate-200/80 p-1 rounded-2xl">
            <button type="button" data-action="set-demo-mobile-tab" data-id="driver" class="touch-target flex-1 rounded-xl text-xs font-bold ${ctx.demoMobileTab === 'driver' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}">Motorista</button>
            <button type="button" data-action="set-demo-mobile-tab" data-id="provider" class="touch-target flex-1 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${ctx.demoMobileTab === 'provider' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}">
              <span>Oficina &amp; Mecânico</span>
              ${providerAlerts > 0 ? `<span class="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black im-pulse">${providerAlerts}</span>` : ''}
            </button>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div class="${ctx.demoMobileTab === 'provider' ? 'hidden lg:block' : 'block'}">${leftPane}</div>
            <div class="${ctx.demoMobileTab === 'driver' ? 'hidden lg:block' : 'block'}">${rightPane}</div>
          </div>
        </div>`;
    },

    // =========================================================================
    // 6. ADMIN & MODERAÇÃO
    // =========================================================================
    renderAdmin(ctx) {
      const m = IM.API.getAdminMetrics('usr_admin_1');
      const providers = IM.DB.state.providers;
      const profiles = IM.DB.state.profiles;

      return `
        <div class="max-w-7xl mx-auto px-3 sm:px-6 pt-5 space-y-5">
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div class="im-card p-4"><div class="text-xs font-medium text-slate-500">Prestadores</div><div class="font-display text-2xl font-extrabold text-slate-900 mt-0.5">${m.workshops_count} of. / ${m.mechanics_online} mec.</div></div>
            <div class="im-card p-4"><div class="text-xs font-medium text-slate-500">Reservas / Socorros</div><div class="font-display text-2xl font-extrabold text-blue-600 mt-0.5">${m.bookings_count} / ${m.emergencies_count}</div></div>
            <div class="im-card p-4"><div class="text-xs font-medium text-slate-500">GMV Transacionado</div><div class="font-display text-2xl font-extrabold text-slate-900 mt-0.5">${U.formatBRL(m.gmv_cents)}</div></div>
            <div class="im-card p-4"><div class="text-xs font-medium text-slate-500">Receita Plataforma (12%)</div><div class="font-display text-2xl font-extrabold text-emerald-600 mt-0.5">${U.formatBRL(m.commission_cents)}</div></div>
          </div>

          <div class="im-card p-5">
            <div class="flex items-center justify-between mb-3.5">
              <h2 class="font-display font-bold text-base text-slate-900">Moderação &amp; CRUD de Prestadores (${providers.length})</h2>
              <button type="button" data-action="set-workshop-tab" data-id="register" class="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">+ Novo prestador</button>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs min-w-[640px]">
                <thead class="bg-slate-50 text-slate-500 uppercase text-[10px]">
                  <tr><th class="p-3">Nome</th><th class="p-3">Tipo</th><th class="p-3">Nota</th><th class="p-3">Status</th><th class="p-3 text-right">Ações</th></tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${providers.map((p) => `
                    <tr>
                      <td class="p-3"><div class="font-bold text-slate-900">${U.escapeHtml(p.name)}</div><div class="text-slate-500">${U.escapeHtml(p.address)}</div></td>
                      <td class="p-3">${p.kind === 'oficina' ? 'Oficina' : 'Mecânico Móvel'}</td>
                      <td class="p-3 font-semibold">★ ${p.rating_avg.toFixed(1)} (${p.rating_count})</td>
                      <td class="p-3">
                        ${p.suspended ? '<span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-bold">Suspenso</span>' : (p.verified ? '<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">Verificado</span>' : '<span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold">Pendente</span>')}
                      </td>
                      <td class="p-3 text-right space-x-1 whitespace-nowrap">
                        <button type="button" data-action="admin-verify-prov" data-id="${U.escapeHtml(p.id)}" class="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold">${p.verified ? 'Desverificar' : 'Verificar'}</button>
                        <button type="button" data-action="admin-suspend-prov" data-id="${U.escapeHtml(p.id)}" class="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-bold">${p.suspended ? 'Reativar' : 'Suspender'}</button>
                        <button type="button" data-action="admin-del-prov" data-id="${U.escapeHtml(p.id)}" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold">Excluir</button>
                      </td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="im-card p-5">
            <div class="flex items-center justify-between mb-3.5">
              <h2 class="font-display font-bold text-base text-slate-900">CRUD de Usuários / Perfis (${profiles.length})</h2>
              <button type="button" data-action="open-user-modal" class="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold">+ Novo usuário</button>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs min-w-[600px]">
                <thead class="bg-slate-50 text-slate-500 uppercase text-[10px]">
                  <tr><th class="p-3">Nome</th><th class="p-3">E-mail</th><th class="p-3">Perfil</th><th class="p-3">LGPD</th><th class="p-3 text-right">Ações</th></tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${profiles.map((u) => `
                    <tr>
                      <td class="p-3 font-bold text-slate-900">${U.escapeHtml(u.full_name)}</td>
                      <td class="p-3 text-slate-600">${U.escapeHtml(u.email)}</td>
                      <td class="p-3 uppercase font-bold text-[10px]">${U.escapeHtml(u.role)}</td>
                      <td class="p-3 text-emerald-700">${U.formatDateTimeSP(u.lgpd_consent_at)}</td>
                      <td class="p-3 text-right space-x-1 whitespace-nowrap">
                        <button type="button" data-action="open-user-modal" data-id="${U.escapeHtml(u.id)}" class="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-bold">Editar</button>
                        ${u.id !== 'usr_admin_1' && u.id !== 'usr_cliente_1' ? `<button type="button" data-action="admin-del-user" data-id="${U.escapeHtml(u.id)}" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold">Excluir</button>` : ''}
                      </td>
                    </tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>`;
    },

    // =========================================================================
    // 7. ENGENHARIA, BD & TESTES (CT01–CT15)
    // =========================================================================
    renderInfra(ctx) {
      const counts = IM.DB.getTableCounts();
      const inIframe = (function () { try { return global.self !== global.top; } catch (e) { return true; } })();
      const isSecure = global.isSecureContext || global.location.protocol === 'https:' || global.location.hostname === 'localhost';
      const hasGeo = 'geolocation' in navigator;
      const hasBC = typeof global.BroadcastChannel !== 'undefined';

      const diagPill = (ok, lbl) => `<span class="px-3 py-1 rounded-full text-xs font-bold border ${ok ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-amber-50 text-amber-800 border-amber-200'}">${ok ? '✓' : '⚠'} ${lbl}</span>`;

      let supaCfg = { url: '', key: '' };
      try { const raw = global.localStorage.getItem(C.LS_SUPA_KEY); if (raw) supaCfg = JSON.parse(raw); } catch (e) {}

      const events = IM.DB.state.status_events.slice(-12).reverse();
      const passedCount = ctx.testResults.filter((r) => r.passed).length;

      return `
        <div class="max-w-7xl mx-auto px-3 sm:px-6 pt-5 space-y-5">
          <div class="im-card p-5 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="font-display font-bold text-base text-slate-900">Diagnóstico do Ambiente &amp; Persistência</h2>
              <span class="px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold">v${C.APP_VERSION} • Schema v${C.SCHEMA_VERSION} • ${U.escapeHtml(IM.DB.engine)}</span>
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

          <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div class="lg:col-span-7 im-card p-5 space-y-4">
              <h3 class="font-display font-bold text-sm text-slate-900">12 Tabelas Relacionais (Especificação Técnica)</h3>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                ${IM.TABLE_NAMES.map((t) => `
                  <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div class="text-[11px] font-mono text-slate-500 truncate">${t}</div>
                    <div class="font-display text-lg font-extrabold text-slate-900">${counts[t]}</div>
                  </div>`).join('')}
              </div>
              <div class="flex flex-wrap gap-2 pt-2">
                <button type="button" data-action="export-db-json" class="touch-target px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">Exportar Backup JSON</button>
                <label class="touch-target inline-flex items-center px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold cursor-pointer hover:bg-slate-50">
                  Importar JSON <input type="file" id="import-db-file" accept=".json" class="hidden" />
                </label>
                <button type="button" data-action="reset-demo" class="touch-target px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">Reset Demo</button>
              </div>
            </div>

            <form id="supabase-form" class="lg:col-span-5 im-card p-5 space-y-3">
              <h3 class="font-display font-bold text-sm text-slate-900">Modo Offline (GitHub Pages) vs Supabase Cloud</h3>
              <p class="text-xs text-slate-500">Opera 100% client-side por padrão. Opcionalmente informe credenciais do Supabase para testar conectividade REST.</p>
              <input name="url" value="${U.escapeHtml(supaCfg.url)}" placeholder="https://seu-projeto.supabase.co" class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-mono" />
              <input name="key" value="${U.escapeHtml(supaCfg.key)}" placeholder="NEXT_PUBLIC_SUPABASE_ANON_KEY" class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-mono" />
              <button type="submit" class="touch-target px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold">Salvar &amp; Testar Ping</button>
              ${ctx.supaPingMsg ? `<div class="text-xs font-semibold text-blue-700">${U.escapeHtml(ctx.supaPingMsg)}</div>` : ''}
            </form>
          </div>

          <div class="im-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="font-display font-bold text-base text-slate-900">Suíte de Validação Automatizada (CT01–CT16)</h2>
                <p class="text-xs text-slate-500">Executa em sandbox isolado: concorrência, máquinas de estado, teto +25%, RLS, VRP/rollback, endereços e fallback OSM.</p>
              </div>
              <button type="button" data-action="run-tests" class="touch-target px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm flex items-center gap-1.5">
                ${I.svg('play', 'w-4 h-4')}<span>Executar Testes (CT01–CT16)</span>
              </button>
            </div>
            ${ctx.testResults.length ? `
              <div class="text-xs font-bold ${passedCount === ctx.testResults.length ? 'text-emerald-700' : 'text-rose-700'}">
                Resultado: ${passedCount}/${ctx.testResults.length} testes aprovados.
              </div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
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

          <div class="im-card p-5">
            <h3 class="font-display font-bold text-sm text-slate-900 mb-2.5">Log de Auditoria (status_events — últimos 12)</h3>
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs min-w-[520px]">
                <thead class="bg-slate-50 text-slate-500 uppercase text-[10px]">
                  <tr><th class="p-2.5">#</th><th class="p-2.5">Entidade</th><th class="p-2.5">Transição</th><th class="p-2.5">Ator</th><th class="p-2.5">Hora</th></tr>
                </thead>
                <tbody class="divide-y divide-slate-100 font-mono text-[11px]">
                  ${events.length ? events.map((ev) => `
                    <tr>
                      <td class="p-2.5">${ev.id}</td>
                      <td class="p-2.5">${U.escapeHtml(ev.entity)} (${U.escapeHtml(ev.entity_id.slice(0, 8))})</td>
                      <td class="p-2.5">${U.escapeHtml(ev.from_status || 'novo')} → <strong>${U.escapeHtml(ev.to_status)}</strong></td>
                      <td class="p-2.5">${U.escapeHtml(ev.actor_id || 'sistema')}</td>
                      <td class="p-2.5">${U.formatDateTimeSP(ev.at)}</td>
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

      let vrpBlock = '';
      if (groups.length >= 2) {
        const plan = IM.VRP.optimizeRoute(ctx.driverPos, groups, ctx.cartDate, ctx.cartStartTime, IM.DB);
        vrpBlock = `
          <div class="rounded-2xl bg-indigo-50/80 border border-indigo-200 p-4 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-indigo-950 flex items-center gap-1.5">${I.svg('route', 'w-4 h-4 text-indigo-600')} Rota Otimizada (VRP)</span>
              <span class="px-2 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-800 text-[10px] font-bold">${U.escapeHtml(plan.algorithm)}</span>
            </div>
            <div class="grid grid-cols-3 gap-2 text-center bg-white rounded-xl p-2.5 border border-indigo-100 text-xs">
              <div><div class="text-[10px] text-slate-400">Sem ordem</div><div class="font-bold text-slate-500 line-through">${U.formatKm(plan.naive_distance_m)}</div></div>
              <div><div class="text-[10px] text-indigo-600">Otimizada</div><div class="font-display font-extrabold text-indigo-950">${U.formatKm(plan.optimized_distance_m)}</div></div>
              <div><div class="text-[10px] text-emerald-600">Economia</div><div class="font-display font-extrabold text-emerald-700">${plan.saved_pct}% (${U.formatKm(plan.saved_m)})</div></div>
            </div>
            <div class="space-y-1.5">
              ${plan.stops.map((st) => `
                <div class="p-2.5 rounded-xl bg-white border ${st.window_ok ? 'border-indigo-100' : 'border-rose-300 bg-rose-50'} text-xs flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold mr-1">${st.order}</span>
                    <strong class="text-slate-900">${U.escapeHtml(st.provider.name)}</strong>
                    <div class="text-[11px] text-slate-500 mt-0.5">${st.start_label} – ${st.end_label} • ${U.formatKm(st.leg_distance_m)} (~${st.travel_minutes} min)</div>
                    ${!st.window_ok ? `<div class="text-[11px] font-bold text-rose-700">${U.escapeHtml(st.window_reason)}</div>` : ''}
                  </div>
                  <strong class="shrink-0">${U.formatBRL(st.total_price_cents)}</strong>
                </div>`).join('')}
            </div>
            <div class="grid grid-cols-2 gap-2 pt-1">
              <button type="button" data-action="show-vrp-map" class="touch-target px-3 py-2 rounded-xl bg-white border border-indigo-200 text-indigo-800 text-xs font-bold">Ver rota no mapa</button>
              <button type="button" data-action="book-vrp-route" class="touch-target px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm">Agendar toda a rota</button>
            </div>
          </div>`;
      }

      return `
        <div class="im-drawer-backdrop" data-action="close-cart"></div>
        <aside class="im-drawer-panel" role="dialog" aria-label="Carrinho de Serviços">
          <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
            <div>
              <div class="font-display font-bold text-base text-slate-900">Carrinho &amp; Agendamento</div>
              <div class="text-xs text-slate-500">Veículo: ${veh ? U.escapeHtml(veh.model + ' (' + U.categoryLabel(veh.category) + ')') : '—'}</div>
            </div>
            <button type="button" data-action="close-cart" class="touch-target flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900">${I.svg('x', 'w-5 h-5')}</button>
          </div>

          <div class="flex-1 overflow-y-auto p-4 space-y-4 bg-[#f8fafc]">
            ${!groups.length ? `
              <div class="py-14 text-center text-slate-500 text-sm space-y-2">
                <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">${I.svg('cart', 'w-6 h-6')}</div>
                <div class="font-semibold text-slate-700">Seu carrinho está vazio</div>
                <p class="text-xs max-w-xs mx-auto">Adicione serviços da mesma oficina ou combine oficinas diferentes para otimizar sua rota.</p>
              </div>` : `
              <div class="grid grid-cols-2 gap-2.5 bg-white p-3.5 rounded-2xl border border-slate-200/90 text-xs">
                <label class="font-semibold text-slate-600">Data desejada
                  <input type="date" id="cart-date-input" value="${U.escapeHtml(ctx.cartDate)}" class="mt-1 w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-900" />
                </label>
                <label class="font-semibold text-slate-600">Início (VRP)
                  <input type="time" id="cart-time-input" value="${U.escapeHtml(ctx.cartStartTime)}" class="mt-1 w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-900" />
                </label>
              </div>

              ${vrpBlock}

              <div class="space-y-3">
                ${groups.map((g) => {
                  let slots = [];
                  try { slots = IM.API.getProviderSlots(g.provider.id, ctx.cartDate, g.total_duration_minutes); } catch (e) {}
                  const selectedSlot = ctx.cartSelectedSlots[g.provider.id] || (slots.find((s) => s.livre) || {}).starts_at || '';

                  return `
                    <div class="rounded-2xl border border-slate-200/90 p-4 space-y-3 bg-white shadow-sm">
                      <div class="flex items-start justify-between gap-2">
                        <div>
                          <div class="font-display font-bold text-sm text-slate-900">${U.escapeHtml(g.provider.name)}</div>
                          <div class="text-[11px] text-slate-500">${g.items.length} serviço(s) • Duração total: ${U.formatDuration(g.total_duration_minutes)}</div>
                        </div>
                        <strong class="font-display text-sm text-blue-700">${U.formatBRL(g.total_price_cents)}</strong>
                      </div>
                      <div class="divide-y divide-slate-100">
                        ${g.items.map((it) => `
                          <div class="py-1.5 flex items-center justify-between gap-2 text-xs">
                            <span class="text-slate-700">${U.escapeHtml(it.title)} (${U.formatDuration(it.duration_minutes)})</span>
                            <div class="flex items-center gap-2">
                              <strong>${U.formatBRL(it.price_cents)}</strong>
                              <button type="button" data-action="remove-cart-item" data-pkg="${U.escapeHtml(it.package_id)}" class="text-rose-500 hover:text-rose-700 p-1">${I.svg('x', 'w-3.5 h-3.5')}</button>
                            </div>
                          </div>`).join('')}
                      </div>
                      <div>
                        <label class="block text-[11px] font-semibold text-slate-500 mb-1.5">Escolha o horário:</label>
                        ${slots.length ? `
                          <div class="flex flex-wrap gap-1.5">
                            ${slots.map((s) => `
                              <button type="button" data-action="pick-cart-slot" data-provider="${U.escapeHtml(g.provider.id)}" data-slot="${U.escapeHtml(s.starts_at)}" ${!s.livre ? 'disabled' : ''} class="px-2.5 py-1.5 rounded-xl text-xs font-bold border transition ${
                                !s.livre ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed' : (selectedSlot === s.starts_at ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400')
                              }">${s.label}</button>`).join('')}
                          </div>` : '<div class="text-xs text-rose-600 font-medium">Sem horários disponíveis nesta data.</div>'}
                      </div>
                      <button type="button" data-action="book-cart-group" data-provider="${U.escapeHtml(g.provider.id)}" class="w-full touch-target px-3 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">
                        Confirmar agendamento
                      </button>
                    </div>`;
                }).join('')}
              </div>`}
          </div>

          ${groups.length ? `
            <div class="p-4 border-t border-slate-200 bg-white flex items-center justify-between gap-3">
              <div>
                <div class="text-xs text-slate-500">Total fechado</div>
                <div class="font-display text-lg font-extrabold text-slate-900">${U.formatBRL(grandTotal)}</div>
              </div>
              <button type="button" data-action="clear-cart" class="touch-target px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold">Limpar</button>
            </div>` : ''}
        </aside>`;
    },

    // =========================================================================
    // 9. MODAIS (Sem stopPropagation — 100% compatível com delegação global)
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
            <div class="im-modal-panel max-w-lg" role="dialog" aria-modal="true" aria-labelledby="modal-title-catalog">
              <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
                <div>
                  <div id="modal-title-catalog" class="font-display font-bold text-base text-slate-900">${U.escapeHtml(prov.name)}</div>
                  <div class="text-xs text-slate-500">Catálogo completo para ${U.categoryLabel(cat)} • Monte seu combo</div>
                </div>
                <button type="button" data-action="close-modal" aria-label="Fechar janela" class="touch-target flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900">${I.svg('x', 'w-5 h-5')}</button>
              </div>
              <div class="im-modal-body p-4 space-y-2.5 bg-[#f8fafc]">
                ${pkgs.map((k) => {
                  const added = inCartIds.has(k.id);
                  return `
                    <div class="p-4 rounded-2xl bg-white border border-slate-200/90 flex items-center justify-between gap-3">
                      <div class="min-w-0">
                        <div class="font-bold text-sm text-slate-900">${U.escapeHtml(k.title)}</div>
                        <div class="text-xs text-slate-500 mt-0.5">${U.formatDuration(k.duration_minutes)} • ${U.escapeHtml(k.included_items.join(', '))}</div>
                        <div class="font-display font-extrabold text-blue-700 text-sm mt-1.5">${U.formatBRL(k.price_cents)}</div>
                      </div>
                      <button type="button" data-action="toggle-cart-pkg" data-provider="${U.escapeHtml(prov.id)}" data-pkg="${U.escapeHtml(k.id)}" class="touch-target px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1 ${
                        added ? 'bg-emerald-600 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'
                      }">${I.svg(added ? 'check' : 'plus', 'w-3.5 h-3.5')} ${added ? 'Adicionado' : 'Adicionar'}</button>
                    </div>`;
                }).join('')}
              </div>
              <div class="p-4 border-t border-slate-200 bg-white flex justify-end gap-2">
                <button type="button" data-action="close-modal" aria-label="Fechar janela" class="touch-target px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold">Continuar</button>
                <button type="button" data-action="close-modal-open-cart" class="touch-target px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold">Ir para o Carrinho →</button>
              </div>
            </div>
          </div>`;
      }

      if (ctx.modal.type === 'auth') {
        const customers = IM.DB.state.profiles.filter((p) => p.role === 'cliente');
        return `
          <div class="im-modal-backdrop" data-action="close-modal-backdrop">
            <div class="im-modal-panel max-w-md" role="dialog" aria-modal="true" aria-labelledby="modal-title-auth">
              <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
                <div id="modal-title-auth" class="font-display font-bold text-base text-slate-900">Conta, Login &amp; Cadastro (LGPD)</div>
                <button type="button" data-action="close-modal" aria-label="Fechar janela" class="touch-target flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100">${I.svg('x', 'w-5 h-5')}</button>
              </div>
              <div class="im-modal-body p-5 space-y-4">
                <div>
                  <div class="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Alternar conta cliente</div>
                  <div class="space-y-1.5">
                    ${customers.map((c) => `
                      <button type="button" data-action="switch-customer" data-id="${U.escapeHtml(c.id)}" class="w-full text-left px-3.5 py-2.5 rounded-xl border text-xs flex justify-between items-center transition ${
                        c.id === ctx.customerId ? 'bg-blue-50 border-blue-300 font-bold text-blue-900' : 'border-slate-200 hover:bg-slate-50'
                      }"><span>${U.escapeHtml(c.full_name)} (${U.escapeHtml(c.email)})</span><span>${c.id === ctx.customerId ? 'Ativa' : 'Entrar'}</span></button>`).join('')}
                  </div>
                </div>
                <form id="register-account-form" class="pt-4 border-t border-slate-100 space-y-2.5">
                  <div class="text-xs font-bold uppercase tracking-wider text-blue-700">Criar nova conta</div>
                  <input name="full_name" placeholder="Nome completo" required class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm" />
                  <input name="email" type="email" placeholder="E-mail" required class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm" />
                  <input name="phone" placeholder="Telefone (21) 9..." class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm" />
                  <select name="role" class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm">
                    <option value="cliente">Sou Motorista (Cliente)</option>
                    <option value="prestador">Sou Oficina / Mecânico</option>
                  </select>
                  <label class="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
                    <input type="checkbox" name="lgpd_accepted" required class="mt-0.5 rounded text-blue-600" />
                    <span>Aceito os Termos de Uso e a Política de Privacidade (LGPD), registrando data e hora do meu aceite.</span>
                  </label>
                  <button type="submit" class="w-full touch-target px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm">Criar conta</button>
                </form>
              </div>
            </div>
          </div>`;
      }

      if (ctx.modal.type === 'review') {
        return `
          <div class="im-modal-backdrop" data-action="close-modal-backdrop">
            <div class="im-modal-panel max-w-md" role="dialog" aria-modal="true" aria-labelledby="modal-title-review">
              <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
                <div id="modal-title-review" class="font-display font-bold text-base text-slate-900">Avaliar serviço concluído</div>
                <button type="button" data-action="close-modal" aria-label="Fechar janela" class="touch-target flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100">${I.svg('x', 'w-5 h-5')}</button>
              </div>
              <form id="review-form" class="im-modal-body p-5 space-y-3">
                <input type="hidden" name="ref_type" value="${U.escapeHtml(ctx.modal.refType)}" />
                <input type="hidden" name="ref_id" value="${U.escapeHtml(ctx.modal.refId)}" />
                <label class="block text-xs font-bold text-slate-700">Nota (1 a 5 estrelas)
                  <select name="rating" class="mt-1.5 w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm">
                    <option value="5">5 estrelas — Excelente</option>
                    <option value="4">4 estrelas — Muito bom</option>
                    <option value="3">3 estrelas — Regular</option>
                    <option value="2">2 estrelas — Ruim</option>
                    <option value="1">1 estrela — Péssimo</option>
                  </select>
                </label>
                <textarea name="comment" rows="3" placeholder="Comentário opcional sobre o atendimento..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm"></textarea>
                <button type="submit" class="w-full touch-target px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm">Enviar avaliação</button>
              </form>
            </div>
          </div>`;
      }

      if (ctx.modal.type === 'user') {
        const u = ctx.modal.userId ? findProfile(ctx.modal.userId) : null;
        return `
          <div class="im-modal-backdrop" data-action="close-modal-backdrop">
            <div class="im-modal-panel max-w-md" role="dialog" aria-modal="true" aria-labelledby="modal-title-user">
              <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
                <div id="modal-title-user" class="font-display font-bold text-base text-slate-900">${u ? 'Editar Usuário' : 'Novo Usuário'}</div>
                <button type="button" data-action="close-modal" aria-label="Fechar janela" class="touch-target flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100">${I.svg('x', 'w-5 h-5')}</button>
              </div>
              <form id="admin-user-form" class="im-modal-body p-5 space-y-3">
                <input type="hidden" name="id" value="${U.escapeHtml(u ? u.id : '')}" />
                <input name="full_name" value="${U.escapeHtml(u ? u.full_name : '')}" placeholder="Nome completo" required class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm" />
                <input name="email" type="email" value="${U.escapeHtml(u ? u.email : '')}" placeholder="E-mail" required class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm" />
                <input name="phone" value="${U.escapeHtml(u ? u.phone : '')}" placeholder="Telefone" class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm" />
                <select name="role" class="w-full touch-target px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 text-sm">
                  <option value="cliente" ${!u || u.role === 'cliente' ? 'selected' : ''}>Cliente</option>
                  <option value="prestador" ${u && u.role === 'prestador' ? 'selected' : ''}>Prestador</option>
                  <option value="admin" ${u && u.role === 'admin' ? 'selected' : ''}>Admin</option>
                </select>
                <button type="submit" class="w-full touch-target px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm">Salvar usuário</button>
              </form>
            </div>
          </div>`;
      }

      return '';
    },

    // =========================================================================
    // 10. MODO DISPLAY — ROTEIRO 60s (PRESENTER HUD NÃO-BLOQUEANTE)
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

      const rightOffsetCls = ctx.cartOpen ? 'right-2 sm:right-4 lg:right-[472px]' : 'right-2 sm:right-4';
      const bottomPosCls = (ctx.view === 'driver' || ctx.view === 'workshop' || ctx.view === 'mechanic')
        ? 'bottom-[68px] md:bottom-3'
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
                <button type="button" data-action="presenter-timer-toggle" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold">${ctx.presenterRunning ? '⏸' : '▶'}</button>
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
            <div class="h-1.5 bg-slate-800 w-full overflow-hidden">
              <div class="${barColor} h-full transition-all duration-300" data-presenter-bar style="width:${pct}%"></div>
            </div>

            <div class="p-3.5 space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <span class="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black uppercase shrink-0">Display 60s</span>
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

                <div class="flex items-center gap-1.5 shrink-0 ml-auto">
                  <span class="font-mono text-xs sm:text-sm font-black px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 ${clockColor}" data-presenter-clock>${mm}:${ss} / 01:00</span>
                  <button type="button" data-action="presenter-timer-toggle" class="px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                    ctx.presenterRunning ? 'bg-amber-500 text-slate-950' : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }">${ctx.presenterRunning ? 'Pausar' : 'Iniciar'}</button>
                  <button type="button" data-action="presenter-timer-reset" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold" title="Zerar">↻</button>
                  <button type="button" data-action="toggle-presenter-min" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold" title="Minimizar">▾</button>
                  <button type="button" data-action="close-presenter" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-600 text-slate-200 text-xs font-bold" title="Fechar">✕</button>
                </div>
              </div>

              <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-800">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2">
                    <span class="px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 text-[10px] font-bold">${U.escapeHtml(cur.timeRange)}</span>
                    <strong class="text-xs sm:text-sm text-white truncate">${U.escapeHtml(cur.title)}</strong>
                  </div>
                  <p class="text-[11px] sm:text-xs text-slate-300 mt-1 leading-relaxed">${U.escapeHtml(cur.cue)}</p>
                </div>

                <div class="flex items-center gap-2 shrink-0">
                  <button type="button" data-action="presenter-prev" ${curIdx === 0 ? 'disabled' : ''} class="touch-target px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 text-xs font-bold">◀ Anterior</button>
                  <button type="button" data-action="presenter-goto" data-idx="${curIdx}" class="touch-target px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-300 text-xs font-bold">Abrir Tela</button>
                  ${curIdx < steps.length - 1 ? `
                    <button type="button" data-action="presenter-next" class="touch-target px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold shadow-sm">Próximo (${curIdx + 2}/4) ▶</button>` : `
                    <button type="button" data-action="reset-demo" class="touch-target px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-sm">Resetar Demo</button>`}
                </div>
              </div>
            </div>
          </div>
        </section>`;
    }
  };

  IM.Views = Views;
})(window);

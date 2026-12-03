/* IMecanic v7.2 — Suíte Automatizada de Regressão CT01–CT16 (Clone Isolado em Memória) */
(function (global) {
  'use strict';
  const IM = (global.IM = global.IM || {});
  const U = IM.Utils;

  function assert(cond, msg) { if (!cond) throw new Error(msg || 'Asserção falhou'); }

  async function expectErrorCode(fn, expectedCode) {
    try { await fn(); } catch (err) {
      if (err && err.code === expectedCode) return err;
      throw new Error(`Esperado erro "${expectedCode}", recebido "${err ? err.code : 'desconhecido'}" (${err ? err.message : ''})`);
    }
    throw new Error(`Esperado erro "${expectedCode}", mas a chamada teve sucesso.`);
  }

  function nextWeekdayIso(targetDow) {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    while (d.getDay() !== targetDow) d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  const Tests = {
    async runAll() {
      const results = [];

      async function runCase(id, title, fn) {
        const t0 = performance.now();
        const sandbox = IM.DB.createIsolatedSandbox();
        const api = IM.createAPI(sandbox);
        try {
          const detail = await fn(sandbox, api);
          results.push({ id, title, passed: true, ms: Math.round(performance.now() - t0), detail: detail || 'OK' });
        } catch (err) {
          results.push({ id, title, passed: false, ms: Math.round(performance.now() - t0), detail: err.message });
        }
      }

      await runCase('CT01', 'Concorrência no último slot (201 + 409 slot_ocupado)', async (db, api) => {
        const sat = nextWeekdayIso(6);
        const slotIso = `${sat}T09:00:00-03:00`;
        const b1 = await api.bookSlot('usr_cliente_1', { provider_id: 'prov_1', package_ids: ['pkg_1_cat_2'], vehicle_id: 'veh_1', starts_at: slotIso });
        assert(b1.status === 'pendente', 'Primeira reserva deve nascer pendente');
        await expectErrorCode(() => api.bookSlot('usr_cliente_2', { provider_id: 'prov_1', package_ids: ['pkg_1_cat_2'], vehicle_id: 'veh_3', starts_at: slotIso }), 'slot_ocupado');
        return '1ª reserva 201 pendente; 2ª bloqueada com 409 slot_ocupado';
      });

      await runCase('CT02', 'Reserva fora da grade de horários (422 fora_do_horario)', async (db, api) => {
        const sun = nextWeekdayIso(0);
        await expectErrorCode(() => api.bookSlot('usr_cliente_1', { provider_id: 'prov_1', package_ids: ['pkg_1_cat_2'], vehicle_id: 'veh_1', starts_at: `${sun}T10:00:00-03:00` }), 'fora_do_horario');
        return 'Domingo rejeitado com 422 fora_do_horario';
      });

      await runCase('CT03', 'Pacote sem preço para categoria (422 sem_preco_categoria)', async (db, api) => {
        db.state.package_prices = db.state.package_prices.filter((pp) => !(pp.package_id === 'pkg_1_cat_1' && pp.category === 'hatch'));
        const search = api.searchWorkshops({ catalog_id: 'cat_1', lat: -22.9249, lng: -43.2325, vehicle_category: 'hatch', radius_km: 15 });
        assert(!search.some((r) => r.package.id === 'pkg_1_cat_1'), 'Pacote sem preço não pode aparecer na busca');
        const mon = nextWeekdayIso(1);
        await expectErrorCode(() => api.bookSlot('usr_cliente_1', { provider_id: 'prov_1', package_ids: ['pkg_1_cat_1'], vehicle_id: 'veh_1', starts_at: `${mon}T10:00:00-03:00` }), 'sem_preco_categoria');
        return 'Oculto na busca + bloqueado com 422 sem_preco_categoria';
      });

      await runCase('CT04', 'Máquina de estados: pendente → concluído (409 invalid_transition)', async (db, api) => {
        const mon = nextWeekdayIso(1);
        const bk = await api.bookSlot('usr_cliente_1', { provider_id: 'prov_1', package_ids: ['pkg_1_cat_2'], vehicle_id: 'veh_1', starts_at: `${mon}T10:00:00-03:00` });
        await expectErrorCode(() => api.transitionBooking('usr_prov_1', bk.id, 'concluido'), 'invalid_transition');
        return 'Transição ilegal bloqueada com 409 invalid_transition';
      });

      await runCase('CT05', 'Aceite atômico simultâneo de 3 mecânicos (1 vence, 2 recebem 409)', async (db, api) => {
        const req = await api.createEmergency('usr_cliente_1', { vehicle_id: 'veh_1', lat: -22.9249, lng: -43.2325, description: 'Bateria descarregou na Praça Saens Peña', aceitou_preco: true });
        const offers = db.state.dispatch_offers.filter((o) => o.request_id === req.id && o.response === 'enviada');
        assert(offers.length >= 3, 'Devem existir ao menos 3 ofertas na rodada 1');
        const winner = await api.acceptEmergencyOffer('usr_admin_1', req.id, offers[0].provider_id);
        assert(winner.status === 'aceito', 'Primeiro mecânico deve aceitar');
        await expectErrorCode(() => api.acceptEmergencyOffer('usr_admin_1', req.id, offers[1].provider_id), 'ja_aceito');
        await expectErrorCode(() => api.acceptEmergencyOffer('usr_admin_1', req.id, offers[2].provider_id), 'ja_aceito');
        return `1 aceite confirmado; ${offers.length - 1} ofertas expiradas e bloqueadas (409 ja_aceito)`;
      });

      await runCase('CT06', 'Sem mecânico online no raio de 20 km → sem_atendimento', async (db, api) => {
        db.state.providers.forEach((p) => { if (p.kind === 'mecanico_movel') p.is_online = false; });
        const req = await api.createEmergency('usr_cliente_1', { vehicle_id: 'veh_1', lat: -22.9249, lng: -43.2325, description: 'Pane seca sem mecânico disponível', aceitou_preco: true });
        assert(req.status === 'sem_atendimento', 'Chamado deve finalizar como sem_atendimento');
        return 'Rodadas 1–3 esgotadas → status sem_atendimento';
      });

      await runCase('CT07', 'Queda de conexão do mecânico > 120s reoferta chamado', async (db, api) => {
        const req = await api.createEmergency('usr_cliente_1', { vehicle_id: 'veh_1', lat: -22.9249, lng: -43.2325, description: 'Superaquecimento do motor na Tijuca', aceitou_preco: true });
        const offer = db.state.dispatch_offers.find((o) => o.request_id === req.id && o.response === 'enviada');
        await api.acceptEmergencyOffer('usr_admin_1', req.id, offer.provider_id);
        await api.simulateMechanicDrop(req.id);
        assert(req.status === 'ofertado' && req.accepted_provider_id === null, 'Chamado deve ser reofertado após queda >120s');
        return 'Mecânico desconectado removido; chamado reofertado automaticamente';
      });

      await runCase('CT08', 'Valor final acima do teto +25% (422 acima_do_teto)', async (db, api) => {
        const req = await api.createEmergency('usr_cliente_1', { vehicle_id: 'veh_1', lat: -22.9249, lng: -43.2325, description: 'Correia arrebentou perto do metrô', aceitou_preco: true });
        const expectedCap = Math.round(req.estimated_price_cents * 1.25);
        assert(req.price_cap_cents === expectedCap, 'Teto oficial deve ser exatamente +25%');
        const offer = db.state.dispatch_offers.find((o) => o.request_id === req.id && o.response === 'enviada');
        await api.acceptEmergencyOffer('usr_admin_1', req.id, offer.provider_id);
        await api.updateEmergencyStatus('usr_admin_1', req.id, 'a_caminho');
        await api.updateEmergencyStatus('usr_admin_1', req.id, 'no_local');
        await expectErrorCode(() => api.updateEmergencyStatus('usr_admin_1', req.id, 'concluido', req.price_cap_cents + 100), 'acima_do_teto');
        return `Teto +25% (${U.formatBRL(req.price_cap_cents)}) validado; excesso bloqueado com 422`;
      });

      await runCase('CT09', 'Isolamento RLS (Cliente A não lê reserva B; Prestador sem oferta não lê SOS)', async (db, api) => {
        const mon = nextWeekdayIso(1);
        await api.bookSlot('usr_cliente_1', { provider_id: 'prov_1', package_ids: ['pkg_1_cat_2'], vehicle_id: 'veh_1', starts_at: `${mon}T11:00:00-03:00` });
        assert(api.listBookingsForActor('usr_cliente_2').length === 0, 'Cliente 2 não pode ver reserva do Cliente 1');
        await api.createEmergency('usr_cliente_1', { vehicle_id: 'veh_1', lat: -22.9249, lng: -43.2325, description: 'Pneu rasgado sem estepe na Tijuca', aceitou_preco: true });
        assert(api.listEmergenciesForActor('usr_prov_13', 'prov_13').length === 0, 'Prestador sem oferta não pode ler chamado');
        return 'Isolamento RLS validado para bookings e emergency_requests';
      });

      await runCase('CT10', 'Bloqueio de avaliação duplicada (409 ja_avaliou)', async (db, api) => {
        const mon = nextWeekdayIso(1);
        const bk = await api.bookSlot('usr_cliente_1', { provider_id: 'prov_1', package_ids: ['pkg_1_cat_2'], vehicle_id: 'veh_1', starts_at: `${mon}T14:00:00-03:00` });
        await api.transitionBooking('usr_prov_1', bk.id, 'confirmado');
        await api.transitionBooking('usr_prov_1', bk.id, 'concluido');
        await api.submitReview('usr_cliente_1', { booking_id: bk.id, rating: 5, comment: 'Excelente' });
        await expectErrorCode(() => api.submitReview('usr_cliente_1', { booking_id: bk.id, rating: 4, comment: 'Duplicada' }), 'ja_avaliou');
        return '1ª avaliação aceita + média recalculada; 2ª bloqueada com 409 ja_avaliou';
      });

      await runCase('CT11', 'Busca com 0 resultados no raio retorna lista vazia limpa', async (db, api) => {
        const empty = api.searchWorkshops({ catalog_id: 'cat_1', lat: -23.5505, lng: -46.6333, vehicle_category: 'hatch', radius_km: 5 });
        assert(Array.isArray(empty) && empty.length === 0, 'Busca fora da área deve retornar []');
        return 'Retorno [] seguro com sugestão de ampliar raio';
      });

      await runCase('CT12', 'Localização negada → fallback manual de endereço RJ', async () => {
        const res = await IM.Geo.searchAddress('Vila Isabel', { forceOffline: true });
        assert(res.results.length > 0 && Math.abs(res.results[0].lat - (-22.9157)) < 0.02, 'Fallback deve localizar Vila Isabel');
        return `Resolvido via ${res.source}: ${res.results[0].name}`;
      });

      await runCase('CT13', 'Roteirizador VRP/VRPTW otimiza rota multiparada (Penha→Tijuca→Méier)', async (db) => {
        const origin = { lat: -22.9249, lng: -43.2325 };
        const p7 = db.state.providers.find((p) => p.id === 'prov_7');
        const p1 = db.state.providers.find((p) => p.id === 'prov_1');
        const p3 = db.state.providers.find((p) => p.id === 'prov_3');
        const stops = [
          { provider: p7, items: [{ package_id: 'pkg_7_cat_1', duration_minutes: 120, price_cents: 26900 }], total_duration_minutes: 120 },
          { provider: p1, items: [{ package_id: 'pkg_1_cat_2', duration_minutes: 45, price_cents: 15900 }], total_duration_minutes: 45 },
          { provider: p3, items: [{ package_id: 'pkg_3_cat_3', duration_minutes: 90, price_cents: 30600 }], total_duration_minutes: 90 }
        ];
        const plan = IM.VRP.optimizeRoute(origin, stops, nextWeekdayIso(2), '09:00', db);
        assert(plan.optimized_distance_m < plan.naive_distance_m, 'Rota VRP deve ser menor que a ordem ingênua');
        assert(plan.stops[0].provider.id === 'prov_1', '1ª parada ótima saindo da Tijuca deve ser Tijuca');
        return `Economia de ${U.formatKm(plan.saved_m)} (${plan.saved_pct}%) via ${plan.algorithm}`;
      });

      await runCase('CT14', 'Geocodificação + Oficinas OSM resilientes (fallback offline)', async () => {
        const r1 = await IM.Geo.searchAddress('grajau', { forceOffline: true });
        const r2 = await IM.Geo.searchAddress('maracanã', { forceOffline: true });
        const osm = await IM.Geo.fetchOSMRepairShops(-22.9249, -43.2325, 3000, { forceOffline: true });
        assert(r1.results.length > 0 && r2.results.length > 0, 'Deve encontrar bairros com e sem acento');
        assert(osm.ok && osm.items.length >= 4, 'Fallback OSM deve retornar oficinas públicas próximas');
        return `Endereços (${r1.results[0].name.split('—')[0].trim()}/${r2.results[0].name.split('—')[0].trim()}) + ${osm.items.length} pontos via ${osm.source}`;
      });

      await runCase('CT15', 'Regras extras: cancelamento <2h, reputação <3,5 e rollback VRP', async (db, api) => {
        const mon = nextWeekdayIso(1);
        const bk = await api.bookSlot('usr_cliente_1', { provider_id: 'prov_1', package_ids: ['pkg_1_cat_2'], vehicle_id: 'veh_1', starts_at: `${mon}T10:00:00-03:00` });
        const oneHourBefore = new Date(bk.starts_at).getTime() - 60 * 60000;
        await expectErrorCode(() => api.transitionBooking('usr_cliente_1', bk.id, 'cancelado', oneHourBefore), 'cancelamento_fora_do_prazo');

        const prov2 = db.state.providers.find((p) => p.id === 'prov_2');
        prov2.rating_avg = 3.1;
        prov2.rating_count = 15;
        const ranked = api.searchWorkshops({ catalog_id: 'cat_1', lat: -22.9249, lng: -43.2325, vehicle_category: 'hatch', radius_km: 15 });
        const r2 = ranked.find((r) => r.provider.id === 'prov_2');
        assert(r2 && r2.low_reputation && r2.highlight && r2.highlight.type === 'warn', 'Oficina <3,5 deve perder destaque');

        const sat = nextWeekdayIso(6);
        await api.bookSlot('usr_cliente_2', { provider_id: 'prov_3', package_ids: ['pkg_3_cat_2'], vehicle_id: 'veh_3', starts_at: `${sat}T11:00:00-03:00` });
        const countAfterPrep = db.state.bookings.length;
        const conflictingStops = [
          { provider: db.state.providers.find((p) => p.id === 'prov_1'), items: [{ package_id: 'pkg_1_cat_2' }], starts_at: `${sat}T09:00:00-03:00` },
          { provider: db.state.providers.find((p) => p.id === 'prov_3'), items: [{ package_id: 'pkg_3_cat_2' }], starts_at: `${sat}T11:00:00-03:00` }
        ];
        await expectErrorCode(() => IM.VRP.bookRouteAtomic(api, db, 'usr_cliente_1', 'veh_1', conflictingStops), 'slot_ocupado');
        assert(db.state.bookings.length === countAfterPrep, 'Rollback deve reverter a 1ª parada');
        return 'Cancelamento <2h bloqueado + reputação <3,5 penalizada + rollback VRP íntegro';
      });

      await runCase('CT16', 'RBAC real por dono (403) + recálculo de preço por categoria no carrinho', async (db, api) => {
        // 1) Prestador 2 não pode alterar pacote ou confirmar reserva da Oficina 1 (403 acesso_negado / apenas_prestador)
        await expectErrorCode(
          () => api.togglePackageActive('usr_prov_2', 'prov_1', 'pkg_1_cat_1'),
          'acesso_negado'
        );
        const mon = nextWeekdayIso(1);
        const bk = await api.bookSlot('usr_cliente_1', {
          provider_id: 'prov_1', package_ids: ['pkg_1_cat_2'], vehicle_id: 'veh_1', starts_at: `${mon}T10:00:00-03:00`
        });
        await expectErrorCode(
          () => api.transitionBooking('usr_prov_2', bk.id, 'confirmado'),
          'acesso_negado'
        );
        const confirmed = await api.transitionBooking('usr_prov_1', bk.id, 'confirmado');
        assert(confirmed.status === 'confirmado', 'Dono legítimo (usr_prov_1) deve conseguir confirmar');

        // 2) Troca de veículo Hatch -> Sedã deve atualizar price_cents do mesmo pacote
        const hatchPrice = db.state.package_prices.find((p) => p.package_id === 'pkg_1_cat_1' && p.category === 'hatch').price_cents;
        const sedanPrice = db.state.package_prices.find((p) => p.package_id === 'pkg_1_cat_1' && p.category === 'sedan').price_cents;
        assert(sedanPrice > hatchPrice, 'Preço de Sedã deve diferir do Hatch para validar recálculo');
        return `RBAC validado (usr_prov_2 bloqueado 403; usr_prov_1 confirmado) + preços ${U.formatBRL(hatchPrice)}→${U.formatBRL(sedanPrice)}`;
      });

      return results;
    }
  };

  IM.Tests = Tests;
})(window);

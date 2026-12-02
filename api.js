/* IMecanic v6.0 — APIService: Camada de Regras de Negócio, RBAC/RLS, Ranking, Reservas e Socorro */
(function (global) {
  'use strict';
  const IM = (global.IM = global.IM || {});
  const C = IM.Config;
  const U = IM.Utils;

  function apiErr(status, code, message) {
    const err = new Error(message || code);
    err.status = status;
    err.code = code;
    err.payload = { error: { code, message: message || code } };
    return err;
  }

  function createAPI(dbInstance) {
    const db = dbInstance || IM.DB;

    function S() { return db.state; }

    function logEvent(entity, entityId, fromStatus, toStatus, actorId) {
      S().status_events.push({
        id: S().status_events.length + 1,
        entity,
        entity_id: entityId,
        from_status: fromStatus || null,
        to_status: toStatus,
        actor_id: actorId || null,
        at: new Date().toISOString()
      });
    }

    function getActor(actorId) {
      const p = S().profiles.find((x) => x.id === actorId);
      if (!p) throw apiErr(401, 'nao_autenticado', 'Sessão de usuário não encontrada.');
      return p;
    }

    function assertRole(actorId, allowedRoles) {
      const actor = getActor(actorId);
      if (!allowedRoles.includes(actor.role)) {
        throw apiErr(403, 'acesso_negado', `Perfil "${actor.role}" não autorizado para esta ação.`);
      }
      return actor;
    }

    function ownsProvider(actorId, providerId) {
      const p = S().providers.find((x) => x.id === providerId);
      return Boolean(p && p.owner_id === actorId);
    }

    async function registerAccount({ full_name, email, phone, role, lgpd_accepted }) {
      if (!lgpd_accepted) {
        throw apiErr(422, 'lgpd_obrigatorio', 'É obrigatório aceitar os Termos e a Política de Privacidade (LGPD).');
      }
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw apiErr(422, 'email_invalido', 'Informe um e-mail válido.');
      }
      if (!full_name || full_name.trim().length < 2) {
        throw apiErr(422, 'nome_invalido', 'Informe seu nome completo.');
      }
      if (!['cliente', 'prestador'].includes(role)) {
        throw apiErr(422, 'perfil_invalido', 'Escolha um perfil válido (cliente ou prestador).');
      }
      const dup = S().profiles.find((p) => (p.email || '').toLowerCase() === cleanEmail);
      if (dup) throw apiErr(409, 'email_duplicado', 'Já existe uma conta cadastrada com este e-mail.');
      const nowIso = new Date().toISOString();
      const profile = {
        id: U.uid('usr'),
        role,
        full_name: full_name.trim(),
        email: cleanEmail,
        phone: String(phone || '').trim(),
        lgpd_consent_at: nowIso,
        created_at: nowIso
      };
      S().profiles.push(profile);
      await db.persist();
      return profile;
    }

    function loginByEmail(email) {
      const clean = String(email || '').trim().toLowerCase();
      const profile = S().profiles.find((p) => (p.email || '').toLowerCase() === clean);
      if (!profile) throw apiErr(401, 'credenciais_invalidas', 'E-mail não encontrado na base do MVP.');
      return profile;
    }

    function listVehicles(actorId) {
      const actor = getActor(actorId);
      if (actor.role === 'admin') return S().vehicles.slice();
      return S().vehicles.filter((v) => v.owner_id === actor.id);
    }

    async function saveVehicle(actorId, data) {
      const actor = assertRole(actorId, ['cliente', 'admin']);
      const ownerId = actor.role === 'admin' && data.owner_id ? data.owner_id : actor.id;
      const plate = U.normalizePlate(data.plate);
      if (!U.isValidPlate(plate)) {
        throw apiErr(422, 'placa_invalida', 'Placa inválida. Use formato ABC1D23 ou ABC1234.');
      }
      const year = parseInt(data.year, 10);
      if (isNaN(year) || year < 1980 || year > 2100) {
        throw apiErr(422, 'ano_invalido', 'Ano do veículo deve estar entre 1980 e 2100.');
      }
      if (!['hatch', 'sedan', 'suv', 'moto'].includes(data.category)) {
        throw apiErr(422, 'categoria_invalida', 'Categoria inválida.');
      }
      const dup = S().vehicles.find((v) => v.owner_id === ownerId && v.plate === plate && v.id !== data.id);
      if (dup) throw apiErr(409, 'placa_duplicada', 'Esta placa já está cadastrada na sua garagem.');

      if (data.id) {
        const idx = S().vehicles.findIndex((v) => v.id === data.id && (v.owner_id === ownerId || actor.role === 'admin'));
        if (idx < 0) throw apiErr(404, 'veiculo_nao_encontrado', 'Veículo não encontrado.');
        S().vehicles[idx] = {
          ...S().vehicles[idx],
          plate,
          make: String(data.make || '').trim(),
          model: String(data.model || '').trim(),
          year,
          category: data.category
        };
        await db.persist();
        return S().vehicles[idx];
      }
      const veh = {
        id: U.uid('veh'),
        owner_id: ownerId,
        plate,
        make: String(data.make || '').trim(),
        model: String(data.model || '').trim(),
        year,
        category: data.category
      };
      S().vehicles.push(veh);
      await db.persist();
      return veh;
    }

    async function deleteVehicle(actorId, vehicleId) {
      const actor = assertRole(actorId, ['cliente', 'admin']);
      const idx = S().vehicles.findIndex((v) => v.id === vehicleId && (v.owner_id === actor.id || actor.role === 'admin'));
      if (idx < 0) throw apiErr(404, 'veiculo_nao_encontrado', 'Veículo não encontrado.');
      S().vehicles.splice(idx, 1);
      await db.persist();
      return true;
    }

    function getProviderSlots(providerId, isoDate, durationMinutes) {
      const prov = S().providers.find((p) => p.id === providerId && !p.suspended);
      if (!prov) throw apiErr(404, 'prestador_nao_encontrado', 'Oficina não encontrada ou suspensa.');

      const dur = Math.max(15, Number(durationMinutes) || 60);
      const dateObj = new Date(isoDate + 'T12:00:00');
      const dow = dateObj.getDay();
      const rules = S().availability.filter((a) => a.provider_id === providerId && a.weekday === dow);
      if (!rules.length) return [];

      const activeBookings = S().bookings.filter(
        (b) => b.provider_id === providerId && ['pendente', 'confirmado'].includes(b.status)
      );

      const slots = [];
      rules.forEach((rule) => {
        const startMin = U.timeToMinutes(rule.start_time);
        const endMin = U.timeToMinutes(rule.end_time);
        const step = rule.slot_minutes || 60;

        for (let m = startMin; m + dur <= endMin; m += step) {
          const hhmm = U.minutesToTime(m);
          const startsAt = new Date(`${isoDate}T${hhmm}:00-03:00`);
          const endsAt = new Date(startsAt.getTime() + dur * 60000);

          let used = 0;
          activeBookings.forEach((b) => {
            const bs = new Date(b.starts_at).getTime();
            const be = new Date(b.ends_at).getTime();
            if (bs < endsAt.getTime() && be > startsAt.getTime()) used++;
          });

          slots.push({
            starts_at: startsAt.toISOString(),
            ends_at: endsAt.toISOString(),
            label: hhmm,
            end_label: U.minutesToTime(m + dur),
            used,
            capacity: rule.capacity,
            livre: used < rule.capacity
          });
        }
      });

      return slots;
    }

    function findNextFreeSlotInfo(providerId, durationMinutes) {
      const now = new Date();
      for (let offset = 0; offset <= 3; offset++) {
        const d = new Date(now.getTime() + offset * 86400000);
        const isoDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        let slots = [];
        try { slots = getProviderSlots(providerId, isoDate, durationMinutes); } catch (e) { return null; }
        for (let i = 0; i < slots.length; i++) {
          const s = slots[i];
          const sTime = new Date(s.starts_at).getTime();
          if (s.livre && sTime > now.getTime() + 15 * 60000) {
            const hoursAhead = Math.max(0, (sTime - now.getTime()) / 3600000);
            const dayTag = offset === 0 ? 'Hoje' : offset === 1 ? 'Amanhã' : U.weekdayName(d.getDay()).slice(0, 3);
            return { starts_at: s.starts_at, hours_ahead: hoursAhead, label: `${dayTag} ${s.label}` };
          }
        }
      }
      return null;
    }

    function rankCandidates(candidates, radiusMeters) {
      if (!candidates.length) return [];
      const W = C.RANK_WEIGHTS;
      const RADIUS_M = radiusMeters || C.DEFAULT_RADIUS_M;
      const HORIZON = C.SLOT_HORIZON_H;
      const PRIOR = C.BAYESIAN_PRIOR;

      const prices = candidates.map((c) => c.price_cents);
      const minP = Math.min.apply(null, prices);
      const maxP = Math.max.apply(null, prices);

      return candidates
        .map((c) => {
          const priceScore = maxP === minP ? 1 : 1 - (c.price_cents - minP) / (maxP - minP);
          const distScore = 1 - Math.min(c.distance_m, RADIUS_M) / RADIUS_M;
          const smoothRating =
            (c.provider.rating_count * c.provider.rating_avg + PRIOR.weight * PRIOR.avg) /
            (c.provider.rating_count + PRIOR.weight);
          const ratingScore = smoothRating / 5;
          const slotScore =
            c.next_slot_hours === null || c.next_slot_hours === undefined
              ? 0
              : 1 - Math.min(c.next_slot_hours, HORIZON) / HORIZON;

          const lowReputation =
            c.provider.rating_avg < C.REPUTATION_PENALTY_THRESHOLD &&
            c.provider.rating_count >= C.REPUTATION_PENALTY_MIN_REVIEWS;

          let total = W.price * priceScore + W.distance * distScore + W.rating * ratingScore + W.slot * slotScore;
          if (lowReputation) total = Math.max(0, total - C.REPUTATION_PENALTY_SCORE);

          return {
            ...c,
            low_reputation: lowReputation,
            score: Number(total.toFixed(4)),
            score_100: Math.round(total * 100),
            breakdown: {
              price: Math.round(priceScore * 100),
              distance: Math.round(distScore * 100),
              rating: Math.round(ratingScore * 100),
              slot: Math.round(slotScore * 100)
            }
          };
        })
        .sort((a, b) => b.score - a.score || a.distance_m - b.distance_m)
        .slice(0, 20);
    }

    function searchWorkshops({ catalog_id, lat, lng, vehicle_category, radius_km, sort_by }) {
      if (typeof lat !== 'number' || typeof lng !== 'number' || isNaN(lat) || isNaN(lng)) {
        throw apiErr(422, 'localizacao_invalida', 'Coordenadas de busca inválidas.');
      }
      const radiusM = (Number(radius_km) || 15) * 1000;
      const shops = S().providers.filter((p) => p.kind === 'oficina' && !p.suspended);

      const candidates = [];
      shops.forEach((shop) => {
        const distM = U.haversineMeters(lat, lng, shop.lat, shop.lng);
        if (distM > radiusM) return;

        const pkg = S().packages.find(
          (k) => k.provider_id === shop.id && k.active && (!catalog_id || k.catalog_id === catalog_id)
        );
        if (!pkg) return;

        const priceRow = S().package_prices.find(
          (pp) => pp.package_id === pkg.id && pp.category === vehicle_category
        );
        if (!priceRow || priceRow.price_cents <= 0) return;

        const allActiveCount = S().packages.filter((k) => {
          if (k.provider_id !== shop.id || !k.active) return false;
          return S().package_prices.some((pp) => pp.package_id === k.id && pp.category === vehicle_category);
        }).length;

        const nextSlot = findNextFreeSlotInfo(shop.id, pkg.duration_minutes);
        candidates.push({
          provider: shop,
          package: pkg,
          price_cents: priceRow.price_cents,
          distance_m: distM,
          eta_minutes: U.estimateEtaMinutes(distM),
          next_slot: nextSlot,
          next_slot_hours: nextSlot ? nextSlot.hours_ahead : null,
          total_packages_count: allActiveCount
        });
      });

      let ranked = rankCandidates(candidates, radiusM);

      if (ranked.length > 0) {
        const minPrice = Math.min.apply(null, ranked.map((r) => r.price_cents));
        const minDist = Math.min.apply(null, ranked.map((r) => r.distance_m));
        const bestEligible = ranked.find((r) => !r.low_reputation);

        ranked = ranked.map((r) => {
          let highlight = null;
          if (r.low_reputation) {
            highlight = { type: 'warn', label: 'Atenção: nota abaixo de 3,5' };
          } else if (bestEligible && r.provider.id === bestEligible.provider.id) {
            highlight = { type: 'best', label: '★ Melhor escolha' };
          } else if (r.price_cents === minPrice) {
            highlight = { type: 'price', label: '↓ Menor preço' };
          } else if (r.distance_m === minDist) {
            highlight = { type: 'dist', label: '◎ Mais próxima' };
          }
          return { ...r, highlight };
        });
      }

      if (sort_by === 'price') ranked.sort((a, b) => a.price_cents - b.price_cents || a.distance_m - b.distance_m);
      else if (sort_by === 'distance') ranked.sort((a, b) => a.distance_m - b.distance_m);
      else if (sort_by === 'rating') ranked.sort((a, b) => b.provider.rating_avg - a.provider.rating_avg);

      return ranked;
    }

    function getProviderCatalogForCategory(providerId, vehicleCategory) {
      const pkgs = S().packages.filter((k) => k.provider_id === providerId && k.active);
      return pkgs
        .map((k) => {
          const pp = S().package_prices.find((p) => p.package_id === k.id && p.category === vehicleCategory);
          if (!pp) return null;
          return { ...k, price_cents: pp.price_cents, category: vehicleCategory };
        })
        .filter(Boolean);
    }

    async function bookSlot(actorId, { provider_id, package_ids, vehicle_id, starts_at }) {
      const actor = assertRole(actorId, ['cliente', 'admin']);
      const veh = S().vehicles.find((v) => v.id === vehicle_id && (v.owner_id === actor.id || actor.role === 'admin'));
      if (!veh) throw apiErr(422, 'veiculo_invalido', 'Veículo não pertence ao cliente informado.');

      const prov = S().providers.find((p) => p.id === provider_id && !p.suspended);
      if (!prov) throw apiErr(404, 'prestador_indisponivel', 'Oficina indisponível ou suspensa.');

      const ids = Array.isArray(package_ids) ? package_ids : [package_ids];
      if (!ids.length) throw apiErr(422, 'pacote_obrigatorio', 'Selecione ao menos um pacote.');

      const items = [];
      let totalDuration = 0;
      let totalPrice = 0;

      ids.forEach((pid) => {
        const pk = S().packages.find((k) => k.id === pid && k.provider_id === prov.id && k.active);
        if (!pk) throw apiErr(422, 'pacote_indisponivel', 'Um dos pacotes selecionados está indisponível.');
        const pp = S().package_prices.find((x) => x.package_id === pk.id && x.category === veh.category);
        if (!pp || pp.price_cents <= 0) {
          throw apiErr(422, 'sem_preco_categoria', `Pacote "${pk.title}" sem preço cadastrado para categoria ${veh.category}.`);
        }
        items.push({ package_id: pk.id, title: pk.title, price_cents: pp.price_cents, duration_minutes: pk.duration_minutes });
        totalDuration += pk.duration_minutes;
        totalPrice += pp.price_cents;
      });

      const startDate = new Date(starts_at);
      if (isNaN(startDate.getTime())) throw apiErr(422, 'horario_invalido', 'Data/hora de início inválida.');
      const endDate = new Date(startDate.getTime() + totalDuration * 60000);

      const spStart = new Date(startDate.getTime() - 3 * 3600000);
      const spEnd = new Date(endDate.getTime() - 3 * 3600000);
      const dow = spStart.getUTCDay();
      const startMins = spStart.getUTCHours() * 60 + spStart.getUTCMinutes();
      const endMins = spEnd.getUTCHours() * 60 + spEnd.getUTCMinutes();
      const sameDay = spStart.getUTCDate() === spEnd.getUTCDate();

      const rule = S().availability.find(
        (a) =>
          a.provider_id === prov.id &&
          a.weekday === dow &&
          sameDay &&
          startMins >= U.timeToMinutes(a.start_time) &&
          endMins <= U.timeToMinutes(a.end_time)
      );
      if (!rule) throw apiErr(422, 'fora_do_horario', `Horário fora da disponibilidade de "${prov.name}".`);

      const overlapping = S().bookings.filter((b) => {
        if (b.provider_id !== prov.id) return false;
        if (!['pendente', 'confirmado'].includes(b.status)) return false;
        const bs = new Date(b.starts_at).getTime();
        const be = new Date(b.ends_at).getTime();
        return bs < endDate.getTime() && be > startDate.getTime();
      }).length;

      if (overlapping >= rule.capacity) {
        throw apiErr(409, 'slot_ocupado', `Este horário na oficina "${prov.name}" acabou de ser ocupado.`);
      }

      const nowIso = new Date().toISOString();
      const booking = {
        id: U.uid('bk'),
        customer_id: veh.owner_id,
        vehicle_id: veh.id,
        provider_id: prov.id,
        package_id: items[0].package_id,
        items,
        total_duration_minutes: totalDuration,
        price_cents: totalPrice,
        starts_at: startDate.toISOString(),
        ends_at: endDate.toISOString(),
        status: 'pendente',
        created_at: nowIso,
        updated_at: nowIso
      };

      S().bookings.push(booking);
      logEvent('booking', booking.id, null, 'pendente', actor.id);
      await db.persist();
      return booking;
    }

    async function transitionBooking(actorId, bookingId, toStatus, nowOverrideMs) {
      const actor = getActor(actorId);
      const bk = S().bookings.find((b) => b.id === bookingId);
      if (!bk) throw apiErr(404, 'reserva_nao_encontrada', 'Reserva não encontrada.');

      const isCustomer = bk.customer_id === actor.id;
      const isOwner = ownsProvider(actor.id, bk.provider_id);
      const isAdmin = actor.role === 'admin';
      if (!isCustomer && !isOwner && !isAdmin) throw apiErr(403, 'acesso_negado', 'Sem permissão para alterar esta reserva.');

      const allowed = C.BOOKING_TRANSITIONS[bk.status] || [];
      if (!allowed.includes(toStatus)) {
        throw apiErr(409, 'invalid_transition', `Transição ilegal de "${bk.status}" para "${toStatus}".`);
      }

      if (['confirmado', 'recusado', 'concluido', 'nao_compareceu'].includes(toStatus) && !isOwner && !isAdmin) {
        throw apiErr(403, 'apenas_prestador', 'Apenas a oficina responsável pode realizar esta ação.');
      }
      if (toStatus === 'cancelado') {
        if (!isCustomer && !isAdmin) throw apiErr(403, 'apenas_cliente', 'Apenas o cliente pode cancelar a reserva.');
        const nowMs = nowOverrideMs || Date.now();
        const diffHours = (new Date(bk.starts_at).getTime() - nowMs) / 3600000;
        if (diffHours < C.BOOKING_CANCEL_MIN_HOURS) {
          throw apiErr(409, 'cancelamento_fora_do_prazo', `Cancelamento permitido somente até ${C.BOOKING_CANCEL_MIN_HOURS}h antes do horário agendado.`);
        }
      }

      const prev = bk.status;
      bk.status = toStatus;
      bk.updated_at = new Date().toISOString();
      logEvent('booking', bk.id, prev, toStatus, actor.id);
      await db.persist();
      return bk;
    }

    function listBookingsForActor(actorId, providerIdFilter) {
      const actor = getActor(actorId);
      return S().bookings
        .filter((b) => {
          if (actor.role === 'admin') return !providerIdFilter || b.provider_id === providerIdFilter;
          if (actor.role === 'cliente') return b.customer_id === actor.id;
          if (actor.role === 'prestador') {
            if (providerIdFilter) return b.provider_id === providerIdFilter && ownsProvider(actor.id, b.provider_id);
            return ownsProvider(actor.id, b.provider_id);
          }
          return false;
        })
        .slice()
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    function getOnlineMechanics(nowMs) {
      const refMs = nowMs || Date.now();
      return S().providers.filter((p) => {
        if (p.kind !== 'mecanico_movel' || p.suspended || !p.is_online) return false;
        if (!p.last_seen_at) return false;
        const ageSec = (refMs - new Date(p.last_seen_at).getTime()) / 1000;
        return ageSec <= C.MECHANIC_PRESENCE_TIMEOUT_SEC;
      });
    }

    function estimateEmergencyPrice(lat, lng, nowMs) {
      const online = getOnlineMechanics(nowMs);
      const activeRequests = S().emergency_requests.filter((r) =>
        ['aberto', 'ofertado', 'aceito', 'a_caminho', 'no_local'].includes(r.status)
      ).length;

      let minDistM = 5000;
      let nearestMechanic = null;
      if (online.length > 0) {
        const sorted = online
          .map((m) => ({ m, dist: U.haversineMeters(lat, lng, m.lat, m.lng) }))
          .sort((a, b) => a.dist - b.dist);
        minDistM = sorted[0].dist;
        nearestMechanic = sorted[0].m;
      }

      const dKmCeil = Math.max(1, Math.ceil(minDistM / 1000));
      const rawMult = 1 + 0.1 * (activeRequests / Math.max(1, online.length));
      const multiplier = Math.min(C.PRICE_MULTIPLIER_MAX, Number(rawMult.toFixed(2)));
      const baseCents = C.PRICE_DIAGNOSTIC_CENTS + C.PRICE_PER_KM_CENTS * dKmCeil;
      const estimatedCents = Math.round(baseCents * multiplier);
      const capCents = Math.round(estimatedCents * C.PRICE_CAP_MULTIPLIER);

      return {
        online_count: online.length,
        active_requests: activeRequests,
        nearest_mechanic: nearestMechanic,
        nearest_distance_m: online.length ? minDistM : null,
        distance_km_billed: dKmCeil,
        eta_minutes: U.estimateEtaMinutes(minDistM),
        diagnostic_cents: C.PRICE_DIAGNOSTIC_CENTS,
        per_km_cents: C.PRICE_PER_KM_CENTS,
        multiplier,
        estimated_price_cents: estimatedCents,
        price_cap_cents: capCents
      };
    }

    function isMechanicBusy(providerId) {
      return S().emergency_requests.some(
        (r) => r.accepted_provider_id === providerId && ['aceito', 'a_caminho', 'no_local'].includes(r.status)
      );
    }

    function dispatchRoundForRequest(req, nowMs) {
      const refMs = nowMs || Date.now();
      const nextRound = (req.round || 0) + 1;
      if (nextRound > C.DISPATCH_RADII_KM.length) {
        const prev = req.status;
        req.status = 'sem_atendimento';
        logEvent('emergency', req.id, prev, 'sem_atendimento', null);
        return { status: 'sem_atendimento', offers_sent: 0 };
      }

      const radiusKm = C.DISPATCH_RADII_KM[nextRound - 1];
      const radiusM = radiusKm * 1000;
      const prevOfferedIds = new Set(
        S().dispatch_offers.filter((o) => o.request_id === req.id).map((o) => o.provider_id)
      );

      const eligible = getOnlineMechanics(refMs)
        .filter((m) => !isMechanicBusy(m.id) && !prevOfferedIds.has(m.id))
        .map((m) => ({ m, dist: U.haversineMeters(req.lat, req.lng, m.lat, m.lng) }))
        .filter((x) => x.dist <= radiusM)
        .sort((a, b) => a.dist - b.dist || b.m.rating_avg - a.m.rating_avg)
        .slice(0, C.DISPATCH_MAX_OFFERS_PER_ROUND);

      req.round = nextRound;
      req.radius_km = radiusKm;

      if (!eligible.length) {
        if (nextRound < C.DISPATCH_RADII_KM.length) return dispatchRoundForRequest(req, refMs);
        const prev = req.status;
        req.status = 'sem_atendimento';
        logEvent('emergency', req.id, prev, 'sem_atendimento', null);
        return { status: 'sem_atendimento', offers_sent: 0 };
      }

      const sentAt = new Date(refMs).toISOString();
      const expiresAt = new Date(refMs + C.DISPATCH_OFFER_TTL_SECONDS * 1000).toISOString();
      eligible.forEach((item) => {
        S().dispatch_offers.push({
          id: U.uid('off'),
          request_id: req.id,
          round: nextRound,
          provider_id: item.m.id,
          distance_m: item.dist,
          eta_minutes: U.estimateEtaMinutes(item.dist),
          response: 'enviada',
          sent_at: sentAt,
          expires_at: expiresAt,
          responded_at: null
        });
      });

      const prev = req.status;
      req.status = 'ofertado';
      logEvent('emergency', req.id, prev, 'ofertado', null);
      return { status: 'ofertado', offers_sent: eligible.length, round: nextRound, radius_km: radiusKm };
    }

    async function createEmergency(actorId, { vehicle_id, lat, lng, address_label, description, aceitou_preco }) {
      const actor = assertRole(actorId, ['cliente', 'admin']);
      if (!aceitou_preco) throw apiErr(422, 'preco_nao_aceito', 'Confirme o aceite da estimativa e do teto garantido (+25%).');
      const desc = String(description || '').trim();
      if (desc.length < 5 || desc.length > 500) throw apiErr(422, 'descricao_invalida', 'Descreva o problema entre 5 e 500 caracteres.');
      const veh = S().vehicles.find((v) => v.id === vehicle_id && (v.owner_id === actor.id || actor.role === 'admin'));
      if (!veh) throw apiErr(422, 'veiculo_invalido', 'Selecione um veículo válido da sua garagem.');

      const openExisting = S().emergency_requests.find(
        (r) => r.customer_id === veh.owner_id && ['aberto', 'ofertado', 'aceito', 'a_caminho', 'no_local'].includes(r.status)
      );
      if (openExisting) throw apiErr(409, 'chamado_aberto_existente', 'Você já possui um chamado de socorro em andamento.');

      const est = estimateEmergencyPrice(lat, lng);
      const nowIso = new Date().toISOString();
      const req = {
        id: U.uid('emg'),
        customer_id: veh.owner_id,
        vehicle_id: veh.id,
        lat,
        lng,
        address_label: address_label || 'Localização selecionada no mapa',
        location_hidden_after_done: false,
        description: desc,
        status: 'aberto',
        round: 0,
        radius_km: C.DISPATCH_RADII_KM[0],
        estimated_price_cents: est.estimated_price_cents,
        multiplier: est.multiplier,
        price_cap_cents: est.price_cap_cents,
        final_price_cents: null,
        cancel_fee_cents: 0,
        accepted_provider_id: null,
        eta_minutes: est.eta_minutes,
        created_at: nowIso,
        accepted_at: null,
        completed_at: null
      };

      S().emergency_requests.push(req);
      logEvent('emergency', req.id, null, 'aberto', actor.id);
      dispatchRoundForRequest(req);
      await db.persist();
      return req;
    }

    async function tickDispatch(nowOverrideMs) {
      const nowMs = nowOverrideMs || Date.now();
      let changed = false;

      S().emergency_requests.forEach((req) => {
        if (['aceito', 'a_caminho'].includes(req.status) && req.accepted_provider_id) {
          const mech = S().providers.find((p) => p.id === req.accepted_provider_id);
          if (mech && mech.last_seen_at) {
            const ageSec = (nowMs - new Date(mech.last_seen_at).getTime()) / 1000;
            if (ageSec > C.MECHANIC_PRESENCE_TIMEOUT_SEC) {
              const prev = req.status;
              req.status = 'aberto';
              req.accepted_provider_id = null;
              req.accepted_at = null;
              logEvent('emergency', req.id, prev, 'aberto', null);
              dispatchRoundForRequest(req, nowMs);
              changed = true;
            }
          }
        }
      });

      S().dispatch_offers.forEach((off) => {
        if (off.response === 'enviada' && new Date(off.expires_at).getTime() <= nowMs) {
          off.response = 'expirada';
          off.responded_at = new Date(nowMs).toISOString();
          changed = true;
        }
      });

      S().emergency_requests.forEach((req) => {
        if (req.status !== 'ofertado') return;
        const roundOffers = S().dispatch_offers.filter((o) => o.request_id === req.id && o.round === req.round);
        const stillOpen = roundOffers.some((o) => o.response === 'enviada');
        if (!stillOpen) {
          const prev = req.status;
          req.status = 'aberto';
          logEvent('emergency', req.id, prev, 'aberto', null);
          dispatchRoundForRequest(req, nowMs);
          changed = true;
        }
      });

      if (changed) await db.persist();
      return changed;
    }

    async function forceAdvanceRound(requestId) {
      const req = S().emergency_requests.find((r) => r.id === requestId && r.status === 'ofertado');
      if (!req) return false;
      const futureMs = Date.now() + (C.DISPATCH_OFFER_TTL_SECONDS + 2) * 1000;
      S().dispatch_offers.forEach((o) => {
        if (o.request_id === req.id && o.round === req.round && o.response === 'enviada') {
          o.expires_at = new Date(Date.now() - 1000).toISOString();
        }
      });
      await tickDispatch(futureMs);
      return true;
    }

    async function acceptEmergencyOffer(actorId, requestId, providerId, nowOverrideMs) {
      const actor = assertRole(actorId, ['prestador', 'admin']);
      if (actor.role !== 'admin' && !ownsProvider(actor.id, providerId)) {
        throw apiErr(403, 'acesso_negado', 'Este perfil não controla o mecânico informado.');
      }

      const nowMs = nowOverrideMs || Date.now();
      const req = S().emergency_requests.find((r) => r.id === requestId);
      if (!req) throw apiErr(404, 'chamado_nao_encontrado', 'Chamado não encontrado.');
      if (req.status !== 'ofertado') throw apiErr(409, 'ja_aceito', 'Este chamado já foi aceito por outro mecânico ou não está mais aberto.');

      const offer = S().dispatch_offers.find(
        (o) => o.request_id === requestId && o.provider_id === providerId && o.response === 'enviada'
      );
      if (!offer) throw apiErr(410, 'oferta_expirada', 'Não há oferta ativa para este mecânico.');
      if (new Date(offer.expires_at).getTime() <= nowMs) {
        offer.response = 'expirada';
        await db.persist();
        throw apiErr(410, 'oferta_expirada', 'O tempo de 60 segundos desta oferta expirou.');
      }

      const nowIso = new Date(nowMs).toISOString();
      req.status = 'aceito';
      req.accepted_provider_id = providerId;
      req.accepted_at = nowIso;
      req.eta_minutes = offer.eta_minutes;

      offer.response = 'aceita';
      offer.responded_at = nowIso;

      S().dispatch_offers.forEach((o) => {
        if (o.request_id === requestId && o.id !== offer.id && o.response === 'enviada') {
          o.response = 'expirada';
          o.responded_at = nowIso;
        }
      });

      logEvent('emergency', req.id, 'ofertado', 'aceito', actor.id);
      await db.persist();
      return req;
    }

    async function declineEmergencyOffer(actorId, requestId, providerId) {
      const actor = assertRole(actorId, ['prestador', 'admin']);
      if (actor.role !== 'admin' && !ownsProvider(actor.id, providerId)) {
        throw apiErr(403, 'acesso_negado', 'Sem permissão para recusar esta oferta.');
      }
      const offer = S().dispatch_offers.find(
        (o) => o.request_id === requestId && o.provider_id === providerId && o.response === 'enviada'
      );
      if (!offer) throw apiErr(410, 'oferta_expirada', 'Oferta já expirada ou respondida.');
      offer.response = 'recusada';
      offer.responded_at = new Date().toISOString();
      await db.persist();
      await tickDispatch();
      return true;
    }

    async function updateEmergencyStatus(actorId, requestId, toStatus, finalPriceCents) {
      const actor = assertRole(actorId, ['prestador', 'admin']);
      const req = S().emergency_requests.find((r) => r.id === requestId);
      if (!req) throw apiErr(404, 'chamado_nao_encontrado', 'Chamado não encontrado.');
      if (actor.role !== 'admin' && !ownsProvider(actor.id, req.accepted_provider_id)) {
        throw apiErr(403, 'acesso_negado', 'Apenas o mecânico aceito pode atualizar o status.');
      }
      const allowed = C.EMERGENCY_TRANSITIONS[req.status] || [];
      if (!allowed.includes(toStatus)) {
        throw apiErr(409, 'invalid_transition', `Transição ilegal de "${req.status}" para "${toStatus}".`);
      }

      if (toStatus === 'concluido') {
        const finalCents = Number(finalPriceCents);
        if (isNaN(finalCents) || finalCents <= 0) throw apiErr(422, 'valor_invalido', 'Informe o valor final válido.');
        if (finalCents > req.price_cap_cents) {
          throw apiErr(422, 'acima_do_teto', `Valor final (${U.formatBRL(finalCents)}) ultrapassa o teto garantido (${U.formatBRL(req.price_cap_cents)}).`);
        }
        req.final_price_cents = finalCents;
        req.completed_at = new Date().toISOString();
        req.location_hidden_after_done = true;
      }

      const prev = req.status;
      req.status = toStatus;
      logEvent('emergency', req.id, prev, toStatus, actor.id);
      await db.persist();
      return req;
    }

    async function cancelEmergency(actorId, requestId) {
      const actor = getActor(actorId);
      const req = S().emergency_requests.find((r) => r.id === requestId);
      if (!req) throw apiErr(404, 'chamado_nao_encontrado', 'Chamado não encontrado.');
      if (req.customer_id !== actor.id && actor.role !== 'admin') throw apiErr(403, 'acesso_negado', 'Apenas o solicitante pode cancelar este chamado.');
      const allowed = C.EMERGENCY_TRANSITIONS[req.status] || [];
      if (!allowed.includes('cancelado')) throw apiErr(409, 'invalid_transition', `Não é possível cancelar chamado no status "${req.status}".`);

      const prev = req.status;
      if (prev === 'aceito') req.cancel_fee_cents = C.CANCEL_AFTER_ACCEPT_FEE_CENTS;
      req.status = 'cancelado';
      S().dispatch_offers.forEach((o) => { if (o.request_id === req.id && o.response === 'enviada') o.response = 'expirada'; });
      logEvent('emergency', req.id, prev, 'cancelado', actor.id);
      await db.persist();
      return req;
    }

    async function setMechanicOnline(actorId, providerId, isOnline, lat, lng) {
      const actor = assertRole(actorId, ['prestador', 'admin']);
      if (actor.role !== 'admin' && !ownsProvider(actor.id, providerId)) throw apiErr(403, 'acesso_negado', 'Sem permissão.');
      const prov = S().providers.find((p) => p.id === providerId && p.kind === 'mecanico_movel');
      if (!prov) throw apiErr(404, 'prestador_nao_encontrado', 'Mecânico móvel não encontrado.');
      prov.is_online = Boolean(isOnline);
      prov.last_seen_at = prov.is_online ? new Date().toISOString() : null;
      if (typeof lat === 'number' && typeof lng === 'number') { prov.lat = lat; prov.lng = lng; }
      await db.persist();
      return prov;
    }

    async function heartbeatOnlineMechanics() {
      const nowIso = new Date().toISOString();
      let touched = false;
      S().providers.forEach((p) => {
        if (p.kind === 'mecanico_movel' && p.is_online && !p.suspended) { p.last_seen_at = nowIso; touched = true; }
      });
      if (touched) await db.persist(false);
    }

    async function simulateMechanicDrop(requestId) {
      const req = S().emergency_requests.find((r) => r.id === requestId && ['aceito', 'a_caminho'].includes(r.status));
      if (!req || !req.accepted_provider_id) return false;
      const mech = S().providers.find((p) => p.id === req.accepted_provider_id);
      if (mech) mech.last_seen_at = new Date(Date.now() - 180000).toISOString();
      await tickDispatch(Date.now());
      return true;
    }

    function listEmergenciesForActor(actorId, providerIdFilter) {
      const actor = getActor(actorId);
      return S().emergency_requests
        .filter((r) => {
          if (actor.role === 'admin') return true;
          if (actor.role === 'cliente') return r.customer_id === actor.id;
          if (actor.role === 'prestador') {
            const checkPid = (pid) => (!providerIdFilter || pid === providerIdFilter) && ownsProvider(actor.id, pid);
            if (r.accepted_provider_id && checkPid(r.accepted_provider_id)) return true;
            return S().dispatch_offers.some((o) => o.request_id === r.id && o.response === 'enviada' && checkPid(o.provider_id));
          }
          return false;
        })
        .map((r) => {
          if (actor.role === 'prestador' && r.location_hidden_after_done) {
            return { ...r, lat: null, lng: null, address_label: 'Localização ocultada pós-conclusão (LGPD)' };
          }
          return r;
        })
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    async function submitReview(actorId, { booking_id, request_id, target_provider_id, rating, comment }) {
      const actor = getActor(actorId);
      const rNum = parseInt(rating, 10);
      if (isNaN(rNum) || rNum < 1 || rNum > 5) throw apiErr(422, 'nota_invalida', 'A nota deve estar entre 1 e 5 estrelas.');
      if ((booking_id && request_id) || (!booking_id && !request_id)) throw apiErr(422, 'referencia_invalida', 'Informe booking_id OU request_id.');

      if (booking_id) {
        const bk = S().bookings.find((b) => b.id === booking_id);
        if (!bk || bk.status !== 'concluido') throw apiErr(422, 'servico_nao_concluido', 'Só é possível avaliar após o serviço concluído.');
        if (S().reviews.some((rev) => rev.author_id === actor.id && rev.booking_id === booking_id)) throw apiErr(409, 'ja_avaliou', 'Você já avaliou este agendamento.');
        target_provider_id = target_provider_id || bk.provider_id;
      } else {
        const emg = S().emergency_requests.find((e) => e.id === request_id);
        if (!emg || emg.status !== 'concluido') throw apiErr(422, 'servico_nao_concluido', 'Só é possível avaliar após o socorro concluído.');
        if (S().reviews.some((rev) => rev.author_id === actor.id && rev.request_id === request_id)) throw apiErr(409, 'ja_avaliou', 'Você já avaliou este chamado.');
        target_provider_id = target_provider_id || emg.accepted_provider_id;
      }

      const review = {
        id: U.uid('rev'),
        booking_id: booking_id || null,
        request_id: request_id || null,
        author_id: actor.id,
        target_provider_id,
        rating: rNum,
        comment: String(comment || '').trim(),
        created_at: new Date().toISOString()
      };
      S().reviews.push(review);

      const prov = S().providers.find((p) => p.id === target_provider_id);
      if (prov) {
        const totalSum = prov.rating_avg * prov.rating_count + rNum;
        prov.rating_count += 1;
        prov.rating_avg = Number((totalSum / prov.rating_count).toFixed(1));
      }
      await db.persist();
      return review;
    }

    async function saveProvider(actorId, data) {
      const actor = assertRole(actorId, ['prestador', 'admin']);
      if (!data.confirmou_responsavel && actor.role !== 'admin') {
        throw apiErr(422, 'confirmacao_obrigatoria', 'Marque "Sou o responsável pelo estabelecimento" para salvar.');
      }
      if (!data.name || data.name.trim().length < 2) throw apiErr(422, 'nome_invalido', 'Informe o nome do estabelecimento ou profissional.');
      if (data.google_place_id) {
        const dupPlace = S().providers.find((p) => p.google_place_id === data.google_place_id && p.id !== data.id);
        if (dupPlace) throw apiErr(409, 'place_ja_cadastrado', 'Este estabelecimento (Place ID) já está cadastrado.');
      }

      if (data.id) {
        const idx = S().providers.findIndex((p) => p.id === data.id);
        if (idx < 0) throw apiErr(404, 'prestador_nao_encontrado', 'Prestador não encontrado.');
        if (actor.role !== 'admin' && S().providers[idx].owner_id !== actor.id) throw apiErr(403, 'acesso_negado', 'Sem permissão.');
        S().providers[idx] = {
          ...S().providers[idx],
          kind: data.kind || S().providers[idx].kind,
          name: data.name.trim(),
          address: String(data.address || '').trim(),
          phone: String(data.phone || '').trim(),
          lat: Number(data.lat),
          lng: Number(data.lng),
          google_place_id: data.google_place_id || S().providers[idx].google_place_id,
          google_rating: data.google_rating ? Number(data.google_rating) : S().providers[idx].google_rating
        };
        await db.persist();
        return S().providers[idx];
      }

      const nowIso = new Date().toISOString();
      const newProv = {
        id: U.uid('prov'),
        owner_id: data.owner_id || actor.id,
        kind: data.kind === 'mecanico_movel' ? 'mecanico_movel' : 'oficina',
        name: data.name.trim(),
        address: String(data.address || 'Rio de Janeiro, RJ').trim(),
        lat: Number(data.lat) || C.DEFAULT_DRIVER_POS.lat,
        lng: Number(data.lng) || C.DEFAULT_DRIVER_POS.lng,
        phone: String(data.phone || '').trim(),
        opening_hours: { seg_sex: data.hours || '08:00-18:00' },
        google_place_id: data.google_place_id || null,
        google_rating: data.google_rating ? Number(data.google_rating) : 4.7,
        verified: actor.role === 'admin',
        suspended: false,
        is_online: data.kind === 'mecanico_movel',
        last_seen_at: data.kind === 'mecanico_movel' ? nowIso : null,
        rating_avg: 0,
        rating_count: 0,
        created_at: nowIso
      };
      S().providers.push(newProv);

      if (newProv.kind === 'oficina') {
        for (let d = 1; d <= 5; d++) {
          S().availability.push({
            id: U.uid('av'), provider_id: newProv.id, weekday: d,
            start_time: '08:00', end_time: '18:00', slot_minutes: 60, capacity: 2
          });
        }
      }
      await db.persist();
      return newProv;
    }

    async function savePackage(actorId, providerId, data) {
      const actor = assertRole(actorId, ['prestador', 'admin']);
      if (actor.role !== 'admin' && !ownsProvider(actor.id, providerId)) throw apiErr(403, 'acesso_negado', 'Sem permissão.');
      if (!data.title || data.title.trim().length < 2) throw apiErr(422, 'titulo_invalido', 'Informe o título do pacote.');
      const dur = parseInt(data.duration_minutes, 10);
      if (isNaN(dur) || dur < 15 || dur > 600) throw apiErr(422, 'duracao_invalida', 'Duração deve estar entre 15 e 600 minutos.');
      const validPrices = Object.entries(data.prices || {}).filter(([, cents]) => Number(cents) > 0);
      if (!validPrices.length) throw apiErr(422, 'preco_invalido', 'Informe ao menos um preço maior que zero.');

      let pkg;
      if (data.id) {
        pkg = S().packages.find((k) => k.id === data.id && k.provider_id === providerId);
        if (!pkg) throw apiErr(404, 'pacote_nao_encontrado', 'Pacote não encontrado.');
        pkg.catalog_id = data.catalog_id || pkg.catalog_id;
        pkg.title = data.title.trim();
        pkg.included_items = Array.isArray(data.included_items) ? data.included_items : [];
        pkg.duration_minutes = dur;
        pkg.warranty_days = Math.max(0, parseInt(data.warranty_days, 10) || 0);
        pkg.active = data.active !== undefined ? Boolean(data.active) : pkg.active;
      } else {
        pkg = {
          id: U.uid('pkg'),
          provider_id: providerId,
          catalog_id: data.catalog_id || 'cat_1',
          title: data.title.trim(),
          included_items: Array.isArray(data.included_items) ? data.included_items : [],
          duration_minutes: dur,
          warranty_days: Math.max(0, parseInt(data.warranty_days, 10) || 0),
          active: true
        };
        S().packages.push(pkg);
      }

      S().package_prices = S().package_prices.filter((pp) => pp.package_id !== pkg.id);
      validPrices.forEach(([category, cents]) => {
        S().package_prices.push({ package_id: pkg.id, category, price_cents: Math.round(Number(cents)) });
      });
      await db.persist();
      return pkg;
    }

    async function togglePackageActive(actorId, providerId, packageId) {
      const actor = assertRole(actorId, ['prestador', 'admin']);
      if (actor.role !== 'admin' && !ownsProvider(actor.id, providerId)) throw apiErr(403, 'acesso_negado', 'Sem permissão.');
      const pkg = S().packages.find((k) => k.id === packageId && k.provider_id === providerId);
      if (!pkg) throw apiErr(404, 'pacote_nao_encontrado', 'Pacote não encontrado.');
      pkg.active = !pkg.active;
      await db.persist();
      return pkg;
    }

    async function saveAvailability(actorId, providerId, data) {
      const actor = assertRole(actorId, ['prestador', 'admin']);
      if (actor.role !== 'admin' && !ownsProvider(actor.id, providerId)) throw apiErr(403, 'acesso_negado', 'Sem permissão.');
      const wd = parseInt(data.weekday, 10);
      if (isNaN(wd) || wd < 0 || wd > 6) throw apiErr(422, 'dia_invalido', 'Dia da semana inválido.');
      if (U.timeToMinutes(data.end_time) <= U.timeToMinutes(data.start_time)) {
        throw apiErr(422, 'horario_invalido', 'Horário de término deve ser maior que o de início.');
      }
      const cap = parseInt(data.capacity, 10);
      if (isNaN(cap) || cap < 1) throw apiErr(422, 'capacidade_invalida', 'Capacidade mínima é 1 vaga.');

      const existing = S().availability.find((a) => a.provider_id === providerId && a.weekday === wd);
      if (existing) {
        existing.start_time = data.start_time;
        existing.end_time = data.end_time;
        existing.slot_minutes = parseInt(data.slot_minutes, 10) || 60;
        existing.capacity = cap;
      } else {
        S().availability.push({
          id: U.uid('av'), provider_id: providerId, weekday: wd,
          start_time: data.start_time, end_time: data.end_time,
          slot_minutes: parseInt(data.slot_minutes, 10) || 60, capacity: cap
        });
      }
      await db.persist();
      return true;
    }

    async function deleteAvailability(actorId, providerId, availId) {
      const actor = assertRole(actorId, ['prestador', 'admin']);
      if (actor.role !== 'admin' && !ownsProvider(actor.id, providerId)) throw apiErr(403, 'acesso_negado', 'Sem permissão.');
      S().availability = S().availability.filter((a) => !(a.id === availId && a.provider_id === providerId));
      await db.persist();
      return true;
    }

    async function adminSetProviderFlags(actorId, providerId, flags) {
      assertRole(actorId, ['admin']);
      const prov = S().providers.find((p) => p.id === providerId);
      if (!prov) throw apiErr(404, 'prestador_nao_encontrado', 'Prestador não encontrado.');
      if (flags.verified !== undefined) prov.verified = Boolean(flags.verified);
      if (flags.suspended !== undefined) prov.suspended = Boolean(flags.suspended);
      await db.persist();
      return prov;
    }

    async function adminDeleteProvider(actorId, providerId) {
      assertRole(actorId, ['admin']);
      S().providers = S().providers.filter((p) => p.id !== providerId);
      const removedPkgIds = S().packages.filter((k) => k.provider_id === providerId).map((k) => k.id);
      S().packages = S().packages.filter((k) => k.provider_id !== providerId);
      S().package_prices = S().package_prices.filter((pp) => !removedPkgIds.includes(pp.package_id));
      S().availability = S().availability.filter((a) => a.provider_id !== providerId);
      await db.persist();
      return true;
    }

    async function adminSaveProfile(actorId, data) {
      assertRole(actorId, ['admin']);
      if (!data.full_name || data.full_name.trim().length < 2) throw apiErr(422, 'nome_invalido', 'Nome inválido.');
      if (data.id) {
        const p = S().profiles.find((x) => x.id === data.id);
        if (!p) throw apiErr(404, 'perfil_nao_encontrado', 'Usuário não encontrado.');
        p.full_name = data.full_name.trim();
        p.email = String(data.email || '').trim().toLowerCase();
        p.phone = String(data.phone || '').trim();
        p.role = data.role || p.role;
        await db.persist();
        return p;
      }
      const nowIso = new Date().toISOString();
      const created = {
        id: U.uid('usr'), role: data.role || 'cliente',
        full_name: data.full_name.trim(),
        email: String(data.email || '').trim().toLowerCase(),
        phone: String(data.phone || '').trim(),
        lgpd_consent_at: nowIso, created_at: nowIso
      };
      S().profiles.push(created);
      await db.persist();
      return created;
    }

    async function deleteAccountCascade(actorId, targetProfileId) {
      const actor = getActor(actorId);
      const targetId = targetProfileId || actor.id;
      if (actor.id !== targetId && actor.role !== 'admin') throw apiErr(403, 'acesso_negado', 'Sem permissão.');
      S().profiles = S().profiles.filter((p) => p.id !== targetId);
      S().vehicles = S().vehicles.filter((v) => v.owner_id !== targetId);
      S().bookings = S().bookings.filter((b) => b.customer_id !== targetId);
      S().emergency_requests = S().emergency_requests.filter((r) => r.customer_id !== targetId);
      S().reviews = S().reviews.filter((r) => r.author_id !== targetId);
      await db.persist();
      return true;
    }

    function exportMyDataLGPD(actorId) {
      const actor = getActor(actorId);
      return {
        exported_at: new Date().toISOString(),
        lgpd_basis: 'Lei 13.709/2018 (Art. 18 — Portabilidade e Acesso)',
        profile: actor,
        vehicles: S().vehicles.filter((v) => v.owner_id === actor.id),
        bookings: S().bookings.filter((b) => b.customer_id === actor.id),
        emergency_requests: S().emergency_requests.filter((r) => r.customer_id === actor.id),
        reviews: S().reviews.filter((r) => r.author_id === actor.id)
      };
    }

    function getAdminMetrics(actorId) {
      assertRole(actorId, ['admin']);
      const st = S();
      const bookingsRevenue = st.bookings
        .filter((b) => ['confirmado', 'concluido'].includes(b.status))
        .reduce((acc, b) => acc + b.price_cents, 0);
      const emgRevenue = st.emergency_requests
        .filter((e) => e.status === 'concluido')
        .reduce((acc, e) => acc + (e.final_price_cents || e.estimated_price_cents), 0);
      const gmv = bookingsRevenue + emgRevenue;
      return {
        profiles_count: st.profiles.length,
        workshops_count: st.providers.filter((p) => p.kind === 'oficina').length,
        mechanics_online: getOnlineMechanics().length,
        mechanics_total: st.providers.filter((p) => p.kind === 'mecanico_movel').length,
        bookings_count: st.bookings.length,
        emergencies_count: st.emergency_requests.length,
        gmv_cents: gmv,
        commission_cents: Math.round(gmv * C.COMMISSION_RATE)
      };
    }

    return {
      apiErr, registerAccount, loginByEmail, listVehicles, saveVehicle, deleteVehicle,
      getProviderSlots, findNextFreeSlotInfo, rankCandidates, searchWorkshops, getProviderCatalogForCategory,
      bookSlot, transitionBooking, listBookingsForActor, getOnlineMechanics, estimateEmergencyPrice,
      createEmergency, tickDispatch, forceAdvanceRound, acceptEmergencyOffer, declineEmergencyOffer,
      updateEmergencyStatus, cancelEmergency, setMechanicOnline, heartbeatOnlineMechanics, simulateMechanicDrop,
      listEmergenciesForActor, submitReview, saveProvider, savePackage, togglePackageActive, saveAvailability,
      deleteAvailability, adminSetProviderFlags, adminDeleteProvider, adminSaveProfile, deleteAccountCascade,
      exportMyDataLGPD, getAdminMetrics
    };
  }

  IM.createAPI = createAPI;
  IM.API = createAPI(IM.DB);
})(window);

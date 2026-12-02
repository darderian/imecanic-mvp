/* IMecanic v6.0 — VRPEngine: Roteirizador Multiparada (Exact O(N!) + NN/2-Opt) e Reserva Atômica */
(function (global) {
  'use strict';
  const IM = (global.IM = global.IM || {});
  const U = IM.Utils;

  function routeDistanceMeters(origin, orderedStops) {
    let total = 0;
    let cur = origin;
    for (let i = 0; i < orderedStops.length; i++) {
      const s = orderedStops[i];
      total += U.haversineMeters(cur.lat, cur.lng, s.provider.lat, s.provider.lng);
      cur = s.provider;
    }
    return total;
  }

  function permute(arr) {
    if (arr.length <= 1) return [arr.slice()];
    const result = [];
    for (let i = 0; i < arr.length; i++) {
      const rest = arr.slice(0, i).concat(arr.slice(i + 1));
      const perms = permute(rest);
      for (let j = 0; j < perms.length; j++) result.push([arr[i]].concat(perms[j]));
    }
    return result;
  }

  function nearestNeighborAnd2Opt(origin, stops) {
    const remaining = stops.slice();
    const order = [];
    let cur = origin;
    while (remaining.length) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const d = U.haversineMeters(cur.lat, cur.lng, remaining[i].provider.lat, remaining[i].provider.lng);
        if (d < bestDist) { bestDist = d; bestIdx = i; }
      }
      const next = remaining.splice(bestIdx, 1)[0];
      order.push(next);
      cur = next.provider;
    }

    let improved = true;
    let bestDist = routeDistanceMeters(origin, order);
    while (improved) {
      improved = false;
      for (let i = 0; i < order.length - 1; i++) {
        for (let k = i + 1; k < order.length; k++) {
          const candidate = order.slice(0, i).concat(order.slice(i, k + 1).reverse()).concat(order.slice(k + 1));
          const d = routeDistanceMeters(origin, candidate);
          if (d < bestDist) {
            for (let x = 0; x < order.length; x++) order[x] = candidate[x];
            bestDist = d;
            improved = true;
          }
        }
      }
    }
    return order;
  }

  const VRP = {
    optimizeRoute(origin, stops, isoDate, startTimeHHMM, dbInstance) {
      const db = dbInstance || IM.DB;
      if (!stops || !stops.length) {
        return {
          algorithm: 'Nenhum', naive_distance_m: 0, optimized_distance_m: 0,
          saved_m: 0, saved_pct: 0, total_service_minutes: 0, total_travel_minutes: 0,
          feasible: true, stops: []
        };
      }

      const naiveDist = routeDistanceMeters(origin, stops);
      let bestOrder;
      let algoName;

      if (stops.length === 1) {
        bestOrder = stops.slice();
        algoName = 'Parada única';
      } else if (stops.length <= 7) {
        const allPerms = permute(stops);
        bestOrder = stops.slice();
        let minD = Infinity;
        for (let i = 0; i < allPerms.length; i++) {
          const d = routeDistanceMeters(origin, allPerms[i]);
          if (d < minD) { minD = d; bestOrder = allPerms[i]; }
        }
        algoName = `Exato O(N!) (${stops.length} paradas)`;
      } else {
        bestOrder = nearestNeighborAnd2Opt(origin, stops);
        algoName = `Nearest Neighbor + 2-Opt (${stops.length} paradas)`;
      }

      const optDist = routeDistanceMeters(origin, bestOrder);
      const savedM = Math.max(0, naiveDist - optDist);
      const savedPct = naiveDist > 0 ? Math.round((savedM / naiveDist) * 100) : 0;

      const dateStr = isoDate || U.tomorrowIsoDate();
      const dow = new Date(dateStr + 'T12:00:00').getDay();
      let cursorMins = U.timeToMinutes(startTimeHHMM || '09:00');
      let curPoint = origin;
      let totalServiceMins = 0;
      let totalTravelMins = 0;
      let allFeasible = true;

      const scheduled = bestOrder.map((stop, idx) => {
        const legDistM = U.haversineMeters(curPoint.lat, curPoint.lng, stop.provider.lat, stop.provider.lng);
        const travelMin = U.estimateEtaMinutes(legDistM);
        totalTravelMins += travelMin;

        let arrivalMins = idx === 0 ? cursorMins : cursorMins + travelMin + 10;
        arrivalMins = Math.ceil(arrivalMins / 15) * 15;

        const rule = db.state.availability.find((a) => a.provider_id === stop.provider.id && a.weekday === dow);
        let windowOk = true;
        let windowReason = '';
        if (!rule) {
          windowOk = false;
          windowReason = `Fechada (${U.weekdayName(dow)})`;
        } else {
          const openM = U.timeToMinutes(rule.start_time);
          const closeM = U.timeToMinutes(rule.end_time);
          if (arrivalMins < openM) arrivalMins = openM;
          if (arrivalMins + stop.total_duration_minutes > closeM) {
            windowOk = false;
            windowReason = `Ultrapassa fechamento (${rule.end_time})`;
          }
        }
        if (!windowOk) allFeasible = false;

        const finishMins = arrivalMins + stop.total_duration_minutes;
        totalServiceMins += stop.total_duration_minutes;
        cursorMins = finishMins;
        curPoint = stop.provider;

        const startLabel = U.minutesToTime(arrivalMins);
        const endLabel = U.minutesToTime(finishMins);
        const startsAtIso = new Date(`${dateStr}T${startLabel}:00-03:00`).toISOString();

        return {
          ...stop, order: idx + 1, leg_distance_m: legDistM, travel_minutes: travelMin,
          start_label: startLabel, end_label: endLabel, starts_at: startsAtIso,
          window_ok: windowOk, window_reason: windowReason
        };
      });

      return {
        algorithm: algoName, date: dateStr, naive_distance_m: naiveDist, optimized_distance_m: optDist,
        saved_m: savedM, saved_pct: savedPct, total_service_minutes: totalServiceMins,
        total_travel_minutes: totalTravelMins, feasible: allFeasible, stops: scheduled
      };
    },

    async bookRouteAtomic(apiInstance, dbInstance, actorId, vehicleId, plannedStops) {
      const api = apiInstance || IM.API;
      const db = dbInstance || IM.DB;
      if (!plannedStops || !plannedStops.length) throw api.apiErr(422, 'rota_vazia', 'Nenhuma parada selecionada.');

      const snapshotBookings = U.deepClone(db.state.bookings);
      const snapshotEvents = U.deepClone(db.state.status_events);
      const created = [];

      try {
        for (let i = 0; i < plannedStops.length; i++) {
          const st = plannedStops[i];
          const pkgIds = st.items.map((it) => it.package_id);
          const bk = await api.bookSlot(actorId, {
            provider_id: st.provider.id, package_ids: pkgIds, vehicle_id: vehicleId, starts_at: st.starts_at
          });
          created.push(bk);
        }
        return created;
      } catch (err) {
        db.state.bookings = snapshotBookings;
        db.state.status_events = snapshotEvents;
        await db.persist();
        const rolledErr = api.apiErr(
          err.status || 409, err.code || 'rota_falhou_rollback',
          `Agendamento da rota revertido (rollback atômico): ${err.message}`
        );
        rolledErr.rolled_back = true;
        throw rolledErr;
      }
    }
  };

  IM.VRP = VRP;
})(window);

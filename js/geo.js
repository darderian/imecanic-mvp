/* IMecanic v7.1 — GeoService: Busca de Endereços (3 Níveis), Rotas OSRM/Haversine e Oficinas Públicas OSM Agregadas */
(function (global) {
  'use strict';
  const IM = (global.IM = global.IM || {});
  const C = IM.Config;
  const U = IM.Utils;

  const osmSessionCache = {};
  const AUTO_NAME_REGEX = /oficina|mec[aâ]nic|auto\s*center|centro\s*automotiv|auto\s*el[eé]tric|borracharia|pneus|freios|funilaria|ret[ií]fica|lanternagem/i;
  const VALID_OSM_VALUES = new Set(['car_repair', 'tyres', 'car_parts', 'car']);
  const MIN_TARGET_SHOPS = 6;

  function fetchWithTimeout(url, options, timeoutMs) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const opts = Object.assign({}, options || {});
    if (controller) opts.signal = controller.signal;
    const timer = controller ? setTimeout(() => { try { controller.abort(); } catch (e) {} }, timeoutMs) : null;

    return fetch(url, opts)
      .then((res) => {
        if (timer) clearTimeout(timer);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .catch((err) => {
        if (timer) clearTimeout(timer);
        throw err;
      });
  }

  function dedupeShops(list, originLat, originLng) {
    const unique = [];
    for (let i = 0; i < list.length; i++) {
      const cand = list[i];
      const normName = U.normalizeText(cand.name);
      const isDup = unique.some((u) => {
        if (u.osm_id && cand.osm_id && u.osm_id === cand.osm_id) return true;
        const d = U.haversineMeters(u.lat, u.lng, cand.lat, cand.lng);
        if (d < 45) return true;
        if (d < 150 && normName && U.normalizeText(u.name) === normName) return true;
        return false;
      });
      if (!isDup) {
        unique.push({
          ...cand,
          distance_m: U.haversineMeters(originLat, originLng, cand.lat, cand.lng)
        });
      }
    }
    return unique.sort((a, b) => a.distance_m - b.distance_m);
  }

  const Geo = {
    searchOfflineRJ(query) {
      const q = U.normalizeText(query);
      if (!q) return C.RJ_FALLBACK_PLACES.slice(0, 6).map((p) => ({ ...p, source: 'Base Local RJ' }));
      const tokens = q.split(/\s+/).filter(Boolean);

      return C.RJ_FALLBACK_PLACES.map((place) => {
        const hay = U.normalizeText(place.name + ' ' + (place.tags || ''));
        let hits = 0;
        tokens.forEach((t) => { if (hay.includes(t)) hits += 2; });
        if (U.normalizeText(place.name).startsWith(q)) hits += 3;
        return { place, hits };
      })
        .filter((x) => x.hits > 0)
        .sort((a, b) => b.hits - a.hits)
        .slice(0, 6)
        .map((x) => ({ name: x.place.name, lat: x.place.lat, lng: x.place.lng, source: 'Base Local RJ' }));
    },

    async searchAddress(query, options) {
      const opts = options || {};
      const clean = String(query || '').trim();
      if (clean.length < 2) return { source: 'Base Local RJ', results: this.searchOfflineRJ('') };

      const localHits = this.searchOfflineRJ(clean);
      if (opts.forceOffline || typeof fetch === 'undefined') {
        return { source: 'Base Local RJ', results: localHits };
      }

      try {
        const url = 'https://photon.komoot.io/api/?q=' + encodeURIComponent(clean + ', Rio de Janeiro') + '&lat=-22.92&lon=-43.24&limit=5';
        const data = await fetchWithTimeout(url, { mode: 'cors' }, C.PHOTON_TIMEOUT_MS);
        const features = (data && Array.isArray(data.features)) ? data.features : [];
        const remote = features
          .map((f) => {
            const p = f.properties || {};
            const coords = f.geometry && f.geometry.coordinates;
            if (!coords || coords.length < 2) return null;
            const parts = [p.name, p.street, p.housenumber, p.district || p.suburb, p.city || 'Rio de Janeiro'].filter(Boolean);
            const uniqueParts = parts.filter((v, i, a) => a.indexOf(v) === i);
            return { name: uniqueParts.join(', ') || clean, lat: Number(coords[1]), lng: Number(coords[0]), source: 'Photon' };
          })
          .filter(Boolean);

        if (remote.length > 0) {
          const merged = localHits.slice(0, 2).concat(remote).slice(0, 6);
          return { source: 'Photon', results: merged };
        }
        return { source: 'Base Local RJ', results: localHits };
      } catch (e) {
        return { source: 'Base Local RJ', results: localHits };
      }
    },

    async fetchRoute(points) {
      if (!points || points.length < 2) return null;
      let linearM = 0;
      const linearCoords = points.map((pt) => [pt.lat, pt.lng]);
      for (let i = 0; i < points.length - 1; i++) {
        linearM += U.haversineMeters(points[i].lat, points[i].lng, points[i + 1].lat, points[i + 1].lng);
      }
      const fallback = { mode: 'Haversine', distance_m: linearM, duration_min: U.estimateEtaMinutes(linearM), coords: linearCoords };
      if (typeof fetch === 'undefined') return fallback;

      try {
        const coordParam = points.map((p) => `${p.lng},${p.lat}`).join(';');
        const url = `https://router.project-osrm.org/route/v1/driving/${coordParam}?overview=full&geometries=geojson`;
        const data = await fetchWithTimeout(url, { mode: 'cors' }, C.OSRM_TIMEOUT_MS);
        if (data && data.code === 'Ok' && data.routes && data.routes.length) {
          const route = data.routes[0];
          const latLngs = route.geometry.coordinates.map((c) => [c[1], c[0]]);
          return { mode: 'OSRM', distance_m: Math.round(route.distance), duration_min: Math.max(2, Math.ceil(route.duration / 60)), coords: latLngs };
        }
        return fallback;
      } catch (e) {
        return fallback;
      }
    },

    getOfflineOSMSnapshot(lat, lng, radiusM) {
      const r = Math.max(radiusM || 6000, 6000);
      const list = (C.OSM_SNAPSHOT_RJ || []).map((s) => ({
        ...s,
        distance_m: U.haversineMeters(lat, lng, s.lat, s.lng),
        source: 'Cache Público OSM (RJ)'
      }));
      const nearby = list.filter((x) => x.distance_m <= r).sort((a, b) => a.distance_m - b.distance_m);
      return (nearby.length >= 4 ? nearby : list.sort((a, b) => a.distance_m - b.distance_m).slice(0, 8)).slice(0, 14);
    },

    async _queryOverpass(lat, lng, r) {
      // Consulta nwr (nodes + ways/edifícios + relations) cobrindo car_repair, tyres e craft=car_repair
      const ql = `[out:json][timeout:8];(nwr["shop"="car_repair"](around:${r},${lat},${lng});nwr["shop"="tyres"](around:${r},${lat},${lng});nwr["craft"="car_repair"](around:${r},${lat},${lng}););out center 30;`;
      const overpassUrls = [
        'https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(ql),
        'https://lz4.overpass-api.de/api/interpreter?data=' + encodeURIComponent(ql)
      ];

      for (let i = 0; i < overpassUrls.length; i++) {
        try {
          const data = await fetchWithTimeout(overpassUrls[i], { method: 'GET', mode: 'cors' }, C.OVERPASS_TIMEOUT_MS);
          const elements = (data && Array.isArray(data.elements)) ? data.elements : [];
          return elements
            .map((el) => {
              const tags = el.tags || {};
              const elLat = el.lat !== undefined ? el.lat : (el.center && el.center.lat);
              const elLng = el.lon !== undefined ? el.lon : (el.center && el.center.lon);
              if (elLat === undefined || elLng === undefined) return null;
              const street = [tags['addr:street'], tags['addr:housenumber'], tags['addr:suburb']].filter(Boolean).join(', ');
              const defaultName = tags.shop === 'tyres' ? 'Borracharia / Pneus (OpenStreetMap)' : 'Oficina Automotiva (OpenStreetMap)';
              return {
                osm_id: `${el.type}/${el.id}`,
                name: tags.name || defaultName,
                address: street || 'Endereço público via OpenStreetMap — Rio de Janeiro',
                phone: tags.phone || tags['contact:phone'] || '',
                hours: tags.opening_hours || 'Seg-Sex 08:00-18:00',
                lat: Number(elLat),
                lng: Number(elLng),
                source: 'OpenStreetMap Live'
              };
            })
            .filter(Boolean);
        } catch (e) {}
      }
      return [];
    },

    async _queryPhotonMulti(lat, lng, r) {
      const queries = ['oficina mecanica', 'auto center', 'mecanica'];
      const maxDist = Math.max(r, 8000);
      const calls = queries.map((q) => {
        const pUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${lat}&lon=${lng}&limit=12`;
        return fetchWithTimeout(pUrl, { mode: 'cors' }, 3500).catch(() => null);
      });

      const responses = await Promise.all(calls);
      const collected = [];

      responses.forEach((pData) => {
        const feats = (pData && Array.isArray(pData.features)) ? pData.features : [];
        feats.forEach((f, idx) => {
          const p = f.properties || {};
          const coords = f.geometry && f.geometry.coordinates;
          if (!coords || coords.length < 2) return;
          if (['street', 'city', 'district', 'state', 'country'].includes(p.type)) return;

          const name = String(p.name || '').trim();
          const isValidTag = VALID_OSM_VALUES.has(p.osm_value);
          const isValidName = AUTO_NAME_REGEX.test(name);
          if (!isValidTag && !isValidName) return;

          const pLat = Number(coords[1]);
          const pLng = Number(coords[0]);
          const dist = U.haversineMeters(lat, lng, pLat, pLng);
          if (dist > maxDist) return;

          const addr = [p.street, p.housenumber, p.district || p.suburb, p.city || 'Rio de Janeiro'].filter(Boolean).join(', ');
          collected.push({
            osm_id: p.osm_id ? `${p.osm_type || 'N'}/${p.osm_id}` : `photon/${idx}_${pLat.toFixed(4)}`,
            name: name || 'Oficina Mecânica (OSM)',
            address: addr || 'Rio de Janeiro, RJ (OpenStreetMap)',
            phone: '',
            hours: 'Seg-Sex 08:00-18:00',
            lat: pLat,
            lng: pLng,
            source: 'Photon OSM'
          });
        });
      });

      return collected;
    },

    /**
     * Camada opt-in de oficinas públicas (zero scraping do Google Maps):
     * 1. Overpass API (nwr: nodes + edifícios/ways, car_repair + tyres + craft)
     * 2. Se retornar < 6 pontos, complementa com Photon OSM multi-termo filtrado (em paralelo)
     * 3. Se cobertura ao vivo continuar < 6 pontos, mescla com Cache Público OSM (RJ) mantendo transparência da fonte
     */
    async fetchOSMRepairShops(lat, lng, radiusM, options) {
      const opts = options || {};
      const r = Math.min(Math.max(Number(radiusM) || C.OSM_SEARCH_RADIUS_M, 3000), 10000);
      const cacheKey = `${lat.toFixed(2)}_${lng.toFixed(2)}_${r}`;
      if (!opts.forceOffline && osmSessionCache[cacheKey]) {
        return { ok: true, cached: true, ...osmSessionCache[cacheKey] };
      }

      let liveItems = [];
      let usedOverpass = false;
      let usedPhoton = false;

      if (!opts.forceOffline && typeof fetch !== 'undefined') {
        const overpassItems = await this._queryOverpass(lat, lng, r);
        if (overpassItems.length) {
          usedOverpass = true;
          liveItems = liveItems.concat(overpassItems);
        }

        liveItems = dedupeShops(liveItems, lat, lng);

        // Não interromper com 1 resultado: complementar com Photon se cobertura ao vivo < 6
        if (liveItems.length < MIN_TARGET_SHOPS) {
          const photonItems = await this._queryPhotonMulti(lat, lng, r);
          if (photonItems.length) {
            usedPhoton = true;
            liveItems = dedupeShops(liveItems.concat(photonItems), lat, lng);
          }
        }
      }

      const liveCount = liveItems.length;

      if (liveCount >= MIN_TARGET_SHOPS) {
        const finalLive = liveItems.slice(0, 20);
        const source = usedOverpass && usedPhoton
          ? 'OSM + Photon Live'
          : (usedOverpass ? 'OpenStreetMap Live' : 'Photon OSM Live');
        const payload = { source, live_count: finalLive.length, cache_count: 0, items: finalLive };
        osmSessionCache[cacheKey] = payload;
        return { ok: true, cached: false, ...payload };
      }

      // Complementação híbrida transparente quando a base OSM ao vivo no raio tem poucos registros
      const snapshot = this.getOfflineOSMSnapshot(lat, lng, r);
      const merged = dedupeShops(liveItems.concat(snapshot), lat, lng).slice(0, 18);
      const cacheCount = Math.max(0, merged.length - liveCount);
      const source = liveCount > 0
        ? `OSM Live (${liveCount}) + Cache RJ (${cacheCount})`
        : 'Cache Público OSM (RJ)';

      const payload = { source, live_count: liveCount, cache_count: cacheCount, fallback: liveCount === 0, items: merged };
      osmSessionCache[cacheKey] = payload;
      return { ok: true, cached: false, ...payload };
    }
  };

  IM.Geo = Geo;
})(window);

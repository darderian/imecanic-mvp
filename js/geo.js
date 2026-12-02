/* IMecanic v7.0 — GeoService: Busca de Endereços (3 Níveis), Rotas OSRM/Haversine e Oficinas Públicas OSM (3 Níveis) */
(function (global) {
  'use strict';
  const IM = (global.IM = global.IM || {});
  const C = IM.Config;
  const U = IM.Utils;

  const osmSessionCache = {};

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
      const r = Math.max(radiusM || 3000, 6000);
      const list = (C.OSM_SNAPSHOT_RJ || []).map((s) => ({
        ...s,
        distance_m: U.haversineMeters(lat, lng, s.lat, s.lng),
        source: 'Cache Público OSM (RJ)'
      }));
      const nearby = list.filter((x) => x.distance_m <= r).sort((a, b) => a.distance_m - b.distance_m);
      return (nearby.length >= 4 ? nearby : list.sort((a, b) => a.distance_m - b.distance_m).slice(0, 8)).slice(0, 14);
    },

    /**
     * Camada opt-in de oficinas públicas (zero scraping do Google Maps):
     * Nível 1: Overpass API (GET rápido sem preflight POST, somente nodes)
     * Nível 2: Photon Komoot (índice Elasticsearch sobre o mesmo banco OpenStreetMap)
     * Nível 3: Snapshot local curado (Cache Público OSM RJ) — garantia 100% na banca
     */
    async fetchOSMRepairShops(lat, lng, radiusM, options) {
      const opts = options || {};
      const r = radiusM || C.OSM_SEARCH_RADIUS_M;
      const cacheKey = `${lat.toFixed(2)}_${lng.toFixed(2)}_${r}`;
      if (!opts.forceOffline && osmSessionCache[cacheKey]) {
        return { ok: true, cached: true, source: osmSessionCache[cacheKey].source, items: osmSessionCache[cacheKey].items };
      }

      if (!opts.forceOffline && typeof fetch !== 'undefined') {
        // Nível 1: Overpass API via GET (evita bloqueios de CORS preflight)
        const ql = `[out:json][timeout:6];node["shop"="car_repair"](around:${r},${lat},${lng});out 20;`;
        const overpassUrls = [
          'https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(ql),
          'https://lz4.overpass-api.de/api/interpreter?data=' + encodeURIComponent(ql)
        ];

        for (let i = 0; i < overpassUrls.length; i++) {
          try {
            const data = await fetchWithTimeout(overpassUrls[i], { method: 'GET', mode: 'cors' }, C.OVERPASS_TIMEOUT_MS);
            const elements = (data && Array.isArray(data.elements)) ? data.elements : [];
            const items = elements
              .map((el) => {
                const tags = el.tags || {};
                if (el.lat === undefined || el.lon === undefined) return null;
                const street = [tags['addr:street'], tags['addr:housenumber'], tags['addr:suburb']].filter(Boolean).join(', ');
                return {
                  osm_id: `node/${el.id}`,
                  name: tags.name || 'Oficina Automotiva (OpenStreetMap)',
                  address: street || 'Endereço público via OpenStreetMap — Rio de Janeiro',
                  phone: tags.phone || tags['contact:phone'] || '',
                  hours: tags.opening_hours || 'Seg-Sex 08:00-18:00',
                  lat: Number(el.lat),
                  lng: Number(el.lon),
                  source: 'OpenStreetMap Live'
                };
              })
              .filter(Boolean)
              .slice(0, 18);

            if (items.length > 0) {
              osmSessionCache[cacheKey] = { source: 'OpenStreetMap Live', items };
              return { ok: true, cached: false, source: 'OpenStreetMap Live', items };
            }
          } catch (e) {}
        }

        // Nível 2: Photon OSM POI Search (rápido e resiliente contra 429 do Overpass)
        try {
          const pUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent('oficina mecanica')}&lat=${lat}&lon=${lng}&limit=15`;
          const pData = await fetchWithTimeout(pUrl, { mode: 'cors' }, 3500);
          const feats = (pData && Array.isArray(pData.features)) ? pData.features : [];
          const photonItems = feats
            .map((f, idx) => {
              const p = f.properties || {};
              const coords = f.geometry && f.geometry.coordinates;
              if (!coords || coords.length < 2) return null;
              const pLat = Number(coords[1]);
              const pLng = Number(coords[0]);
              const dist = U.haversineMeters(lat, lng, pLat, pLng);
              if (dist > Math.max(r * 2.5, 10000)) return null;
              const addr = [p.street, p.housenumber, p.district || p.suburb, p.city || 'Rio de Janeiro'].filter(Boolean).join(', ');
              return {
                osm_id: `photon/${p.osm_id || idx}`,
                name: p.name || 'Oficina Mecânica (OSM)',
                address: addr || 'Rio de Janeiro, RJ (OpenStreetMap)',
                phone: '',
                hours: 'Seg-Sex 08:00-18:00',
                lat: pLat,
                lng: pLng,
                source: 'Photon OSM'
              };
            })
            .filter(Boolean);

          if (photonItems.length > 0) {
            osmSessionCache[cacheKey] = { source: 'Photon OSM', items: photonItems };
            return { ok: true, cached: false, source: 'Photon OSM', items: photonItems };
          }
        } catch (e) {}
      }

      // Nível 3: Fallback Determinístico (Cache Público OSM RJ)
      const snapshot = this.getOfflineOSMSnapshot(lat, lng, r);
      osmSessionCache[cacheKey] = { source: 'Cache Público OSM (RJ)', items: snapshot };
      return { ok: true, cached: false, fallback: true, source: 'Cache Público OSM (RJ)', items: snapshot };
    }
  };

  IM.Geo = Geo;
})(window);

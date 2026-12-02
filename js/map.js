/* IMecanic v7.0 — MapController: Leaflet com ResizeObserver, Rotas OSRM/VRP e Camada OSM */
(function (global) {
  'use strict';
  const IM = (global.IM = global.IM || {});
  const U = IM.Utils;

  function makeIcon(cls, html) {
    return global.L.divIcon({
      className: '',
      html: `<div class="im-marker ${cls}">${html}</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      popupAnchor: [0, -16]
    });
  }

  const MapCtrl = {
    instances: {},
    layers: {},
    observers: {},
    clickPickMode: false,

    isLeafletReady() { return typeof global.L !== 'undefined'; },

    ensureMap(key, containerId, centerLat, centerLng, zoom) {
      if (!this.isLeafletReady()) return null;
      const el = document.getElementById(containerId);
      if (!el) return null;

      if (this.instances[key]) {
        const existing = this.instances[key];
        if (existing._container !== el) {
          try { existing.remove(); } catch (e) {}
          delete this.instances[key];
        } else {
          setTimeout(() => { try { existing.invalidateSize(); } catch (e) {} }, 80);
          return existing;
        }
      }

      const map = global.L.map(el, { zoomControl: true }).setView([centerLat, centerLng], zoom || 13);
      global.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap', maxZoom: 19
      }).addTo(map);

      this.instances[key] = map;
      this.layers[key] = {
        markers: global.L.layerGroup().addTo(map),
        osm: global.L.layerGroup().addTo(map),
        route: global.L.layerGroup().addTo(map),
        rings: global.L.layerGroup().addTo(map)
      };

      if (typeof ResizeObserver !== 'undefined') {
        if (this.observers[key]) { try { this.observers[key].disconnect(); } catch (e) {} }
        const obs = new ResizeObserver(() => { try { map.invalidateSize(); } catch (e) {} });
        obs.observe(el);
        this.observers[key] = obs;
      }

      setTimeout(() => { try { map.invalidateSize(); } catch (e) {} }, 150);
      return map;
    },

    invalidateAll() {
      Object.keys(this.instances).forEach((k) => {
        try { this.instances[k].invalidateSize(); } catch (e) {}
      });
    },

    renderMainMap({ driverPos, workshops, mechanics, osmShops, onDriverMove, onClaimOSM, onSelectWorkshop }) {
      const map = this.ensureMap('main', 'main-map', driverPos.lat, driverPos.lng, 13);
      if (!map) return;

      const L = global.L;
      const grp = this.layers.main.markers;
      const osmGrp = this.layers.main.osm;
      grp.clearLayers();
      osmGrp.clearLayers();

      map.off('click');
      map.on('click', (ev) => {
        if (this.clickPickMode && onDriverMove) {
          this.clickPickMode = false;
          onDriverMove(ev.latlng.lat, ev.latlng.lng, 'Pino ajustado no mapa', 'Pino Manual');
        }
      });

      const driverMarker = L.marker([driverPos.lat, driverPos.lng], {
        draggable: true,
        icon: makeIcon('im-marker-driver', '★')
      })
        .bindPopup(`<strong>Sua localização</strong><br>${U.escapeHtml(driverPos.label)}<br><small>Arraste o pino para simular outro bairro</small>`)
        .addTo(grp);

      driverMarker.on('dragend', (ev) => {
        const ll = ev.target.getLatLng();
        if (onDriverMove) onDriverMove(ll.lat, ll.lng, `Pino manual (${ll.lat.toFixed(4)}, ${ll.lng.toFixed(4)})`, 'Pino Manual');
      });

      (workshops || []).forEach((w, idx) => {
        const p = w.provider || w;
        const m = L.marker([p.lat, p.lng], { icon: makeIcon('im-marker-shop', String(idx + 1)) }).addTo(grp);
        const priceLine = w.price_cents ? `<div style="font-weight:700;color:#1d4ed8;margin-top:2px">${U.formatBRL(w.price_cents)}</div>` : '';
        const popupHtml = `
          <div style="min-width:185px">
            <div style="font-weight:700;font-size:13px">${U.escapeHtml(p.name)}</div>
            <div style="font-size:11px;color:#475569;margin:2px 0">${U.escapeHtml(p.address)}</div>
            ${priceLine}
            <div style="margin-top:6px;display:flex;gap:6px">
              <button type="button" data-pop-act="route" style="background:#2563eb;color:#fff;border:none;border-radius:6px;padding:4px 8px;font-size:11px;cursor:pointer">Traçar rota</button>
              <button type="button" data-pop-act="catalog" style="background:#0f172a;color:#fff;border:none;border-radius:6px;padding:4px 8px;font-size:11px;cursor:pointer">Catálogo</button>
            </div>
          </div>`;
        m.bindPopup(popupHtml);
        m.on('popupopen', (e) => {
          const node = e.popup.getElement();
          if (!node || !onSelectWorkshop) return;
          const rBtn = node.querySelector('[data-pop-act="route"]');
          const cBtn = node.querySelector('[data-pop-act="catalog"]');
          if (rBtn) rBtn.onclick = () => onSelectWorkshop('route', p.id);
          if (cBtn) cBtn.onclick = () => onSelectWorkshop('catalog', p.id);
        });
      });

      (mechanics || []).forEach((mech) => {
        L.marker([mech.lat, mech.lng], { icon: makeIcon('im-marker-mech', 'M') })
          .bindPopup(`<strong>${U.escapeHtml(mech.name)}</strong><br><span style="color:#059669">● Online (Socorro 24h)</span><br><small>${U.escapeHtml(mech.address)}</small>`)
          .addTo(grp);
      });

      (osmShops || []).forEach((s) => {
        const m = L.marker([s.lat, s.lng], { icon: makeIcon('im-marker-osm', '⚙') }).addTo(osmGrp);
        const pop = `
          <div style="min-width:195px">
            <div style="font-size:10px;font-weight:700;color:#475569;text-transform:uppercase">${U.escapeHtml(s.source || "OpenStreetMap")} • Não parceira</div>
            <div style="font-weight:700;font-size:13px;margin:2px 0">${U.escapeHtml(s.name)}</div>
            <div style="font-size:11px;color:#475569">${U.escapeHtml(s.address)}</div>
            <button type="button" data-osm-claim="1" style="margin-top:8px;width:100%;background:#0f172a;color:#fff;border:none;border-radius:6px;padding:6px 8px;font-size:11px;font-weight:600;cursor:pointer">Reivindicar / Cadastrar no IMecanic</button>
          </div>`;
        m.bindPopup(pop);
        m.on('popupopen', (e) => {
          const node = e.popup.getElement();
          const btn = node && node.querySelector('[data-osm-claim]');
          if (btn && onClaimOSM) btn.onclick = () => onClaimOSM(s);
        });
      });
    },

    drawRouteOnMap(key, routeData, numberedStops) {
      const map = this.instances[key];
      const layer = this.layers[key] && this.layers[key].route;
      if (!map || !layer || !routeData) return;
      const L = global.L;
      layer.clearLayers();

      const poly = L.polyline(routeData.coords, {
        color: routeData.mode === 'OSRM' ? '#2563eb' : '#7c3aed',
        weight: 5,
        opacity: 0.88,
        dashArray: routeData.mode === 'OSRM' ? null : '8 8'
      }).addTo(layer);

      if (Array.isArray(numberedStops)) {
        numberedStops.forEach((st) => {
          L.marker([st.provider.lat, st.provider.lng], { icon: makeIcon('im-marker-vrp', String(st.order)) })
            .bindPopup(`<strong>Parada #${st.order} (VRP)</strong><br>${U.escapeHtml(st.provider.name)}<br>${U.escapeHtml(st.start_label)} – ${U.escapeHtml(st.end_label)}`)
            .addTo(layer);
        });
      }

      try { map.fitBounds(poly.getBounds(), { padding: [36, 36] }); } catch (e) {}
    },

    clearRoute(key) {
      if (this.layers[key] && this.layers[key].route) this.layers[key].route.clearLayers();
    },

    renderEmergencyMap({ driverPos, activeRequest, mechanics, onDriverMove }) {
      const lat = activeRequest ? activeRequest.lat : driverPos.lat;
      const lng = activeRequest ? activeRequest.lng : driverPos.lng;
      const map = this.ensureMap('emergency', 'emergency-map', lat, lng, 12);
      if (!map) return;

      const L = global.L;
      const grp = this.layers.emergency.markers;
      const rings = this.layers.emergency.rings;
      grp.clearLayers();
      rings.clearLayers();

      const activeRadiusKm = activeRequest ? (activeRequest.radius_km || 5) : 5;
      [5, 10, 20].forEach((rKm) => {
        const isCurrent = rKm === activeRadiusKm;
        L.circle([lat, lng], {
          radius: rKm * 1000,
          color: isCurrent ? '#f59e0b' : '#94a3b8',
          weight: isCurrent ? 2.5 : 1,
          dashArray: isCurrent ? null : '4 6',
          fillColor: isCurrent ? '#fef3c7' : 'transparent',
          fillOpacity: isCurrent ? 0.16 : 0
        }).addTo(rings);
      });

      const dm = L.marker([lat, lng], { draggable: !activeRequest, icon: makeIcon('im-marker-driver', 'SOS') })
        .bindPopup('<strong>Local da Pane</strong><br>' + U.escapeHtml(activeRequest ? activeRequest.address_label : driverPos.label))
        .addTo(grp);

      if (!activeRequest && onDriverMove) {
        dm.on('dragend', (ev) => {
          const ll = ev.target.getLatLng();
          onDriverMove(ll.lat, ll.lng, `Local ajustado (${ll.lat.toFixed(4)}, ${ll.lng.toFixed(4)})`, 'Pino Manual');
        });
      }

      (mechanics || []).forEach((m) => {
        const isAccepted = activeRequest && activeRequest.accepted_provider_id === m.id;
        L.marker([m.lat, m.lng], { icon: makeIcon(isAccepted ? 'im-marker-shop' : 'im-marker-mech', isAccepted ? '✓' : 'M') })
          .bindPopup(`<strong>${U.escapeHtml(m.name)}</strong><br>${isAccepted ? 'Mecânico designado' : 'Disponível online'}`)
          .addTo(grp);
      });
    },

    renderPickerMap(lat, lng, onPick) {
      const map = this.ensureMap('picker', 'picker-map', lat, lng, 14);
      if (!map) return;
      const L = global.L;
      const grp = this.layers.picker.markers;
      grp.clearLayers();

      const marker = L.marker([lat, lng], { draggable: true, icon: makeIcon('im-marker-shop', '📍') }).addTo(grp);
      marker.on('dragend', (ev) => {
        const ll = ev.target.getLatLng();
        if (onPick) onPick(ll.lat, ll.lng);
      });
      map.off('click');
      map.on('click', (ev) => {
        marker.setLatLng(ev.latlng);
        if (onPick) onPick(ev.latlng.lat, ev.latlng.lng);
      });
    }
  };

  global.addEventListener('orientationchange', () => setTimeout(() => MapCtrl.invalidateAll(), 250));
  IM.Map = MapCtrl;
})(window);

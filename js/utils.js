/* IMecanic v6.0 — Utilitários, Segurança XSS, Formatação e Matemática */
(function (global) {
  'use strict';
  const IM = (global.IM = global.IM || {});

  const Utils = {
    uid(prefix) {
      const p = prefix ? prefix + '_' : '';
      return p + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    },

    escapeHtml(str) {
      if (str === null || str === undefined) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    normalizeText(str) {
      return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
    },

    formatBRL(cents) {
      const val = (Number(cents) || 0) / 100;
      return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    },

    brlInputToCents(raw) {
      const cleaned = String(raw || '').replace(/[^\d.,]/g, '').replace(',', '.');
      const num = parseFloat(cleaned);
      if (isNaN(num) || num <= 0) return 0;
      return Math.round(num * 100);
    },

    formatKm(meters) {
      const m = Number(meters) || 0;
      if (m < 1000) return Math.round(m) + ' m';
      return (m / 1000).toFixed(1).replace('.', ',') + ' km';
    },

    formatDuration(minutes) {
      const mins = Math.max(0, Math.round(Number(minutes) || 0));
      if (mins < 60) return mins + ' min';
      const h = Math.floor(mins / 60);
      const r = mins % 60;
      return r === 0 ? h + 'h' : h + 'h' + String(r).padStart(2, '0');
    },

    formatDateTimeSP(isoString) {
      if (!isoString) return '—';
      try {
        const d = new Date(isoString);
        return d.toLocaleString('pt-BR', {
          timeZone: IM.Config.TIMEZONE,
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit'
        });
      } catch (e) {
        return String(isoString).slice(0, 16).replace('T', ' ');
      }
    },

    formatTimeSP(isoString) {
      if (!isoString) return '—';
      try {
        const d = new Date(isoString);
        return d.toLocaleTimeString('pt-BR', {
          timeZone: IM.Config.TIMEZONE,
          hour: '2-digit',
          minute: '2-digit'
        });
      } catch (e) {
        return String(isoString).slice(11, 16);
      }
    },

    tomorrowIsoDate() {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      if (d.getDay() === 0) d.setDate(d.getDate() + 1);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    },

    normalizePlate(raw) {
      return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    },

    isValidPlate(raw) {
      const p = Utils.normalizePlate(raw);
      return /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(p);
    },

    haversineMeters(lat1, lng1, lat2, lng2) {
      const R = 6371000;
      const toRad = (deg) => (deg * Math.PI) / 180;
      const dLat = toRad(lat2 - lat1);
      const dLng = toRad(lng2 - lng1);
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return Math.round(R * c);
    },

    estimateEtaMinutes(distanceMeters) {
      const km = (Number(distanceMeters) || 0) / 1000;
      return Math.max(3, Math.ceil((km / IM.Config.HAVERSINE_FALLBACK_KMH) * 60));
    },

    deepClone(obj) {
      return JSON.parse(JSON.stringify(obj));
    },

    timeToMinutes(hhmm) {
      const parts = String(hhmm || '00:00').split(':');
      return (parseInt(parts[0], 10) || 0) * 60 + (parseInt(parts[1], 10) || 0);
    },

    minutesToTime(totalMins) {
      const h = Math.floor(totalMins / 60) % 24;
      const m = totalMins % 60;
      return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
    },

    weekdayName(dow) {
      const names = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
      return names[dow] || '—';
    },

    categoryLabel(cat) {
      const map = { hatch: 'Hatch', sedan: 'Sedã', suv: 'SUV', moto: 'Moto' };
      return map[cat] || cat;
    },

    statusBadge(status) {
      const map = {
        pendente: { label: 'Pendente', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
        confirmado: { label: 'Confirmado', cls: 'bg-blue-100 text-blue-800 border-blue-200' },
        recusado: { label: 'Recusado', cls: 'bg-rose-100 text-rose-800 border-rose-200' },
        expirado: { label: 'Expirado', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
        cancelado: { label: 'Cancelado', cls: 'bg-slate-200 text-slate-700 border-slate-300' },
        concluido: { label: 'Concluído', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
        nao_compareceu: { label: 'Não compareceu', cls: 'bg-orange-100 text-orange-800 border-orange-200' },
        aberto: { label: 'Aberto', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
        ofertado: { label: 'Buscando mecânico', cls: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
        aceito: { label: 'Aceito', cls: 'bg-blue-100 text-blue-800 border-blue-200' },
        a_caminho: { label: 'A caminho', cls: 'bg-sky-100 text-sky-800 border-sky-200' },
        no_local: { label: 'No local', cls: 'bg-purple-100 text-purple-800 border-purple-200' },
        sem_atendimento: { label: 'Sem atendimento', cls: 'bg-rose-100 text-rose-800 border-rose-200' }
      };
      const item = map[status] || { label: status, cls: 'bg-slate-100 text-slate-700 border-slate-200' };
      return `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${item.cls}">${Utils.escapeHtml(item.label)}</span>`;
    },

    toast(message, type) {
      const container = document.getElementById('toast-container');
      if (!container) return;
      const styles = {
        success: 'bg-emerald-600 text-white',
        error: 'bg-rose-600 text-white',
        warning: 'bg-amber-500 text-slate-950',
        info: 'bg-slate-900 text-white'
      };
      const cls = styles[type] || styles.info;
      const el = document.createElement('div');
      el.className = `im-toast pointer-events-auto max-w-sm w-full px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-start justify-between gap-3 ${cls}`;
      el.innerHTML = `<span>${Utils.escapeHtml(message)}</span><button type="button" class="opacity-80 hover:opacity-100 font-bold leading-none" aria-label="Fechar">✕</button>`;
      el.querySelector('button').addEventListener('click', () => el.remove());
      container.appendChild(el);
      setTimeout(() => { if (el.parentNode) el.remove(); }, 4200);
    },

    debounce(fn, delay) {
      let t = null;
      return function () {
        const args = arguments;
        clearTimeout(t);
        t = setTimeout(() => fn.apply(this, args), delay);
      };
    }
  };

  IM.Utils = Utils;
})(window);

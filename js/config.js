/* IMecanic v6.0 — Configurações, Constantes Unificadas e Bases Locais */
(function (global) {
  'use strict';
  const IM = (global.IM = global.IM || {});

  IM.Config = {
    APP_VERSION: '6.1',
    SCHEMA_VERSION: 6,
    DB_NAME: 'imecanic_v6_db',
    LS_KEY: 'imecanic_v6_fallback_state',
    LS_CART_KEY: 'imecanic_v6_cart',
    LS_SUPA_KEY: 'imecanic_v6_supabase',
    CHANNEL_NAME: 'imecanic_v6_sync',
    TIMEZONE: 'America/Sao_Paulo',

    RANK_WEIGHTS: { price: 0.35, distance: 0.30, rating: 0.25, slot: 0.10 },
    DEFAULT_RADIUS_M: 15000,
    SLOT_HORIZON_H: 72,
    BAYESIAN_PRIOR: { avg: 3.5, weight: 5 },
    REPUTATION_PENALTY_THRESHOLD: 3.5,
    REPUTATION_PENALTY_MIN_REVIEWS: 10,
    REPUTATION_PENALTY_SCORE: 0.25,

    // Precificação e Despacho de Socorro (Teto oficial unificado: +25% = 1.25x)
    PRICE_DIAGNOSTIC_CENTS: 8000,
    PRICE_PER_KM_CENTS: 400,
    PRICE_MULTIPLIER_MAX: 1.3,
    PRICE_CAP_MULTIPLIER: 1.25,
    CANCEL_AFTER_ACCEPT_FEE_CENTS: 4000,
    BOOKING_CANCEL_MIN_HOURS: 2,

    DISPATCH_RADII_KM: [5, 10, 20],
    DISPATCH_OFFER_TTL_SECONDS: 60,
    DISPATCH_MAX_OFFERS_PER_ROUND: 5,
    MECHANIC_PRESENCE_TIMEOUT_SEC: 120,
    MECHANIC_HEARTBEAT_SEC: 30,

    HAVERSINE_FALLBACK_KMH: 30,
    OSRM_TIMEOUT_MS: 2500,
    PHOTON_TIMEOUT_MS: 3000,
    OVERPASS_TIMEOUT_MS: 4500,
    OSM_SEARCH_RADIUS_M: 3000,
    COMMISSION_RATE: 0.12,

    DEFAULT_DRIVER_POS: {
      lat: -22.9249,
      lng: -43.2325,
      label: 'Praça Saens Peña — Tijuca, RJ',
      source: 'Base Local RJ'
    },

    DEMO_STEPS: [
      {
        idx: 0,
        timeRange: '0–15s',
        shortTitle: 'Busca & Ranking',
        title: 'Busca com Preço Fechado + Fórmula & OSM',
        cue: 'Mostre Revisão Básica na Tijuca com preço fechado por categoria, aponte as barras de score (35% preço, 30% distância, 25% nota, 10% slot) e clique em "Carregar oficinas reais (OpenStreetMap)" para provar expansão sem scraping.'
      },
      {
        idx: 1,
        timeRange: '15–30s',
        shortTitle: 'Roteirizador VRP',
        title: 'Combo Multiparada Otimizado (VRP/VRPTW)',
        cue: 'O combo carrega Penha → Tijuca → Méier fora de ordem. Mostre a economia de km gerada pelo algoritmo exato O(N!), clique em "Ver Rota no Mapa" para exibir os pinos 1→2→3 ou em "Agendar Toda a Rota" (com rollback atômico).'
      },
      {
        idx: 2,
        timeRange: '30–50s',
        shortTitle: 'Tempo Real 50/50',
        title: 'Painel 50/50 + Socorro 60s (Teto +25%)',
        cue: 'No Lado A, clique em "Agendar" e confirme imediatamente no Lado B (Oficina). Depois dispare o Socorro: destaque o teto garantido (+25%) e faça o aceite atômico de 60s pelo mecânico mais próximo.'
      },
      {
        idx: 3,
        timeRange: '50–60s',
        shortTitle: 'Testes CT01–CT15',
        title: 'Engenharia, LGPD & Regressão Automatizada',
        cue: 'Feche mostrando os 15/15 testes aprovados em sandbox isolado (concorrência de slot, aceite atômico, teto +25%, RLS, fallback offline e rollback do VRP) + conformidade LGPD.'
      }
    ],

    VEHICLE_CATEGORIES: [
      { id: 'hatch', label: 'Hatch' },
      { id: 'sedan', label: 'Sedã' },
      { id: 'suv', label: 'SUV' },
      { id: 'moto', label: 'Moto' }
    ],

    BOOKING_TRANSITIONS: {
      pendente: ['confirmado', 'recusado', 'expirado', 'cancelado'],
      confirmado: ['concluido', 'nao_compareceu', 'cancelado'],
      recusado: [],
      expirado: [],
      cancelado: [],
      concluido: [],
      nao_compareceu: []
    },

    EMERGENCY_TRANSITIONS: {
      aberto: ['ofertado', 'sem_atendimento', 'cancelado'],
      ofertado: ['aceito', 'aberto', 'sem_atendimento', 'cancelado'],
      aceito: ['a_caminho', 'aberto', 'cancelado'],
      a_caminho: ['no_local', 'aberto'],
      no_local: ['concluido'],
      concluido: [],
      cancelado: [],
      sem_atendimento: []
    },

    RJ_FALLBACK_PLACES: [
      { name: 'Praça Saens Peña — Tijuca, RJ', lat: -22.9249, lng: -43.2325, tags: 'tijuca saens pena conde de bonfim metro' },
      { name: 'Rua Conde de Bonfim — Tijuca, RJ', lat: -22.9284, lng: -43.2367, tags: 'tijuca conde bonfim shopping tijuca' },
      { name: 'Shopping Tijuca — Av. Maracanã, RJ', lat: -22.9219, lng: -43.2351, tags: 'tijuca shopping avenida maracana' },
      { name: 'Uruguai / Alto da Boa Vista — Tijuca, RJ', lat: -22.9328, lng: -43.2412, tags: 'tijuca uruguai alto boa vista' },
      { name: 'Estádio do Maracanã — Maracanã, RJ', lat: -22.9121, lng: -43.2302, tags: 'maracana estadio radial oeste uerj' },
      { name: 'Av. 28 de Setembro — Vila Isabel, RJ', lat: -22.9157, lng: -43.2467, tags: 'vila isabel boulevard 28 setembro' },
      { name: 'Praça Verdun — Grajaú, RJ', lat: -22.9238, lng: -43.2658, tags: 'grajau praca verdun teodoro da silva' },
      { name: 'Andaraí — Rua Barão de Mesquita, RJ', lat: -22.9261, lng: -43.2530, tags: 'andarai barao de mesquita maxwell' },
      { name: 'Rua Dias da Cruz — Méier, RJ', lat: -22.9023, lng: -43.2788, tags: 'meier dias da cruz jardim do meier' },
      { name: 'Engenho Novo — Rua 24 de Maio, RJ', lat: -22.9052, lng: -43.2685, tags: 'engenho novo 24 de maio lins' },
      { name: 'Cachambi / NorteShopping — RJ', lat: -22.8878, lng: -43.2830, tags: 'cachambi norteshopping dom helder camara' },
      { name: 'Del Castilho / Nova América — RJ', lat: -22.8784, lng: -43.2719, tags: 'del castilho nova america inhauma' },
      { name: 'São Cristóvão / Quinta da Boa Vista — RJ', lat: -22.9056, lng: -43.2244, tags: 'sao cristovao quinta boa vista cadeg' },
      { name: 'CADEG — Benfica, RJ', lat: -22.8935, lng: -43.2375, tags: 'cadeg benfica mercado municipal' },
      { name: 'Estrada do Portela — Madureira, RJ', lat: -22.8727, lng: -43.3375, tags: 'madureira portela mercadao parque madureira' },
      { name: 'Cascadura — Av. Ernani Cardoso, RJ', lat: -22.8819, lng: -43.3264, tags: 'cascadura ernani cardoso quintino' },
      { name: 'Av. Brás de Pina — Penha, RJ', lat: -22.8431, lng: -43.2795, tags: 'penha bras de pina igreja penha circular' },
      { name: 'Olaria / Ramos — Zona Norte, RJ', lat: -22.8522, lng: -43.2660, tags: 'olaria ramos bonsucesso leopoldina' },
      { name: 'Bonsucesso / Av. Brasil — RJ', lat: -22.8639, lng: -43.2528, tags: 'bonsucesso avenida brasil fundao' },
      { name: 'Avenida Brasil (Altura Irajá) — RJ', lat: -22.8305, lng: -43.3182, tags: 'avenida brasil iraja ceasa vista alegre' },
      { name: 'Estrada do Galeão — Ilha do Governador, RJ', lat: -22.8100, lng: -43.2100, tags: 'ilha do governador galeao jardim guanabara' },
      { name: 'Aeroporto Santos Dumont — Centro, RJ', lat: -22.9105, lng: -43.1631, tags: 'centro santos dumont castelo cinelandia' },
      { name: 'Av. Rio Branco — Centro, RJ', lat: -22.9035, lng: -43.1765, tags: 'centro rio branco presidente vargas lapa' },
      { name: 'Laranjeiras — Rua das Laranjeiras, RJ', lat: -22.9344, lng: -43.1885, tags: 'laranjeiras cosme velho general glicerio' },
      { name: 'Catete / Largo do Machado — RJ', lat: -22.9310, lng: -43.1788, tags: 'catete largo do machado gloria flamengo' },
      { name: 'Praia do Flamengo — Flamengo, RJ', lat: -22.9292, lng: -43.1725, tags: 'flamengo aterro praia do flamengo' },
      { name: 'UNIRIO — Urca / Av. Pasteur, RJ', lat: -22.9544, lng: -43.1686, tags: 'unirio urca pasteur praia vermelha ccet' },
      { name: 'Botafogo — Rua Voluntários da Pátria, RJ', lat: -22.9519, lng: -43.1856, tags: 'botafogo voluntarios sao clemente' },
      { name: 'Copacabana — Av. Nossa Sra. de Copacabana, RJ', lat: -22.9694, lng: -43.1869, tags: 'copacabana cardeal arcoverde siqueira campos' },
      { name: 'Ipanema / Arpoador — RJ', lat: -22.9846, lng: -43.2045, tags: 'ipanema arpoador visconde de piraja leblon' },
      { name: 'Barra da Tijuca — Av. das Américas, RJ', lat: -23.0004, lng: -43.3659, tags: 'barra da tijuca americas alvorada barra shopping' },
      { name: 'Jacarepaguá / Freguesia — RJ', lat: -22.9372, lng: -43.3401, tags: 'jacarepagua freguesia taquara pechincha' },
      { name: 'Campo Grande — Zona Oeste, RJ', lat: -22.9032, lng: -43.5614, tags: 'campo grande west shopping cesario de melo' },
      { name: 'Niterói — Centro / Icaraí, RJ', lat: -22.8969, lng: -43.1235, tags: 'niteroi centro icarai ponte rio niteroi' }
    ],

    GOOGLE_PLACES_MOCK: [
      {
        place_id: 'ChIJ_Mock_TijucaAutoPrime_01',
        name: 'Tijuca Auto Center Prime',
        address: 'Rua Conde de Bonfim, 612 - Tijuca, Rio de Janeiro',
        phone: '(21) 3288-4100',
        hours: 'Seg-Sex 08:00-18:00 | Sáb 08:00-13:00',
        rating: 4.8,
        lat: -22.9278,
        lng: -43.2371
      },
      {
        place_id: 'ChIJ_Mock_OficinaSeuJorge_02',
        name: 'Oficina Mecânica do Seu Jorge',
        address: 'Rua Teodoro da Silva, 445 - Vila Isabel, Rio de Janeiro',
        phone: '(21) 2576-9012',
        hours: 'Seg-Sex 08:00-18:00 | Sáb 08:00-12:00',
        rating: 4.7,
        lat: -22.9179,
        lng: -43.2498
      },
      {
        place_id: 'ChIJ_Mock_CentroAutoMeier_03',
        name: 'Centro Automotivo Express Méier',
        address: 'Rua Dias da Cruz, 780 - Méier, Rio de Janeiro',
        phone: '(21) 2592-1188',
        hours: 'Seg-Sex 07:30-18:30 | Sáb 08:00-13:00',
        rating: 4.6,
        lat: -22.9039,
        lng: -43.2841
      },
      {
        place_id: 'ChIJ_Mock_BoxMaracana_04',
        name: 'Box Carioca Freios e Suspensão',
        address: 'Av. Maracanã, 920 - Maracanã, Rio de Janeiro',
        phone: '(21) 3199-5504',
        hours: 'Seg-Sex 08:00-18:00',
        rating: 4.9,
        lat: -22.9145,
        lng: -43.2335
      },
      {
        place_id: 'ChIJ_Mock_SosMovelZN_05',
        name: 'Rafael Socorro Mecânico Móvel 24h',
        address: 'Base Móvel — Grajaú e Zona Norte, Rio de Janeiro',
        phone: '(21) 99812-3344',
        hours: 'Todos os dias 06:00-23:00',
        rating: 4.8,
        lat: -22.9212,
        lng: -43.2588
      }
    ]
  };
})(window);

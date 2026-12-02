# IMecanic v7.0 — MVP Multi-Dispositivo (Release Candidate)

Protótipo funcional autônomo (**PWA responsivo**) do marketplace **IMecanic** — desenvolvido para a disciplina de Metodologia Científica e Tecnológica (UNIRIO).

## Arquitetura do Pacote

```text
imecanic-mvp-v7.0/
├── index.html          # Shell PWA responsivo (mobile-first)
├── manifest.json       # Manifesto PWA
├── css/
│   └── styles.css      # Estilos responsivos, safe-area bottom nav, Leaflet e modais 90dvh
└── js/
    ├── config.js       # Constantes unificadas (teto +25%, pesos ranking, 34 locais offline RJ)
    ├── utils.js        # Blindagem XSS (escapeHtml), BRL em centavos, Haversine, placas, toasts
    ├── db.js           # DBEngine: IndexedDB -> localStorage -> MemoryStore + Schema v6 + BroadcastChannel
    ├── api.js          # Regras de negócio, RBAC/RLS, ranking com penalidade <3,5, reservas e socorro 60s
    ├── vrp.js          # Roteirizador multiparada VRP/VRPTW (Exato O(N!) / NN+2-Opt) + rollback atômico
    ├── geo.js          # Geocodificação resiliente (Photon -> RJ Offline -> Pino), OSRM e Overpass OSM
    ├── map.js          # Leaflet com ResizeObserver, rotas OSRM/VRP e camada opt-in OpenStreetMap
    ├── tests.js        # Suíte automatizada de regressão CT01–CT15 em clone isolado
    ├── views.js        # Interfaces: Motorista, Oficina, Mecânico, Demo 50/50, Admin e Infra/BD
    └── app.js          # Controlador de estado, delegação de eventos e timers (60s/30s)
```

## Como Publicar Gratuitamente no GitHub Pages (Recomendado para a Banca)

> **Não use Google Sites (`iframe`)**: o sandbox do Google Sites restringe GPS, IndexedDB e comunicação entre abas. O GitHub Pages fornece HTTPS nativo gratuito e compatibilidade total em celulares e notebooks.

1. Crie um repositório público no GitHub (ex.: `imecanic-mvp`).
2. Extraia este ZIP e envie **todo o conteúdo** da pasta `imecanic-mvp-v7.0/` (mantendo `index.html` na raiz do repositório e as pastas `css/` e `js/`).
3. Acesse **Settings → Pages → Build and deployment → Source: Deploy from a branch (`main` / `/root`)**.
4. Em ~1 minuto, o link `https://<seu-usuario>.github.io/imecanic-mvp/` estará ativo em qualquer dispositivo.

## Decisões Técnicas Consolidadas na v7.0

- **Teto oficial do Socorro Mecânico unificado em +25% (`1,25 × P`)**: coerente com o mercado B2C de serviços sob demanda (evita rejeição por variação abusiva de +50%) e alinhado ao Documento Final do Pitch.
- **Zero scraping do Google Maps**: o cadastro assistido usa fluxo compatível com Google Places API (New) + camada opt-in legal de pontos públicos via **OpenStreetMap (Overpass API, licença ODbL)** com botão *"Reivindicar / Cadastrar no IMecanic"*.
- **Busca de endereços em 3 níveis (CT12 / CT14)**: Photon (CORS) → Base offline de 34 localidades do RJ → Seleção direta por toque/arraste no mapa.
- **Validação automatizada ao vivo**: abra **Menu Banca → Infra / BD** e clique em **Executar Testes (CT01–CT15)**.

## Novidades da v7.0

- **Correção crítica em todos os modais/popups**: removido `event.stopPropagation()` incompatível com a delegação global de eventos; todos os botões internos (`✕`, catálogo, login/LGPD, avaliação e CRUD de usuários) operam normalmente preservando o fechamento ao clicar fora do modal.
- **Modo Display Roteiro 60s (Presenter HUD)**: teleprompter flutuante não-bloqueante com cronômetro ao vivo (`00:00 / 01:00`), barra de progresso, 4 passos interativos (`◀ Anterior` / `Próximo ▶`), minimização e atalhos `Alt+←`, `Alt+→` e `Alt+Space`.

## Novidades da v7.0 (Redesign Consumer-Grade + OSM Resiliente)

- **Design System Consumer-Grade (B2C):** interface clara, fluida e intuitiva (tipografia `Plus Jakarta Sans` + `Inter`, cabeçalho glass light, hero de busca integrado, 6 cards visuais de serviço com preço inicial dinâmico, cards de oficina redesenhados, sintomas de 1 toque no Socorro 24h e ícones SVG uniformes via `js/icons.js`, sem emojis no chrome).
- **Separação Limpa App vs. Estúdio da Banca:** o app abre com visual 100% voltado ao motorista final; os portais parceiros (`Oficina`, `Mecânico`) e o estúdio de apresentação (`Demo 50/50`, `Display 60s`, `Admin`, `Engenharia & Testes`) ficam organizados no menu lateral.
- **Camada de Oficinas Públicas OSM em 3 Níveis (Zero Falha):** Overpass API via `GET` rápido → Photon OSM Search → Cache Público Curado OSM (RJ), sempre indicando a fonte de dados com transparência e permitindo reivindicação direta no cadastro assistido.

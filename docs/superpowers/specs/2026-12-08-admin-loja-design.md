# Admin Loja — design

## Goal

Painel Loja no visual cream/cards: Drop e Fila reestruturados; Pessoas e Relatórios só restyle.

## Decisões

- Shell: título Loja, nav com tab ativa, cards brancos `rounded-[24px]`, Fraunces/Outfit
- Drop: lista + form do selecionado (`?dropId=`) + Abrir próxima semana **sem clonar peças** + Começar drop
- Começar: `live` + `waiting` + countdown `prep_seconds` (padrão 300); depois `tick_drop` → `reading`
- Entrada na home só com `status === "live"`
- Fila: `/admin/fila` → `/admin/fila/[dropId]` com CRUD de peças + filas; WhatsApp só com waiting
- Ranking da fila por peça
- Pessoas/Relatórios: mesma lógica, visual alinhado

## Fora de escopo

Upload real de fotos; realtime no admin; redesign profundo da sala.

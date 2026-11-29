# Hats444 — Portfolio

[![Site check](https://github.com/Hats444/Hats444.github.io/actions/workflows/site-check.yml/badge.svg)](https://github.com/Hats444/Hats444.github.io/actions/workflows/site-check.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Pages](https://img.shields.io/badge/GitHub%20Pages-live-success.svg)](https://hats444.github.io)

Site pessoal no **GitHub Pages**, com analytics em tempo real via **Supabase**.

**https://hats444.github.io** · Admin: `/admin.html`

## Stack

| Item | Valor |
|------|--------|
| Front | HTML / CSS / JS |
| Host | GitHub Pages |
| Analytics | Supabase Edge Functions + Realtime |
| CI | `.github/workflows/site-check.yml` |

## Estrutura

```
index.html              gate + portfolio
admin.html              dashboard (senha)
js/                     config, main, analytics
css/                    estilos
database/               schema SQL
data/site-content.json  conteúdo das seções e cards de projetos
supabase/functions/     track-enter, presence, admin-auth e admin-data
.env.example            nomes das variáveis de ambiente das funções
```

## Setup

```bash
cp js/config.example.js js/config.js
# supabaseUrl + supabaseAnonKey (anon e publica; RLS protege writes)
```

1. Projeto no Supabase  
2. Rodar `database/schema.sql`  
3. Secrets das Edge Functions (`SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD_HASH`, `ADMIN_TOKEN_SECRET`)  
4. Deploy functions + Pages  

Para editar os projetos, atualize os cards de `data/site-content.json`. O site carrega esse arquivo em tempo de execução; mantenha também o HTML de fallback em `index.html` coerente com o conteúdo principal.

## Segurança

- Service role, senha admin e HMAC **nunca** no front nem no Git
- `js/config.js` só leva URL + anon key (público por desenho)
- Veja `.env.example` para secrets de servidor

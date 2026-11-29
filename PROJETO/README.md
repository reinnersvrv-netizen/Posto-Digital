# Posto Inteligente

Plataforma de análise de dados para posto de combustíveis. Os dashboards são alimentados por MySQL, através de uma API REST em Node.js/Express. O React **nunca** se conecta ao banco.

## 1. Sobre o projeto

O sistema consolida vendas, clientes, tráfego, segurança e logística em cinco painéis:

- Visão Gerencial (`/gerencial`)
- Clientes e Vendas (`/clientes`)
- Tráfego e Atendimento (`/trafego`)
- Segurança (`/seguranca`)
- Logística (`/logistica`)

KPIs, gráficos e insights são calculados no MySQL. Não há números fictícios no frontend.

## 2. Tecnologias

- MySQL 8+
- Node.js + Express + mysql2 (pool de conexões)
- React 19 + Vite
- Recharts
- lucide-react

## 3. Arquitetura

```
MYSQL → SQL / VIEWS → NODE + EXPRESS → REST API → REACT → DASHBOARDS
```

A senha do banco existe somente no `backend/.env`.

## 4. Banco de dados

Banco: `posto_inteligente` (utf8mb4 / utf8mb4_unicode_ci)

Tabelas: `clientes`, `veiculos`, `funcionarios`, `combustiveis`, `bombas`, `fornecedores`, `abastecimentos`, `atendimentos`, `ocorrencias_seguranca`, `estoque_movimentos`, `inspecoes`.

Scripts em `backend/sql/`:

- `01_database.sql`
- `02_tables.sql`
- `03_seed.sql` (gerado)
- `04_views.sql`
- `05_testes.sql`

## 5. Instalação MySQL

macOS (Homebrew):

```bash
brew install mysql
brew services start mysql
```

Linux:

```bash
sudo apt install mysql-server
sudo service mysql start
```

## 6. Configuração .env

Backend (`backend/.env`):

```
PORT=3001
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=posto_inteligente
CORS_ORIGIN=http://localhost:5173
```

Frontend (`frontend/.env`):

```
VITE_API_URL=/api
```

Em desenvolvimento, o Vite encaminha `/api` para `http://localhost:3001`. No Vercel, o `vercel.json` faz o mesmo rewrite para o serviço `backend`.

## 7. Backend

```bash
cd backend
npm install
npm run seed:sql
npm run db:setup
npm run dev
```

API em `http://localhost:3001`.

## 8. Frontend

```bash
cd frontend
npm install
npm run dev
```

Interface em `http://localhost:5173`.

## 9. API

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/api/health` | Saúde da API e do MySQL |
| GET | `/api/dashboard/meta` | Opções de filtro |
| GET | `/api/dashboard/overview` | Visão gerencial |
| GET | `/api/dashboard/customers` | Clientes e vendas |
| GET | `/api/dashboard/traffic` | Tráfego e atendimento |
| GET | `/api/dashboard/security` | Segurança |
| GET | `/api/dashboard/logistics` | Logística |

Filtros (aplicados no SQL):

```
?inicio=2026-01-01&fim=2026-06-30&combustivel=Gasolina%20Comum&bomba=3&perfil=Pessoa%20Física
```

## 10. Dashboards

Cada tela possui KPIs, gráficos Recharts, insights calculados, loading, erro e estado vazio. Tabelas podem ser exportadas em CSV com os dados atualmente exibidos.

## 11. Views

`vw_vendas_diarias`, `vw_vendas_mensais`, `vw_vendas_combustivel`, `vw_clientes`, `vw_top_clientes`, `vw_formas_pagamento`, `vw_desempenho_perfil`, `vw_fluxo_horario`, `vw_fluxo_dia_semana`, `vw_fluxo_periodo`, `vw_desempenho_bombas`, `vw_estoque_atual`, `vw_consumo_diario`, `vw_consumo_mensal`, `vw_alerta_estoque`, `vw_fornecedores`, `vw_ocorrencias_tipo`, `vw_ocorrencias_local`, `vw_ocorrencias_gravidade`, `vw_ocorrencias_horario`, `vw_tempo_resposta`.

Regra de estoque:

- `estoque atual <= estoque mínimo` → **CRÍTICO** / Repor imediatamente
- `dias de estoque < 5` → **ATENÇÃO** / Programar reposição
- caso contrário → **NORMAL** / Estoque dentro da normalidade

## 12. Comandos

```bash
./setup.sh
./start-backend.sh
./start-frontend.sh
```

Backend:

```bash
cd backend
npm install
npm run dev
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

## 13. Troubleshooting

**MySQL desligado**  
A API responde 503 em `/api/health` e os dashboards exibem mensagem amigável.

**Senha do MySQL**  
Ajuste `DB_PASSWORD` em `backend/.env` e rode `npm run db:setup` novamente.

**Porta 3001 ou 5173 ocupada**  
Encerre o processo anterior ou altere `PORT` / a porta do Vite.

**Frontend sem dados**  
Confirme se o backend está no ar. Localmente o Vite usa o proxy `/api` → `localhost:3001`.

**Recriar a base**

```bash
cd backend
npm run seed:sql
npm run db:setup
```

## 14. Deploy na Vercel

O arquivo `vercel.json` define dois serviços no mesmo domínio:

- `/api/*` → backend Express
- demais rotas → frontend Vite

Variáveis de ambiente no painel da Vercel (serviço backend):

```
DB_HOST=
DB_PORT=3306
DB_USER=
DB_PASSWORD=
DB_NAME=posto_inteligente
CORS_ORIGIN=https://seu-projeto.vercel.app
```

O MySQL precisa ser um banco acessível pela internet (o `localhost` da sua máquina não funciona no deploy).

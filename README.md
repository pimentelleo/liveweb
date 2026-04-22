# 🌐 LiveWeb — Monitor de Conectividade em Tempo Real

<p align="center">
  <img src="https://img.shields.io/badge/AdonisJS-6-5A45FF?style=flat-square&logo=adonisjs" alt="AdonisJS 6" />
  <img src="https://img.shields.io/badge/SQLite-3-003B57?style=flat-square&logo=sqlite" alt="SQLite" />
  <img src="https://img.shields.io/badge/WebSocket-realtime-blue?style=flat-square" alt="WebSocket" />
  <img src="https://img.shields.io/badge/license-MIT-green?style=flat-square" alt="MIT License" />
</p>

Aplicação web leve que monitora continuamente a conectividade com sites populares e exibe os resultados em tempo real. Ideal para diagnosticar problemas de internet e gerar evidências para o provedor.

## ✨ Funcionalidades

- 📡 **Monitoramento contínuo** — testa 10 sites a cada 3 segundos
- ⚡ **Tempo real** — dados atualizados via WebSocket, sem refresh
- 📊 **Dashboard responsivo** — funciona bem no celular e computador
- 🔴 **Detecção de quedas** — registra início, fim e duração de cada queda
- 💾 **Persistência em SQLite** — histórico completo de checks e outages
- 📋 **Relatório visual** — página dedicada com filtros por data
- 📥 **Exportar Excel** — planilha com todas as quedas e resumo por site
- 🧹 **Limpeza automática** — mantém apenas 72h de checks para economizar espaço
- 🌙 **Tema escuro** — interface moderna e agradável

## 📸 Funcionalidades Principais

| Dashboard em tempo real | Relatório de quedas |
|:-:|:-:|
| Latência atual e média, uptime, mini-gráficos | Filtros por data, resumo, exportar Excel |

## 🚀 Início Rápido

### Pré-requisitos

- [Node.js](https://nodejs.org/) 20 ou superior

### Instalação

```bash
git clone https://github.com/SEU_USUARIO/liveweb.git
cd liveweb
npm install
node ace migration:run
node ace serve --hmr
```

**One-liner (Bash — Linux/macOS):**

```bash
git clone https://github.com/pimentelleo/liveweb.git && cd liveweb && npm i && mkdir tmp && node ace migration:run && node ace serve --hmr
```

**One-liner (PowerShell — Windows):**

```powershell
git clone https://github.com/pimentelleo/liveweb.git; cd liveweb; npm i; mkdir tmp; node ace migration:run; node ace serve --hmr
```

Acesse **http://localhost:3333** no navegador.

> **Nota:** Não é necessário configurar `.env` — o app funciona com valores padrão (porta 3333, escuta em `0.0.0.0`).

### Acessar pelo celular

O servidor escuta em `0.0.0.0` por padrão, ou seja, aceita conexões da rede local. Descubra o IP da sua máquina e acesse pelo celular na mesma rede Wi-Fi:

```bash
# Windows
ipconfig

# Linux/macOS
ip addr   # ou ifconfig
```

Acesse `http://SEU_IP:3333` no celular.

## ⚙️ Configuração

### Adicionar ou remover sites

Edite o arquivo `config/sites.ts`:

```ts
const sites = [
  { url: 'https://www.google.com', name: 'Google' },
  { url: 'https://www.youtube.com', name: 'YouTube' },
  // Adicione quantos quiser:
  { url: 'https://seu-site.com.br', name: 'Meu Site' },
]

export default sites
```

Salve o arquivo — o HMR reinicia automaticamente.

### Variáveis de ambiente

| Variável | Padrão | Descrição |
|----------|--------|-----------|
| `PORT` | `3333` | Porta do servidor HTTP |
| `HOST` | `0.0.0.0` | Host de escuta (`0.0.0.0` = acessível na rede) |
| `NODE_ENV` | `development` | Ambiente (`development` / `production`) |

## 📂 Estrutura do Projeto

```
liveweb/
├── app/
│   ├── controllers/
│   │   └── outages_controller.ts   # Relatório e exportação Excel
│   ├── models/
│   │   ├── check.ts                # Modelo: cada verificação
│   │   └── outage.ts               # Modelo: cada queda
│   └── services/
│       └── network_monitor.ts      # Core: monitoramento + WebSocket
├── config/
│   ├── sites.ts                    # 👈 Lista de sites monitorados
│   └── database.ts                 # Configuração do SQLite
├── database/
│   └── migrations/                 # Tabelas: checks, outages
├── resources/views/pages/
│   ├── home.edge                   # Dashboard principal
│   └── report.edge                 # Página de relatório
├── start/
│   ├── routes.ts                   # Rotas da aplicação
│   └── ws.ts                       # Inicialização do WebSocket
└── tmp/
    └── db.sqlite3                  # Banco de dados (gerado automaticamente)
```

## 🛣️ Rotas

| Rota | Descrição |
|------|-----------|
| `/` | Dashboard de monitoramento em tempo real |
| `/relatorio` | Relatório visual de quedas com filtros |
| `/api/outages` | API JSON com lista de quedas |
| `/api/outages/export` | Download da planilha Excel |
| `/ws` | WebSocket para dados em tempo real |

## 🏗️ Build para Produção

```bash
node ace build
cd build
npm ci --production
node bin/server.js
```

## 🤝 Contribuições

Contribuições são bem-vindas! Abra uma issue ou envie um PR.

## 📄 Licença

MIT

#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"

ok() { echo "  [ok] $1"; }
fail() { echo "  [erro] $1"; exit 1; }

echo "========================================"
echo " Posto Inteligente — verificação setup"
echo "========================================"

if command -v node >/dev/null 2>&1; then
  ok "Node $(node -v)"
else
  fail "Node.js não encontrado. Instale em https://nodejs.org"
fi

if command -v npm >/dev/null 2>&1; then
  ok "npm $(npm -v)"
else
  fail "npm não encontrado."
fi

if command -v mysql >/dev/null 2>&1; then
  ok "MySQL client $(mysql --version | awk '{print $1,$2,$3}')"
else
  fail "Cliente MySQL não encontrado. Instale o MySQL Server."
fi

if mysqladmin ping -h 127.0.0.1 -u root --silent >/dev/null 2>&1; then
  ok "MySQL está em execução"
else
  echo "  [aviso] MySQL não respondeu. Tente: brew services start mysql"
  echo "          ou: sudo service mysql start"
fi

echo
echo "Próximos passos:"
echo "  1. Copie backend/.env.example para backend/.env e ajuste a senha do MySQL."
echo "  2. Instale e suba o banco:"
echo "       cd backend && npm install && npm run seed:sql && npm run db:setup && npm run dev"
echo "  3. Em outro terminal, suba o frontend:"
echo "       cd frontend && npm install && npm run dev"
echo
echo "URLs:"
echo "  Frontend  http://localhost:5173"
echo "  API       http://localhost:3001"
echo "  Health    http://localhost:3001/api/health"
echo
echo "Scripts auxiliares:"
echo "  ./start-backend.sh"
echo "  ./start-frontend.sh"

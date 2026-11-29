/**
 * Gera backend/sql/03_seed.sql com dados de demonstração coerentes.
 * Uso: node scripts/generate-seed.js
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(20260901);

function pick(arr) {
  return arr[Math.floor(rand() * arr.length)];
}

function pickWeighted(items) {
  const total = items.reduce((s, i) => s + i.w, 0);
  let r = rand() * total;
  for (const item of items) {
    r -= item.w;
    if (r <= 0) return item.v;
  }
  return items[items.length - 1].v;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function sqlStr(v) {
  if (v === null || v === undefined) return "NULL";
  return `'${String(v).replace(/\\/g, "\\\\").replace(/'/g, "''")}'`;
}

function pad(n, size = 2) {
  return String(n).padStart(size, "0");
}

function formatDt(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function formatDate(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const FIRST = [
  "João", "Maria", "Pedro", "Ana", "Carlos", "Fernanda", "Lucas", "Juliana",
  "Rafael", "Patrícia", "Bruno", "Camila", "Felipe", "Beatriz", "Thiago", "Larissa",
  "Gustavo", "Amanda", "Rodrigo", "Mariana", "Diego", "Aline", "Marcelo", "Letícia",
  "André", "Vanessa", "Ricardo", "Priscila", "Eduardo", "Tatiane", "Paulo", "Renata",
  "Leandro", "Sabrina", "Fábio", "Daniela", "Alexandre", "Cristina", "Henrique", "Luciana"
];
const LAST = [
  "Silva", "Santos", "Oliveira", "Souza", "Pereira", "Costa", "Rodrigues", "Almeida",
  "Nascimento", "Lima", "Araújo", "Fernandes", "Carvalho", "Gomes", "Martins", "Rocha",
  "Ribeiro", "Alves", "Monteiro", "Mendes", "Barbosa", "Cardoso", "Teixeira", "Castro"
];
const FLEET = [
  "Transportadora Silva Ltda", "Frota Express Logística", "Norte Sul Cargas",
  "Via Rápida Transportes", "GM Transportes", "Horizon Logística", "Atlas Frotas",
  "Pampa Cargas", "Litoral Distribuição", "Central Combustíveis Frota",
  "AgroSul Transportes", "Metrópole Entregas", "Rota Brasil Ltda", "Delta Frotas",
  "Omega Logística", "Prime Cargo", "Vale Verde Transportes", "Costa Azul Frotas",
  "União Cargas", "Estrela do Sul Logística"
];
const OTHER = [
  "Prefeitura Municipal (Frota)", "Associação dos Taxistas", "Cooperativa Rural União",
  "ONG Caminho Seguro", "Sindicato dos Motoristas", "Autônomo — outros",
  "Órgão Público Estadual", "Entidade Filantrópica Luz", "Clube Recreativo Motor",
  "Condomínio Parque das Flores"
];
const MODELS = [
  { modelo: "Onix 1.0", tipo: "Hatch", fuelBias: "Gasolina Comum" },
  { modelo: "Gol 1.6", tipo: "Hatch", fuelBias: "Gasolina Comum" },
  { modelo: "HB20", tipo: "Hatch", fuelBias: "Gasolina Comum" },
  { modelo: "Corolla", tipo: "Sedan", fuelBias: "Etanol" },
  { modelo: "Civic", tipo: "Sedan", fuelBias: "Gasolina Comum" },
  { modelo: "Cronos", tipo: "Sedan", fuelBias: "Etanol" },
  { modelo: "Compass", tipo: "SUV", fuelBias: "Gasolina Comum" },
  { modelo: "Tracker", tipo: "SUV", fuelBias: "Etanol" },
  { modelo: "T-Cross", tipo: "SUV", fuelBias: "Gasolina Comum" },
  { modelo: "Strada", tipo: "Pickup", fuelBias: "Etanol" },
  { modelo: "Saveiro", tipo: "Pickup", fuelBias: "Gasolina Comum" },
  { modelo: "Hilux", tipo: "Pickup", fuelBias: "Diesel S10" },
  { modelo: "Ranger", tipo: "Pickup", fuelBias: "Diesel S10" },
  { modelo: "S10", tipo: "Pickup", fuelBias: "Diesel S10" },
  { modelo: "Sprinter", tipo: "Van", fuelBias: "Diesel S10" },
  { modelo: "Master", tipo: "Van", fuelBias: "Diesel S10" },
  { modelo: "VW 24.280", tipo: "Caminhão", fuelBias: "Diesel S10" },
  { modelo: "Volvo VM 270", tipo: "Caminhão", fuelBias: "Diesel S10" },
  { modelo: "Mercedes Accelo", tipo: "Caminhão", fuelBias: "Diesel S500" },
  { modelo: "Scania P310", tipo: "Caminhão", fuelBias: "Diesel S500" },
  { modelo: "CG 160", tipo: "Moto", fuelBias: "Gasolina Comum" },
  { modelo: "Factor 150", tipo: "Moto", fuelBias: "Gasolina Comum" },
  { modelo: "NMax 160", tipo: "Moto", fuelBias: "Gasolina Comum" }
];

const LETTERS = "ABCDEFGHJKLMNPRSTUVWXYZ";

function randomPlate() {
  const l = () => LETTERS[Math.floor(rand() * LETTERS.length)];
  const d = () => Math.floor(rand() * 10);
  return `${l()}${l()}${l()}${d()}${l()}${d()}${d()}`;
}

function randomPhone() {
  const ddd = pick([11, 21, 31, 41, 47, 48, 51, 61, 71, 81, 85, 19, 27, 62]);
  return `(${ddd}) 9${Math.floor(8000 + rand() * 1999)}-${pad(Math.floor(rand() * 10000), 4)}`;
}

const combustiveis = [
  { id: 1, nome: "Gasolina Comum", unidade: "L", preco: 6.29, minimo: 8000, targetStock: 14500 },
  { id: 2, nome: "Etanol", unidade: "L", preco: 4.19, minimo: 5000, targetStock: 8200 },
  { id: 3, nome: "Diesel S10", unidade: "L", preco: 6.09, minimo: 5000, targetStock: 2800 },
  { id: 4, nome: "Diesel S500", unidade: "L", preco: 5.89, minimo: 400, targetStock: 420 }
];

const funcionarios = [
  { id: 1, nome: "Marcos Oliveira", cargo: "Frentista", turno: "Manhã" },
  { id: 2, nome: "Luciana Ferreira", cargo: "Frentista", turno: "Tarde" },
  { id: 3, nome: "Roberto Nunes", cargo: "Frentista", turno: "Noite" },
  { id: 4, nome: "Carla Mendes", cargo: "Caixa", turno: "Integral" },
  { id: 5, nome: "Paulo Henrique", cargo: "Supervisor", turno: "Integral" }
];

const bombas = [
  { id: 1, numero: 1, status: "Ativa" },
  { id: 2, numero: 2, status: "Ativa" },
  { id: 3, numero: 3, status: "Ativa" },
  { id: 4, numero: 4, status: "Ativa" },
  { id: 5, numero: 5, status: "Manutenção" }
];

const fornecedores = [
  { id: 1, nome: "Ipiranga Distribuidora", prazo: 3 },
  { id: 2, nome: "Raízen Combustíveis", prazo: 4 },
  { id: 3, nome: "Vibra Energia", prazo: 5 },
  { id: 4, nome: "Ale Combustíveis", prazo: 7 },
  { id: 5, nome: "Distribuidora Regional Sul", prazo: 10 }
];

const clientes = [];
const usedNames = new Set();

for (let i = 1; i <= 100; i++) {
  const perfil = pickWeighted([
    { v: "Pessoa Física", w: 70 },
    { v: "Frota/Empresa", w: 20 },
    { v: "Outros", w: 10 }
  ]);
  let nome;
  if (perfil === "Pessoa Física") {
    do {
      nome = `${pick(FIRST)} ${pick(LAST)} ${pick(LAST)}`;
    } while (usedNames.has(nome));
  } else if (perfil === "Frota/Empresa") {
    nome = FLEET[(i - 1) % FLEET.length];
    if (usedNames.has(nome)) nome = `${nome} ${i}`;
  } else {
    nome = OTHER[(i - 1) % OTHER.length];
    if (usedNames.has(nome)) nome = `${nome} ${i}`;
  }
  usedNames.add(nome);
  const month = 1 + Math.floor(rand() * 8);
  const day = 1 + Math.floor(rand() * 27);
  clientes.push({
    id: i,
    nome,
    perfil,
    telefone: randomPhone(),
    data_cadastro: `2026-${pad(month)}-${pad(day)}`
  });
}

const plates = new Set();
const veiculos = [];
for (let i = 1; i <= 100; i++) {
  let placa;
  do {
    placa = randomPlate();
  } while (plates.has(placa));
  plates.add(placa);
  const cliente = clientes[i - 1];
  let model;
  if (cliente.perfil === "Frota/Empresa") {
    model = pick(MODELS.filter((m) => m.tipo === "Caminhão" || m.tipo === "Van" || m.tipo === "Pickup"));
  } else if (cliente.perfil === "Outros") {
    model = pick(MODELS);
  } else {
    model = pick(MODELS.filter((m) => m.tipo !== "Caminhão"));
  }
  veiculos.push({
    id: i,
    cliente_id: cliente.id,
    placa,
    modelo: model.modelo,
    tipo: model.tipo,
    fuelBias: model.fuelBias
  });
}

function randomDateTime() {
  const start = new Date("2026-01-01T00:00:00");
  const end = new Date("2026-08-31T23:59:00");
  const span = end.getTime() - start.getTime();
  const monthBoost = [1.0, 0.95, 1.05, 1.1, 1.15, 1.2, 1.25, 1.18];
  let d;
  let guard = 0;
  do {
    d = new Date(start.getTime() + rand() * span);
    const boost = monthBoost[d.getMonth()] || 1;
    guard += 1;
    if (rand() < boost / 1.3) break;
  } while (guard < 8);

  const weekday = d.getDay();
  if ((weekday === 0 || weekday === 6) && rand() < 0.35) {
    d.setDate(d.getDate() + (weekday === 0 ? 1 : -1));
  }

  const hour = pickWeighted([
    { v: 0, w: 1 }, { v: 1, w: 0.6 }, { v: 2, w: 0.4 }, { v: 3, w: 0.3 },
    { v: 4, w: 0.4 }, { v: 5, w: 1.2 }, { v: 6, w: 3 }, { v: 7, w: 7 },
    { v: 8, w: 8 }, { v: 9, w: 5 }, { v: 10, w: 4 }, { v: 11, w: 5 },
    { v: 12, w: 7 }, { v: 13, w: 5 }, { v: 14, w: 4 }, { v: 15, w: 4 },
    { v: 16, w: 5 }, { v: 17, w: 9 }, { v: 18, w: 8 }, { v: 19, w: 6 },
    { v: 20, w: 4 }, { v: 21, w: 3 }, { v: 22, w: 2 }, { v: 23, w: 1.2 }
  ]);
  d.setHours(hour, Math.floor(rand() * 60), Math.floor(rand() * 60), 0);
  return d;
}

function litrosFor(tipo, combustivelNome) {
  if (tipo === "Moto") return round2(5 + rand() * 12);
  if (tipo === "Caminhão") {
    if (combustivelNome.startsWith("Diesel")) return round2(80 + rand() * 140);
    return round2(40 + rand() * 40);
  }
  if (tipo === "Van" || tipo === "Pickup") return round2(30 + rand() * 50);
  return round2(18 + rand() * 42);
}

function chooseFuel(veiculo) {
  const bias = combustiveis.find((c) => c.nome === veiculo.fuelBias);
  if (bias && rand() < 0.72) return bias;
  if (veiculo.tipo === "Caminhão" || veiculo.tipo === "Van") {
    return pick(combustiveis.filter((c) => c.nome.startsWith("Diesel")));
  }
  return pick(combustiveis.filter((c) => !c.nome.startsWith("Diesel") || rand() < 0.15));
}

const abastecimentos = [];
const soldByFuel = { 1: 0, 2: 0, 3: 0, 4: 0 };

for (let i = 1; i <= 1000; i++) {
  const veiculo = pick(veiculos);
  const cliente = clientes.find((c) => c.id === veiculo.cliente_id);
  const fuel = chooseFuel(veiculo);
  const litros = litrosFor(veiculo.tipo, fuel.nome);
  const preco = fuel.preco;
  const valor = round2(litros * preco);
  const bomba = pickWeighted([
    { v: bombas[0], w: 28 },
    { v: bombas[1], w: 26 },
    { v: bombas[2], w: 24 },
    { v: bombas[3], w: 20 },
    { v: bombas[4], w: 2 }
  ]);
  const func = pick(funcionarios);
  const status = pickWeighted([
    { v: "Concluído", w: 94 },
    { v: "Cancelado", w: 4 },
    { v: "Pendente", w: 2 }
  ]);
  const dt = randomDateTime();
  abastecimentos.push({
    id: i,
    cliente_id: cliente.id,
    veiculo_id: veiculo.id,
    bomba_id: bomba.id,
    combustivel_id: fuel.id,
    funcionario_id: func.id,
    data_hora: formatDt(dt),
    dt,
    litros,
    preco_litro: preco,
    valor_total: valor,
    forma_pagamento: pickWeighted([
      { v: "Cartão Crédito", w: 40 },
      { v: "Cartão Débito", w: 25 },
      { v: "PIX", w: 25 },
      { v: "Dinheiro", w: 10 }
    ]),
    status
  });
  if (status === "Concluído") soldByFuel[fuel.id] += litros;
}

abastecimentos.sort((a, b) => a.dt - b.dt);
abastecimentos.forEach((a, idx) => {
  a.id = idx + 1;
});

const atendimentos = abastecimentos.map((a) => {
  const fila = Math.max(1, Math.round(pickWeighted([
    { v: 2, w: 15 }, { v: 4, w: 25 }, { v: 6, w: 22 }, { v: 8, w: 15 },
    { v: 10, w: 10 }, { v: 14, w: 8 }, { v: 18, w: 5 }
  ]) + (a.dt.getHours() === 17 || a.dt.getHours() === 8 ? 3 : 0)));
  const tempo = Math.max(2, Math.round(3 + rand() * 10));
  let status;
  if (a.status === "Cancelado") status = "Cancelado";
  else if (a.status === "Pendente") status = pick(["Em andamento", "Aguardando"]);
  else status = "Concluído";
  const start = new Date(a.dt.getTime() - fila * 60000);
  return {
    id: a.id,
    abastecimento_id: a.id,
    bomba_id: a.bomba_id,
    funcionario_id: a.funcionario_id,
    data_hora: formatDt(start),
    tempo_fila: fila,
    tempo_atendimento: tempo,
    status
  };
});

const tiposOcor = [
  "Furto", "Vandalismo", "Incidente operacional", "Tentativa de fraude",
  "Acesso indevido", "Acidente", "Pane elétrica", "Vazamento"
];
const locaisOcor = [
  "Pista 1", "Pista 2", "Pista 3", "Pista 4", "Pista 5",
  "Loja de conveniência", "Caixa", "Área de tanques", "Estacionamento", "Área de descarga"
];
const descricoes = {
  Furto: "Tentativa de subtração de mercadoria sem pagamento.",
  Vandalismo: "Dano a equipamento ou sinalização da unidade.",
  "Incidente operacional": "Falha operacional durante o abastecimento.",
  "Tentativa de fraude": "Uso de cartão ou cupom irregular.",
  "Acesso indevido": "Pessoa não autorizada em área restrita.",
  Acidente: "Colisão leve na pista de abastecimento.",
  "Pane elétrica": "Interrupção elétrica em bomba ou iluminação.",
  Vazamento: "Vazamento pontual na área de tanques ou mangueira."
};

const ocorrencias = [];
for (let i = 1; i <= 128; i++) {
  const tipo = pick(tiposOcor);
  const gravidade = pickWeighted([
    { v: "Baixa", w: 40 },
    { v: "Média", w: 35 },
    { v: "Alta", w: 18 },
    { v: "Crítica", w: 7 }
  ]);
  const status = pickWeighted([
    { v: "Resolvida", w: 70 },
    { v: "Em análise", w: 18 },
    { v: "Aberta", w: 12 }
  ]);
  const tempo = gravidade === "Crítica"
    ? 4 + Math.floor(rand() * 12)
    : gravidade === "Alta"
      ? 8 + Math.floor(rand() * 20)
      : gravidade === "Média"
        ? 12 + Math.floor(rand() * 30)
        : 15 + Math.floor(rand() * 40);
  const hour = pickWeighted([
    { v: 2, w: 2 }, { v: 3, w: 2 }, { v: 7, w: 4 }, { v: 12, w: 6 },
    { v: 17, w: 8 }, { v: 18, w: 8 }, { v: 21, w: 10 }, { v: 22, w: 12 },
    { v: 23, w: 10 }, { v: 0, w: 8 }, { v: 1, w: 5 }, { v: 10, w: 4 }, { v: 15, w: 4 }
  ]);
  const dt = randomDateTime();
  dt.setHours(hour, Math.floor(rand() * 60), 0, 0);
  ocorrencias.push({
    id: i,
    tipo,
    local: pick(locaisOcor),
    gravidade,
    data_hora: formatDt(dt),
    descricao: descricoes[tipo],
    tempo_resposta: tempo,
    status
  });
}

const movimentos = [];
let movId = 1;
const perdas = { 1: 80, 2: 60, 3: 45, 4: 30 };

for (const fuel of combustiveis) {
  const sold = round2(soldByFuel[fuel.id]);
  const perda = perdas[fuel.id];
  const needed = round2(sold + perda + fuel.targetStock);
  const initial = round2(needed * 0.42);
  let allocated = initial;
  movimentos.push({
    id: movId++,
    combustivel_id: fuel.id,
    fornecedor_id: pick(fornecedores).id,
    data_movimento: "2026-01-02",
    tipo: "Entrada",
    quantidade: initial,
    observacao: "Estoque inicial / carga de abertura"
  });
  const drops = 7;
  for (let m = 0; m < drops; m++) {
    const month = m + 2;
    const day = 4 + Math.floor(rand() * 18);
    const left = round2(needed - allocated);
    const remainingDrops = drops - m;
    const qty = m === drops - 1 ? left : round2(left / remainingDrops);
    allocated = round2(allocated + qty);
    movimentos.push({
      id: movId++,
      combustivel_id: fuel.id,
      fornecedor_id: pickWeighted([
        { v: 1, w: 30 }, { v: 2, w: 28 }, { v: 3, w: 22 }, { v: 4, w: 12 }, { v: 5, w: 8 }
      ]),
      data_movimento: `2026-${pad(month)}-${pad(day)}`,
      tipo: "Entrada",
      quantidade: qty,
      observacao: "Reposição programada"
    });
  }
  movimentos.push({
    id: movId++,
    combustivel_id: fuel.id,
    fornecedor_id: null,
    data_movimento: pick(["2026-03-12", "2026-05-20", "2026-07-08"]),
    tipo: "Saída",
    quantidade: perda,
    observacao: "Ajuste operacional / evaporação / testes de bomba"
  });
}

const inspecoes = [];
const locaisInsp = ["Pista", "Tanques", "Elétrica", "EPIs", "Extintores", "Área de descarga"];
for (let i = 1; i <= 48; i++) {
  const dt = randomDateTime();
  inspecoes.push({
    id: i,
    funcionario_id: pick([4, 5, 1]),
    data_hora: formatDt(dt),
    local: pick(locaisInsp),
    resultado: pickWeighted([
      { v: "Aprovado", w: 70 },
      { v: "Aprovado com ressalvas", w: 22 },
      { v: "Reprovado", w: 8 }
    ]),
    observacao: pick([
      "Sem irregularidades",
      "Sinalização a reforçar",
      "Mangueira com desgaste",
      "Iluminação ok",
      "Check-list completo"
    ])
  });
}

function chunkInsert(table, columns, rows, mapper) {
  const chunks = [];
  const size = 80;
  for (let i = 0; i < rows.length; i += size) {
    const slice = rows.slice(i, i + size);
    const values = slice.map((row) => `(${mapper(row).join(", ")})`).join(",\n  ");
    chunks.push(`INSERT INTO ${table} (${columns.join(", ")}) VALUES\n  ${values};`);
  }
  return chunks.join("\n\n");
}

const lines = [];
lines.push("-- Posto Inteligente — dados de demonstração (gerado automaticamente)");
lines.push("-- valor_total = litros × preco_litro | estoque coerente com vendas");
lines.push("USE posto_inteligente;");
lines.push("SET FOREIGN_KEY_CHECKS = 0;");
lines.push("SET NAMES utf8mb4;");
lines.push("");

lines.push(chunkInsert(
  "clientes",
  ["id", "nome", "perfil", "telefone", "data_cadastro"],
  clientes,
  (r) => [r.id, sqlStr(r.nome), sqlStr(r.perfil), sqlStr(r.telefone), sqlStr(r.data_cadastro)]
));
lines.push("");
lines.push(chunkInsert(
  "veiculos",
  ["id", "cliente_id", "placa", "modelo", "tipo"],
  veiculos,
  (r) => [r.id, r.cliente_id, sqlStr(r.placa), sqlStr(r.modelo), sqlStr(r.tipo)]
));
lines.push("");
lines.push(chunkInsert(
  "funcionarios",
  ["id", "nome", "cargo", "turno"],
  funcionarios,
  (r) => [r.id, sqlStr(r.nome), sqlStr(r.cargo), sqlStr(r.turno)]
));
lines.push("");
lines.push(chunkInsert(
  "combustiveis",
  ["id", "nome", "unidade", "preco_litro", "estoque_minimo"],
  combustiveis,
  (r) => [r.id, sqlStr(r.nome), sqlStr(r.unidade), r.preco.toFixed(2), r.minimo.toFixed(2)]
));
lines.push("");
lines.push(chunkInsert(
  "bombas",
  ["id", "numero", "status"],
  bombas,
  (r) => [r.id, r.numero, sqlStr(r.status)]
));
lines.push("");
lines.push(chunkInsert(
  "fornecedores",
  ["id", "nome", "prazo_medio_dias"],
  fornecedores,
  (r) => [r.id, sqlStr(r.nome), r.prazo]
));
lines.push("");
lines.push(chunkInsert(
  "abastecimentos",
  ["id", "cliente_id", "veiculo_id", "bomba_id", "combustivel_id", "funcionario_id", "data_hora", "litros", "preco_litro", "valor_total", "forma_pagamento", "status"],
  abastecimentos,
  (r) => [
    r.id, r.cliente_id, r.veiculo_id, r.bomba_id, r.combustivel_id, r.funcionario_id,
    sqlStr(r.data_hora), r.litros.toFixed(2), r.preco_litro.toFixed(2), r.valor_total.toFixed(2),
    sqlStr(r.forma_pagamento), sqlStr(r.status)
  ]
));
lines.push("");
lines.push(chunkInsert(
  "atendimentos",
  ["id", "abastecimento_id", "bomba_id", "funcionario_id", "data_hora", "tempo_fila", "tempo_atendimento", "status"],
  atendimentos,
  (r) => [
    r.id, r.abastecimento_id, r.bomba_id, r.funcionario_id, sqlStr(r.data_hora),
    r.tempo_fila, r.tempo_atendimento, sqlStr(r.status)
  ]
));
lines.push("");
lines.push(chunkInsert(
  "ocorrencias_seguranca",
  ["id", "tipo", "local", "gravidade", "data_hora", "descricao", "tempo_resposta", "status"],
  ocorrencias,
  (r) => [
    r.id, sqlStr(r.tipo), sqlStr(r.local), sqlStr(r.gravidade), sqlStr(r.data_hora),
    sqlStr(r.descricao), r.tempo_resposta, sqlStr(r.status)
  ]
));
lines.push("");
lines.push(chunkInsert(
  "estoque_movimentos",
  ["id", "combustivel_id", "fornecedor_id", "data_movimento", "tipo", "quantidade", "observacao"],
  movimentos,
  (r) => [
    r.id, r.combustivel_id, r.fornecedor_id === null ? "NULL" : r.fornecedor_id,
    sqlStr(r.data_movimento), sqlStr(r.tipo), r.quantidade.toFixed(2), sqlStr(r.observacao)
  ]
));
lines.push("");
lines.push(chunkInsert(
  "inspecoes",
  ["id", "funcionario_id", "data_hora", "local", "resultado", "observacao"],
  inspecoes,
  (r) => [
    r.id, r.funcionario_id, sqlStr(r.data_hora), sqlStr(r.local), sqlStr(r.resultado), sqlStr(r.observacao)
  ]
));
lines.push("");
lines.push("SET FOREIGN_KEY_CHECKS = 1;");

const out = path.join(__dirname, "../sql/03_seed.sql");
fs.writeFileSync(out, `${lines.join("\n")}\n`, "utf8");

const inconsistent = abastecimentos.filter((a) => Math.abs(a.valor_total - round2(a.litros * a.preco_litro)) > 0.009);
console.log(`Seed gerado em ${out}`);
console.log(`clientes=${clientes.length} veiculos=${veiculos.length} abastecimentos=${abastecimentos.length} atendimentos=${atendimentos.length} ocorrencias=${ocorrencias.length} movimentos=${movimentos.length}`);
console.log(`inconsistencias valor_total=${inconsistent.length}`);
console.log("litros vendidos (concluídos):", Object.fromEntries(
  combustiveis.map((c) => [c.nome, round2(soldByFuel[c.id])])
));

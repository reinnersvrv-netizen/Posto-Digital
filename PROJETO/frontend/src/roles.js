export const PERMS = {
  master: { dashboards: true, cadastro: true, editar: true, usuarios: true },
  intermediario: { dashboards: true, cadastro: true, editar: true, usuarios: true },
  basico: { dashboards: true, cadastro: true, editar: false, usuarios: false },
  admin: { dashboards: true, cadastro: true, editar: true, usuarios: true },
  gerente: { dashboards: true, cadastro: true, editar: true, usuarios: true },
  secretaria: { dashboards: true, cadastro: true, editar: false, usuarios: false }
};

export const NIVEL_LABEL = {
  master: "Master",
  intermediario: "Intermediário",
  basico: "Básico",
  admin: "Master",
  gerente: "Intermediário",
  secretaria: "Básico"
};

export function can(user, perm) {
  return Boolean(PERMS[user?.nivel]?.[perm]);
}

export function homePath(user) {
  return can(user, "dashboards") ? "/" : "/cadastro";
}

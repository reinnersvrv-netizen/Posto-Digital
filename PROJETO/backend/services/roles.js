export const NIVEIS = ["master", "intermediario", "basico"];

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

export function can(nivel, perm) {
  return Boolean(PERMS[nivel]?.[perm]);
}

export function requirePerm(perm) {
  return (req, res, next) => {
    if (!can(req.user?.nivel, perm)) {
      return res.status(403).json({
        error: true,
        code: "FORBIDDEN",
        message: "Você não tem permissão para esta ação."
      });
    }
    return next();
  };
}

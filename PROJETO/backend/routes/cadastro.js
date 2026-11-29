import { Router } from "express";
import { requirePerm } from "../services/roles.js";
import {
  opcoes,
  cliente,
  veiculo,
  abastecimento,
  ocorrencia,
  estoque,
  putCliente,
  deleteCliente,
  putVeiculo,
  deleteVeiculo,
  putAbastecimento,
  deleteAbastecimento,
  putOcorrencia,
  deleteOcorrencia,
  putEstoque,
  deleteEstoque,
  receita,
  putReceita,
  despesa,
  putDespesa,
  deleteLancamento,
  usuarios,
  postUsuario,
  putUsuario,
  deleteUsuario,
  senhaProvisoria
} from "../controllers/cadastroController.js";

const router = Router();

router.get("/opcoes", opcoes);
router.post("/clientes", cliente);
router.put("/clientes/:id", requirePerm("editar"), putCliente);
router.delete("/clientes/:id", requirePerm("editar"), deleteCliente);
router.post("/veiculos", veiculo);
router.put("/veiculos/:id", requirePerm("editar"), putVeiculo);
router.delete("/veiculos/:id", requirePerm("editar"), deleteVeiculo);
router.post("/abastecimentos", abastecimento);
router.put("/abastecimentos/:id", requirePerm("editar"), putAbastecimento);
router.delete("/abastecimentos/:id", requirePerm("editar"), deleteAbastecimento);
router.post("/ocorrencias", ocorrencia);
router.put("/ocorrencias/:id", requirePerm("editar"), putOcorrencia);
router.delete("/ocorrencias/:id", requirePerm("editar"), deleteOcorrencia);
router.post("/estoque", estoque);
router.put("/estoque/:id", requirePerm("editar"), putEstoque);
router.delete("/estoque/:id", requirePerm("editar"), deleteEstoque);
router.post("/receitas", receita);
router.put("/receitas/:id", requirePerm("editar"), putReceita);
router.delete("/receitas/:id", requirePerm("editar"), deleteLancamento);
router.post("/despesas", despesa);
router.put("/despesas/:id", requirePerm("editar"), putDespesa);
router.delete("/despesas/:id", requirePerm("editar"), deleteLancamento);

router.get("/usuarios", requirePerm("usuarios"), usuarios);
router.post("/usuarios", requirePerm("usuarios"), postUsuario);
router.put("/usuarios/:id", requirePerm("usuarios"), putUsuario);
router.delete("/usuarios/:id", requirePerm("usuarios"), deleteUsuario);
router.post("/usuarios/:id/senha-provisoria", requirePerm("usuarios"), senhaProvisoria);

export default router;

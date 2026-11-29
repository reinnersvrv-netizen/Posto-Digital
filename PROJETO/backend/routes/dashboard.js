import { Router } from "express";
import {
  meta,
  overview,
  customers,
  traffic,
  security,
  logistics,
  faturamento
} from "../controllers/dashboardController.js";

const router = Router();

router.get("/meta", meta);
router.get("/overview", overview);
router.get("/customers", customers);
router.get("/traffic", traffic);
router.get("/security", security);
router.get("/logistics", logistics);
router.get("/faturamento", faturamento);

export default router;

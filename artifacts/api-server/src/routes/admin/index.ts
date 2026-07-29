import { Router, type IRouter } from "express";
import { requireAuth } from "../../middlewares/auth";
import { requireAdmin } from "../../middlewares/require-admin";
import dashboardRouter from "./dashboard";
import analyticsRouter from "./analytics";
import storesRouter from "./stores";
import usersRouter from "./users";
import catalogProductsRouter from "./catalog-products";
import customersRouter from "./customers";
import logsRouter from "./logs";
import emailSettingsRouter from "./email-settings";

const router: IRouter = Router();

router.use(requireAuth, requireAdmin);
router.use(dashboardRouter);
router.use(analyticsRouter);
router.use(storesRouter);
router.use(usersRouter);
router.use(catalogProductsRouter);
router.use(customersRouter);
router.use(logsRouter);
router.use(emailSettingsRouter);

export default router;

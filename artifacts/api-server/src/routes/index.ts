import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import storesRouter from "./stores";
import jobsRouter from "./jobs";
import customersRouter from "./customers";
import emailTemplatesRouter from "./email-templates";
import promotionalCampaignsRouter from "./promotional-campaigns";
import adminRouter from "./admin";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(storesRouter);
router.use(jobsRouter);
router.use(customersRouter);
router.use(emailTemplatesRouter);
router.use(promotionalCampaignsRouter);
router.use("/", adminRouter);

export default router;

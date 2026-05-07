import { Router, type IRouter } from "express";
import healthRouter from "./health";
import camerasRouter from "./cameras";
import detectionsRouter from "./detections";
import alertsRouter from "./alerts";
import dashboardRouter from "./dashboard";
import scanRouter from "./scan";
import scannerRouter from "./scanner";

const router: IRouter = Router();

router.use(healthRouter);
router.use(camerasRouter);
router.use(detectionsRouter);
router.use(alertsRouter);
router.use(dashboardRouter);
router.use(scanRouter);
router.use(scannerRouter);

export default router;

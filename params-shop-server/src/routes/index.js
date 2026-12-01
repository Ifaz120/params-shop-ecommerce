// One router that mounts every module's router under its own path.
// e.g. ProductRoutes is reachable at /api/v1/products
import { Router } from 'express';
import { AuthRoutes } from '../modules/auth/auth.route.js';
import { UserRoutes } from '../modules/user/user.route.js';
import { CategoryRoutes } from '../modules/category/category.route.js';
import { ProductRoutes } from '../modules/product/product.route.js';
import { CartRoutes } from '../modules/cart/cart.route.js';
import { OrderRoutes } from '../modules/order/order.route.js';
import { PaymentRoutes } from '../modules/payment/payment.route.js';
import { SettingsRoutes } from '../modules/settings/settings.route.js';
import { DashboardRoutes } from '../modules/dashboard/dashboard.route.js';
import { UploadRoutes } from '../modules/upload/upload.route.js';
import { ExportRoutes } from '../modules/export/export.route.js';
import { InventoryRoutes } from '../modules/inventory/inventory.route.js';

const router = Router();

const moduleRoutes = [
  { path: '/auth', route: AuthRoutes },
  { path: '/users', route: UserRoutes },
  { path: '/categories', route: CategoryRoutes },
  { path: '/products', route: ProductRoutes },
  { path: '/cart', route: CartRoutes },
  { path: '/orders', route: OrderRoutes },
  { path: '/payments', route: PaymentRoutes },
  { path: '/settings', route: SettingsRoutes },
  { path: '/dashboard', route: DashboardRoutes },
  { path: '/uploads', route: UploadRoutes },
  { path: '/exports', route: ExportRoutes },
  { path: '/inventory', route: InventoryRoutes },
];

moduleRoutes.forEach(({ path, route }) => router.use(path, route));

export default router;

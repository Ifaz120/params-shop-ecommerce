// CONTROLLER = reads req, calls the service, sends the response with sendResponse().
import sendResponse from '../../utils/sendResponse.js';
import { InventoryServices } from './inventory.service.js';

const getInventory = async (req, res) => {
  const { meta, data } = await InventoryServices.getInventory(req.query);
  sendResponse(res, { message: 'Inventory retrieved', meta, data });
};

const setStock = async (req, res) => {
  const data = await InventoryServices.setStock(req.params.variantId, req.body);
  sendResponse(res, { message: 'Stock updated', data });
};

export const InventoryControllers = { getInventory, setStock };

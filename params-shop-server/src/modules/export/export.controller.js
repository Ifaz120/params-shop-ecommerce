// CONTROLLER = reads req, calls the service, sends the response with sendResponse().
// The CSV travels inside the normal JSON answer; the browser turns it into a file. That keeps the
// admin login (Bearer token) and error handling the same as every other request.
import sendResponse from '../../utils/sendResponse.js';
import { ExportServices } from './export.service.js';

const send = (name) => async (req, res) => {
  const data = await ExportServices[name]();
  res.set('Cache-Control', 'no-store'); // personal data: never kept by a browser or proxy cache
  sendResponse(res, { message: 'Export ready', data });
};

export const ExportControllers = {
  orders: send('orders'),
  products: send('products'),
  customers: send('customers'),
};

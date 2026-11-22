// CONTROLLER = reads req, calls the service, sends the response with sendResponse().
import { status as httpStatus } from 'http-status';
import sendResponse from '../../utils/sendResponse.js';
import { ProductServices } from './product.service.js';

const getProducts = async (req, res) => {
  const { meta, data } = await ProductServices.getProducts(req.query);
  sendResponse(res, { message: 'Products retrieved', meta, data });
};

const getAllProductsForAdmin = async (req, res) => {
  const { meta, data } = await ProductServices.getAllProductsForAdmin(req.query);
  sendResponse(res, { message: 'Products retrieved', meta, data });
};

const getProductBySlug = async (req, res) => {
  const product = await ProductServices.getProductBySlug(req.params.slug);
  sendResponse(res, { message: 'Product retrieved', data: product });
};

const createProduct = async (req, res) => {
  const product = await ProductServices.createProduct(req.body);
  sendResponse(res, { statusCode: httpStatus.CREATED, message: 'Product created', data: product });
};

const updateProduct = async (req, res) => {
  const product = await ProductServices.updateProduct(req.params.id, req.body);
  sendResponse(res, { message: 'Product updated', data: product });
};

const deleteProduct = async (req, res) => {
  await ProductServices.deleteProduct(req.params.id);
  sendResponse(res, { message: 'Product deleted', data: null });
};

export const ProductControllers = {
  getProducts,
  getAllProductsForAdmin,
  getProductBySlug,
  createProduct,
  updateProduct,
  deleteProduct,
};

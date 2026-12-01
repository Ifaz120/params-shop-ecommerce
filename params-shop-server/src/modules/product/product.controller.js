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

const getProductByIdForAdmin = async (req, res) => {
  const product = await ProductServices.getProductByIdForAdmin(req.params.id);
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

const bulkSetVisibility = async (req, res) => {
  const result = await ProductServices.bulkSetVisibility(req.body.ids, req.body.isActive);
  sendResponse(res, { message: 'Products updated', data: result });
};

const replaceOptions = async (req, res) => {
  const product = await ProductServices.replaceOptions(req.params.id, req.body);
  sendResponse(res, { message: 'Product options updated', data: product });
};

const addVariant = async (req, res) => {
  const product = await ProductServices.addVariant(req.params.id, req.body);
  sendResponse(res, { statusCode: httpStatus.CREATED, message: 'Variant added', data: product });
};

const updateVariant = async (req, res) => {
  const product = await ProductServices.updateVariant(req.params.id, req.params.variantId, req.body);
  sendResponse(res, { message: 'Variant updated', data: product });
};

const deleteVariant = async (req, res) => {
  const product = await ProductServices.deleteVariant(req.params.id, req.params.variantId);
  sendResponse(res, { message: 'Variant deleted', data: product });
};

const deleteProduct = async (req, res) => {
  await ProductServices.deleteProduct(req.params.id);
  sendResponse(res, { message: 'Product deleted', data: null });
};

export const ProductControllers = {
  getProducts,
  getAllProductsForAdmin,
  getProductBySlug,
  getProductByIdForAdmin,
  createProduct,
  updateProduct,
  bulkSetVisibility,
  replaceOptions,
  addVariant,
  updateVariant,
  deleteVariant,
  deleteProduct,
};

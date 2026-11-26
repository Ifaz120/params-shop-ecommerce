// CONTROLLER = reads req, calls the service, sends the response with sendResponse().
import { status as httpStatus } from 'http-status';
import sendResponse from '../../utils/sendResponse.js';
import { CategoryServices } from './category.service.js';

const createCategory = async (req, res) => {
  const category = await CategoryServices.createCategory(req.body);
  sendResponse(res, { statusCode: httpStatus.CREATED, message: 'Category created', data: category });
};

const getCategories = async (req, res) => {
  const categories = await CategoryServices.getCategories(req.query);
  sendResponse(res, { message: 'Categories retrieved', data: categories });
};

const getCategoryTree = async (req, res) => {
  const tree = await CategoryServices.getCategoryTree();
  sendResponse(res, { message: 'Category tree retrieved', data: tree });
};

const getAllCategoriesForAdmin = async (req, res) => {
  const categories = await CategoryServices.getAllCategoriesForAdmin();
  sendResponse(res, { message: 'Categories retrieved', data: categories });
};

const getCategoryBySlug = async (req, res) => {
  const category = await CategoryServices.getCategoryBySlug(req.params.slug);
  sendResponse(res, { message: 'Category retrieved', data: category });
};

const updateCategory = async (req, res) => {
  const category = await CategoryServices.updateCategory(req.params.id, req.body);
  sendResponse(res, { message: 'Category updated', data: category });
};

const deleteCategory = async (req, res) => {
  await CategoryServices.deleteCategory(req.params.id);
  sendResponse(res, { message: 'Category deleted', data: null });
};

export const CategoryControllers = {
  getCategoryTree,
  createCategory,
  getCategories,
  getAllCategoriesForAdmin,
  getCategoryBySlug,
  updateCategory,
  deleteCategory,
};

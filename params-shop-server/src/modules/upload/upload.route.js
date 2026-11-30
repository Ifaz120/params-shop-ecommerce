// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';
import auth from '../../middlewares/auth.js';
import { USER_ROLE } from '../user/user.constant.js';
import { UploadControllers } from './upload.controller.js';
import receiveImage from './upload.middleware.js';

const router = Router();

// auth comes FIRST, so a stranger's file is never even read.
router.post('/images', auth(USER_ROLE.admin), receiveImage, UploadControllers.uploadImage);

export const UploadRoutes = router;

// CONTROLLER = reads req, calls the service, sends the response with sendResponse().
import sendResponse from '../../utils/sendResponse.js';
import { AuthServices } from './auth.service.js';
import { refreshCookieOptions } from './auth.utils.js';

const googleSignIn = async (req, res) => {
  const { user, accessToken, refreshToken } = await AuthServices.googleSignIn(req.body.credential);
  res.cookie('refreshToken', refreshToken, refreshCookieOptions);
  sendResponse(res, { message: 'Signed in with Google', data: { user, accessToken } });
};

const login = async (req, res) => {
  const { user, accessToken, refreshToken } = await AuthServices.login(req.body);
  res.cookie('refreshToken', refreshToken, refreshCookieOptions);
  sendResponse(res, { message: 'Logged in successfully', data: { user, accessToken } });
};

const refreshToken = async (req, res) => {
  const result = await AuthServices.refreshToken(req.cookies.refreshToken);
  sendResponse(res, { message: 'Access token refreshed', data: result });
};

const logout = async (req, res) => {
  // Clear with the same options it was set with, otherwise the browser keeps it.
  const { maxAge, ...clearOptions } = refreshCookieOptions;
  res.clearCookie('refreshToken', clearOptions);
  sendResponse(res, { message: 'Logged out successfully', data: null });
};

const changePassword = async (req, res) => {
  const { accessToken, refreshToken } = await AuthServices.changePassword(req.user._id, req.body);
  res.cookie('refreshToken', refreshToken, refreshCookieOptions);
  sendResponse(res, { message: 'Password changed successfully', data: { accessToken } });
};

export const AuthControllers = { googleSignIn, login, refreshToken, logout, changePassword };

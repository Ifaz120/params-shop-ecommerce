import jwt from 'jsonwebtoken';

// payload example: { userId, role }
export const createToken = (payload, secret, expiresIn) => jwt.sign(payload, secret, { expiresIn });

export const verifyToken = (token, secret) => jwt.verify(token, secret);

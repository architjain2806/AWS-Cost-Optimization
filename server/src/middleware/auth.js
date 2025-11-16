import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export const auth = (req, _res, next) => {
  const hdr = req.headers.authorization || '';
  const token = hdr.startsWith('Bearer ') ? hdr.slice(7) : null;
  if (!token) return next({ status: 401, message: 'No token' });
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = { id: payload.id, email: payload.email };
    next();
  } catch {
    next({ status: 401, message: 'Invalid token' });
  }
};

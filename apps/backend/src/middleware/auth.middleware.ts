// src/middleware/auth.middleware.ts
import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';
import { UserRole } from '../models/User.model';
import { ApiError } from '../utils/api-error';
import { IRequest } from '../types/request';
import { logger } from '../utils/logger';

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {

    let token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      token = req.cookies?.accessToken;
    }

    if (!token) {
      throw new ApiError(401, 'Authentication required');
    }

    const decoded = await authService.verifyToken(token);

    (req as IRequest).user = {
      userId: decoded.userId.toString(),
      email: decoded.email,
      role: decoded.role,
    };
    next();
  } catch (error) {
    next(error);
  }
};

export const authorize = (allowedRoles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const user = (req as IRequest).user;
      if (!user) {
        throw new ApiError(401, 'Authentication required');
      }

      if (!allowedRoles.includes(user.role as UserRole)) {
        logger.warn(`Access denied for user ${user.email} with role ${user.role}`);
        throw new ApiError(403, 'Insufficient permissions');
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

// ✅ میدلورهای کمکی اضافی
export const isAdmin = authorize([UserRole.ADMIN]);
export const isVendor = authorize([UserRole.VENDOR]);
export const isCustomer = authorize([UserRole.CUSTOMER]);
export const isAdminOrVendor = authorize([UserRole.ADMIN, UserRole.VENDOR]);
// src/controllers/auth.controller.ts
import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';
import { ApiError } from '../utils/api-error'; 
import { IRequest } from '../types/request'; 
import { validateRegister, validateLogin } from '../validators/auth.validator'; 

export class AuthController {
  private static instance: AuthController;

  private constructor() {}

  public static getInstance(): AuthController {
    if (!AuthController.instance) {
      AuthController.instance = new AuthController();
    }
    return AuthController.instance;
  }

  public register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validatedData = validateRegister(req.body);
      const { user, tokens } = await authService.register(validatedData);

      this.setAuthCookies(res, tokens);

      res.status(201).json({
        success: true,
        data: {
          user,
          accessToken: tokens.accessToken,
        },
        message: 'User registered successfully',
      });
    } catch (error) {
      next(error);
    }
  };

  public login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validatedData = validateLogin(req.body);
      const { user, tokens } = await authService.login(validatedData);

      this.setAuthCookies(res, tokens);

      res.status(200).json({
        success: true,
        data: {
          user,
          accessToken: tokens.accessToken,
        },
        message: 'Login successful',
      });
    } catch (error) {
      next(error);
    }
  };

  public refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const refreshToken = req.cookies?.refreshToken;
      if (!refreshToken) {
        throw new ApiError(401, 'Refresh token required');
      }

      const tokens = await authService.refreshTokens(refreshToken);
      this.setAuthCookies(res, tokens);

      res.status(200).json({
        success: true,
        data: {
          accessToken: tokens.accessToken,
        },
        message: 'Tokens refreshed successfully',
      });
    } catch (error) {
      next(error);
    }
  };

  public logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = (req as IRequest).user?.userId;
      if (userId) {
        await authService.logout(userId);
      }

      this.clearAuthCookies(res);

      res.status(200).json({
        success: true,
        message: 'Logout successful',
      });
    } catch (error) {
      next(error);
    }
  };

  public me = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = (req as IRequest).user?.userId;
      if (!userId) {
        throw new ApiError(401, 'Authentication required');
      }

      const { User } = await import('../models/User.model');
      // ✅ تبدیل به string با toString()
      const user = await User.findById(userId.toString());
      if (!user) {
        throw new ApiError(404, 'User not found');
      }

      res.status(200).json({
        success: true,
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  };

  private setAuthCookies(res: Response, tokens: { accessToken: string; refreshToken: string }): void {
    const isProduction = process.env.NODE_ENV === 'production';

    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'strict' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/api/auth/refresh',
    });

    res.cookie('accessToken', tokens.accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'strict' : 'lax',
      maxAge: 15 * 60 * 1000,
      path: '/api',
    });
  }

  private clearAuthCookies(res: Response): void {
    res.clearCookie('refreshToken', {
      path: '/api/auth/refresh',
    });
    res.clearCookie('accessToken', {
      path: '/api',
    });
  }
}

export const authController = AuthController.getInstance();
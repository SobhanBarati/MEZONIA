// src/services/auth.service.ts
import jwt from 'jsonwebtoken';
import { User, IUser, UserStatus, UserRole } from '../models/User.model';
import { ApiError } from '../utils/api-error';
import { logger } from '../utils/logger';

interface ITokenPayload {
  userId: string;
  email: string;
  role: UserRole;
}

interface IAuthTokens {
  accessToken: string;
  refreshToken: string;
}

interface IRegisterInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
}

interface ILoginInput {
  email: string;
  password: string;
}

export class AuthService {
  private static instance: AuthService;

  private constructor() {}

  public static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  public async register(input: IRegisterInput): Promise<{ user: IUser; tokens: IAuthTokens }> {
    const existingUser = await User.findOne({ email: input.email });
    if (existingUser) {
      throw new ApiError(409, 'User with this email already exists');
    }

    const user = new User({
      ...input,
      status: UserStatus.PENDING_VERIFICATION,
      role: UserRole.CUSTOMER,
    });

    await user.save();

    const tokens = this.generateTokens(user);

    // Store refresh token in database
    user.refreshToken = tokens.refreshToken;
    await user.save({ validateBeforeSave: false });

    logger.info(`User registered successfully: ${user.email}`);

    return { user, tokens };
  }

  public async login(input: ILoginInput): Promise<{ user: IUser; tokens: IAuthTokens }> {
    const user = await User.findOne({ email: input.email }).select('+password');
    if (!user) {
      throw new ApiError(401, 'Invalid email or password');
    }

    if (user.status === UserStatus.SUSPENDED) {
      throw new ApiError(403, 'Account has been suspended');
    }

    if (user.status === UserStatus.INACTIVE) {
      throw new ApiError(403, 'Account is inactive');
    }

    const isPasswordValid = await user.comparePassword(input.password);
    if (!isPasswordValid) {
      throw new ApiError(401, 'Invalid email or password');
    }

    const tokens = this.generateTokens(user);

    // Update user
    user.refreshToken = tokens.refreshToken;
    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    logger.info(`User logged in successfully: ${user.email}`);

    return { user, tokens };
  }

  public async refreshTokens(refreshToken: string): Promise<IAuthTokens> {
    try {
      const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET!) as ITokenPayload;

      const user = await User.findById(decoded.userId).select('+refreshToken');
      if (!user) {
        throw new ApiError(401, 'User not found');
      }

      if (user.refreshToken !== refreshToken) {
        throw new ApiError(401, 'Invalid refresh token');
      }

      const tokens = this.generateTokens(user);

      user.refreshToken = tokens.refreshToken;
      await user.save({ validateBeforeSave: false });

      return tokens;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new ApiError(401, 'Refresh token expired');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new ApiError(401, 'Invalid refresh token');
      }
      throw error;
    }
  }

  public async logout(userId: string): Promise<void> {
    const user = await User.findById(userId);
    if (user) {
      user.refreshToken = undefined;
      await user.save({ validateBeforeSave: false });
    }
  }

  private generateTokens(user: IUser): IAuthTokens {
    // ✅ استفاده از _id به جای id
    const payload: ITokenPayload = {
      userId: user._id.toString(), // ✅ تغییر اینجا
      email: user.email,
      role: user.role,
    };

    const accessToken = jwt.sign(
      payload, 
      process.env.JWT_ACCESS_SECRET!, 
      { 
        expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m' 
      } as any
    );

    const refreshToken = jwt.sign(
      payload, 
      process.env.JWT_REFRESH_SECRET!, 
      { 
        expiresIn: process.env.JWT_REFRESH_EXPIRY || '7d' 
      } as any
    );

    return { accessToken, refreshToken };
  }

  public async verifyToken(token: string): Promise<ITokenPayload> {
    try {
      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET!) as ITokenPayload;
      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new ApiError(401, 'Access token expired');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new ApiError(401, 'Invalid access token');
      }
      throw error;
    }
  }
}

export const authService = AuthService.getInstance();
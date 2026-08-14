import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/api-error';
import { logger } from '../utils/logger';
import mongoose from 'mongoose';

export const errorHandler = (
  error: Error | ApiError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  let statusCode = 500;
  let message = 'Internal server error';
  let errors: any = undefined;

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
    errors = error.errors;
  } else if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = 'Validation error';
    errors = Object.values(error.errors).map((err) => ({
      field: err.path,
      message: err.message,
    }));
  } else if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid ${error.path}: ${error.value}`;
  } else if ((error as any).code === 11000) {
    statusCode = 409;
    message = 'Duplicate key error';
    const field = Object.keys((error as any).keyPattern)[0];
    errors = [{ field, message: `${field} already exists` }];
  }

  // Log error
  if (statusCode >= 500) {
    logger.error(`Unhandled error: ${error.stack || error.message}`);
  } else {
    logger.warn(`Handled error: ${error.message}`);
  }

  res.status(statusCode).json({
    success: false,
    message,
    errors,
    ...(process.env.NODE_ENV === 'development' && {
      stack: error.stack,
    }),
  });
};
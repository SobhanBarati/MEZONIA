// src/types/request.ts
import { Request } from 'express';
import { Types } from 'mongoose';

export interface IUserPayload {
  userId: string;
  email: string;
  role: string;
}

export interface IRequest extends Request {
  user?: IUserPayload;
}

import { User } from './models';

declare global {
  namespace Express {
    interface Request {
      user?: User;
      sessionID?: string;
      rawBody?: Buffer;
    }
  }
}

export {};
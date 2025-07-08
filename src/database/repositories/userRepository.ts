import db from '../connection';
import { User } from '@iamtouchskyer/math-project-types';

export class UserRepository {
  async findById(id: number): Promise<User | null> {
    const user = await db('users').where('id', id).first();
    return user || null;
  }
  
  async findByEmail(email: string): Promise<User | null> {
    const user = await db('users').where('email', email).first();
    return user || null;
  }
  
  async create(userData: Partial<User>): Promise<User> {
    const [id] = await db('users').insert({
      ...userData,
      created_at: new Date().toISOString()
    });
    return this.findById(id)!;
  }
  
  async update(id: number, updates: Partial<User>): Promise<User | null> {
    await db('users').where('id', id).update({
      ...updates,
      updated_at: new Date().toISOString()
    });
    return this.findById(id);
  }
  
  async findAdmins(): Promise<User[]> {
    return db('users').where('is_admin', true);
  }
  
  async findPaginated(offset: number, limit: number): Promise<User[]> {
    return db('users')
      .offset(offset)
      .limit(limit)
      .orderBy('created_at', 'desc');
  }
}

export default new UserRepository();
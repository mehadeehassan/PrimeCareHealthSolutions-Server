import mongoose from 'mongoose';
import { escapeRegex } from '../Common/Validate.js';

// Better Auth owns the `user` collection. These helpers power the admin user
// list and dashboard counts. Account credentials stay with Better Auth; only
// profile/role fields are written here.
const projection = {
  _id: 1,
  id: 1,
  name: 1,
  email: 1,
  emailVerified: 1,
  image: 1,
  role: 1,
  banned: 1,
  banReason: 1,
  banExpires: 1,
  phone: 1,
  createdAt: 1,
  updatedAt: 1,
};

function usersCollection() {
  if (!mongoose.connection.db) {
    throw new Error('MongoDB connection is not ready.');
  }
  return mongoose.connection.db.collection('user');
}

function idQuery(id) {
  const query = [{ id }];
  if (mongoose.isValidObjectId(id)) query.push({ _id: new mongoose.Types.ObjectId(id) });
  return { $or: query };
}

function buildQuery(filters = {}) {
  const conditions = [];
  if (filters.role) conditions.push({ role: filters.role });
  if (filters.status === 'suspended') conditions.push({ banned: true });
  if (filters.status === 'active') conditions.push({ banned: { $ne: true } });
  if (filters.search) {
    const expression = { $regex: escapeRegex(filters.search), $options: 'i' };
    conditions.push({ $or: [{ name: expression }, { email: expression }] });
  }
  return conditions.length ? { $and: conditions } : {};
}

function serializeUser(doc) {
  return {
    id: doc.id || String(doc._id),
    name: doc.name || '',
    email: doc.email || '',
    emailVerified: Boolean(doc.emailVerified),
    image: doc.image || '',
    role: doc.role || '',
    phone: doc.phone || '',
    banned: doc.banned === true,
    banReason: doc.banReason || '',
    banExpires: doc.banExpires || null,
    createdAt: doc.createdAt || null,
    updatedAt: doc.updatedAt || null,
  };
}

export const UserRepository = {
  async list(filters, { skip, limit }) {
    const query = buildQuery(filters);
    const [items, total] = await Promise.all([
      usersCollection()
        .find(query, { projection })
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .toArray(),
      usersCollection().countDocuments(query),
    ]);
    return { items: items.map(serializeUser), total };
  },
  async findById(id) {
    const doc = await usersCollection().findOne(idQuery(id), { projection });
    return doc ? serializeUser(doc) : null;
  },
  async findByEmail(email) {
    const doc = await usersCollection().findOne(
      { email: String(email).toLowerCase() },
      { projection },
    );
    return doc ? serializeUser(doc) : null;
  },
  async countByRole(role) {
    return usersCollection().countDocuments({ role });
  },
  async countActiveByRole(role) {
    return usersCollection().countDocuments({ role, banned: { $ne: true } });
  },
  async updateRole(id, role) {
    return UserRepository.updateUser(id, { role });
  },
  async updateUser(id, data) {
    const result = await usersCollection().updateOne(idQuery(id), {
      $set: { ...data, updatedAt: new Date() },
    });
    return result.matchedCount > 0;
  },
  async countAll() {
    return usersCollection().countDocuments({});
  },
  async countActiveAdmins() {
    return usersCollection().countDocuments({
      role: { $in: ['admin', 'super_admin'] },
      banned: { $ne: true },
    });
  },
};

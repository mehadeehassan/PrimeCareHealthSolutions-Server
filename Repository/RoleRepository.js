import { Role } from '../Models/RoleModel.js';

export const RoleRepository = {
  create(data) {
    return Role.create(data);
  },
  findByName(name) {
    return Role.findOne({ name });
  },
  findByNames(names) {
    return names.length ? Role.find({ name: { $in: names } }) : [];
  },
  findById(id) {
    return Role.findById(id);
  },
  list() {
    return Role.find({}).sort({ isSystem: -1, name: 1 });
  },
  update(name, data) {
    return Role.findOneAndUpdate({ name }, { $set: data }, { returnDocument: 'after', runValidators: true });
  },
  delete(name) {
    return Role.findOneAndDelete({ name });
  },
};

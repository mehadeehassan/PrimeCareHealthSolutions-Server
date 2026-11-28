import { Setting } from '../Models/SettingModel.js';

export const SettingRepository = {
  find() {
    return Setting.findOne({ key: 'settings' });
  },
  createDefault(data) {
    return Setting.create({ key: 'settings', ...data });
  },
  update(data) {
    return Setting.findOneAndUpdate(
      { key: 'settings' },
      { $set: data },
      { returnDocument: 'after', upsert: true, runValidators: true },
    );
  },
};

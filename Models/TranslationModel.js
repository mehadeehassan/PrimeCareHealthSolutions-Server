import mongoose from 'mongoose';

const translationSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, immutable: true },
    messages: { type: mongoose.Schema.Types.Mixed, required: true },
    sourceHash: { type: String, default: '' },
    updatedBy: { type: String, default: '' },
  },
  {
    collection: 'translations',
    timestamps: true,
    versionKey: false,
    minimize: false,
  },
);

export const Translation =
  mongoose.models.Translation || mongoose.model('Translation', translationSchema);

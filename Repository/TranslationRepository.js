import { Translation } from '../Models/TranslationModel.js';

const CATALOG_KEY = 'messages';

export const TranslationRepository = {
  findCatalog() {
    return Translation.findOne({ key: CATALOG_KEY })
      .select('messages sourceHash updatedAt')
      .lean();
  },
  replaceCatalog(messages, actorId) {
    return Translation.findOneAndUpdate(
      { key: CATALOG_KEY },
      { $set: { messages, updatedBy: actorId } },
      { returnDocument: 'after', runValidators: true },
    )
      .select('messages sourceHash updatedAt')
      .lean();
  },
};

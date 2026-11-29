import { AppError } from '../Utils/AppError.js';
import { TranslationRepository } from '../Repository/TranslationRepository.js';
import { ensureFound } from './ActivityLogService.js';

export const TranslationService = {
  async getPublic(locale) {
    const catalog = ensureFound(
      await TranslationRepository.findCatalog(),
      'Translation catalog',
    );
    const messages = catalog.messages?.[locale];
    if (!messages || typeof messages !== 'object' || Array.isArray(messages)) {
      throw new AppError(503, 'The requested translation catalog is unavailable.');
    }
    return { locale, messages, updatedAt: catalog.updatedAt };
  },

  async getAdmin() {
    const catalog = ensureFound(
      await TranslationRepository.findCatalog(),
      'Translation catalog',
    );
    return { messages: catalog.messages, updatedAt: catalog.updatedAt };
  },

  async update(messages, actorId) {
    const catalog = await TranslationRepository.replaceCatalog(messages, actorId);
    if (!catalog) throw new AppError(503, 'The translation catalog is not initialized.');
    return { messages: catalog.messages, updatedAt: catalog.updatedAt };
  },
};

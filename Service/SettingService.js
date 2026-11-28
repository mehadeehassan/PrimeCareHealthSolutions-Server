import { SettingRepository } from '../Repository/SettingRepository.js';

const DEFAULT_SETTINGS = {
  centerName: 'PrimeCare Health Solutions',
  address: {
    en: 'Kazi Tower, 60, SSK Road, Feni, 3900, Bangladesh',
    bn: 'কাজী টাওয়ার, ৬০, এসএসকে রোড, ফেনী, ৩৯০০, বাংলাদেশ',
  },
  phone: '',
  whatsapp: '',
  email: '',
  openingHours: [],
  socialLinks: {},
  logo: { url: '', publicId: '' },
  favicon: { url: '', publicId: '' },
  defaultLanguage: 'en',
  testCatalogDefaultSort: 'recommended',
  currency: 'BDT',
  mapLink:
    'https://www.google.com/maps/search/?api=1&query=Kazi+Tower+60+SSK+Road+Feni+3900+Bangladesh',
};

export const SettingService = {
  async getOrCreate() {
    const existing = await SettingRepository.find();
    if (existing) return existing;
    try {
      return await SettingRepository.createDefault(DEFAULT_SETTINGS);
    } catch (error) {
      // Another request may have created the singleton at the same time.
      if (error?.code === 11000) return SettingRepository.find();
      throw error;
    }
  },

  async getAdmin() {
    return SettingService.getOrCreate();
  },

  async getPublic() {
    const settings = await SettingService.getOrCreate();
    const json = settings.toJSON();
    return {
      centerName: json.centerName,
      address: json.address,
      phone: json.phone,
      whatsapp: json.whatsapp,
      email: json.email,
      openingHours: json.openingHours,
      socialLinks: json.socialLinks,
      logo: json.logo,
      favicon: json.favicon,
      defaultLanguage: json.defaultLanguage,
      testCatalogDefaultSort: json.testCatalogDefaultSort,
      currency: json.currency,
      mapLink: json.mapLink,
    };
  },

  async update(payload, actor) {
    const current = await SettingService.getOrCreate();
    const plain = current.toObject();
    const update = { ...payload, updatedBy: actor.id };

    // PATCH semantics: merge nested objects instead of replacing the whole
    // address/social links when only one field is supplied.
    if (payload.address) {
      update.address = { ...plain.address, ...payload.address };
    }
    if (payload.socialLinks) {
      update.socialLinks = { ...plain.socialLinks, ...payload.socialLinks };
    }

    return SettingRepository.update(update);
  },
};

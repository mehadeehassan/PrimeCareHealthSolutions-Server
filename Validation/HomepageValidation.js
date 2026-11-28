import {
  arrayField,
  enumField,
  imageField,
  isObjectId,
  isRecord,
  localizedField,
  numberField,
  seoField,
  stringField,
  validateBody,
} from '../Common/Validate.js';
import { CONTENT_STATUSES, HOME_SECTION_KEYS } from '../Config/Constants.js';

function objectIdArray(field, maxItems = 50) {
  return (value) => {
    if (value === undefined) return { value: undefined };
    if (!Array.isArray(value)) return { error: `${field} must be an array.` };
    if (value.length > maxItems) {
      return { error: `${field} may contain at most ${maxItems} items.` };
    }
    for (const id of value) {
      if (!isObjectId(id)) return { error: `${field} must contain valid ids.` };
    }
    return { value: [...new Set(value)] };
  };
}

function heroRule(value) {
  if (value === undefined) return { value: undefined };
  if (!isRecord(value)) return { error: 'hero must be an object.' };
  const title = localizedField('hero.title', { max: 200 })(value.title);
  if (title.error) return title;
  const subtitle = localizedField('hero.subtitle', { max: 300 })(value.subtitle);
  if (subtitle.error) return subtitle;
  const description = localizedField('hero.description', { max: 2000 })(value.description);
  if (description.error) return description;
  const image = imageField('hero.image')(value.image);
  if (image.error) return image;
  const imageAlt = localizedField('hero.imageAlt', { max: 300 })(value.imageAlt);
  if (imageAlt.error) return imageAlt;
  const ctaLabel = localizedField('hero.ctaLabel', { max: 100 })(value.ctaLabel);
  if (ctaLabel.error) return ctaLabel;
  const ctaLink = stringField('hero.ctaLink', { max: 500 })(value.ctaLink);
  if (ctaLink.error) return ctaLink;
  const secondaryCtaLabel = localizedField('hero.secondaryCtaLabel', { max: 100 })(value.secondaryCtaLabel);
  if (secondaryCtaLabel.error) return secondaryCtaLabel;
  const secondaryCtaLink = stringField('hero.secondaryCtaLink', { max: 500 })(value.secondaryCtaLink);
  if (secondaryCtaLink.error) return secondaryCtaLink;
  return {
    value: {
      title: title.value || { en: '', bn: '' },
      subtitle: subtitle.value || { en: '', bn: '' },
      description: description.value || { en: '', bn: '' },
      image: image.value || { url: '', publicId: '' },
      imageAlt: imageAlt.value || { en: '', bn: '' },
      ctaLabel: ctaLabel.value || { en: '', bn: '' },
      ctaLink: ctaLink.value || '',
      secondaryCtaLabel: secondaryCtaLabel.value || { en: '', bn: '' },
      secondaryCtaLink: secondaryCtaLink.value || '',
    },
  };
}

function aboutRule(value) {
  if (value === undefined) return { value: undefined };
  if (!isRecord(value)) return { error: 'about must be an object.' };
  const overview = localizedField('about.overview', { max: 4000 })(value.overview);
  if (overview.error) return overview;
  const mission = localizedField('about.mission', { max: 2000 })(value.mission);
  if (mission.error) return mission;
  const vision = localizedField('about.vision', { max: 2000 })(value.vision);
  if (vision.error) return vision;
  const image = imageField('about.image')(value.image);
  if (image.error) return image;
  const imageAlt = localizedField('about.imageAlt', { max: 300 })(value.imageAlt);
  if (imageAlt.error) return imageAlt;
  return { value: { overview: overview.value || { en: '', bn: '' }, mission: mission.value || { en: '', bn: '' }, vision: vision.value || { en: '', bn: '' }, image: image.value || { url: '', publicId: '' }, imageAlt: imageAlt.value || { en: '', bn: '' } } };
}

function healthPackageItem(value) {
  if (!isRecord(value)) return { error: 'must be an object.' };
  const slug = stringField('slug', { required: true, max: 120 })(value.slug);
  if (slug.error || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.value || '')) return { error: slug.error || 'slug must be lowercase and URL-safe.' };
  const name = localizedField('name', { required: true, max: 200 })(value.name);
  if (name.error) return name;
  const audience = localizedField('audience', { max: 500 })(value.audience);
  if (audience.error) return audience;
  const description = localizedField('description', { max: 1000 })(value.description);
  if (description.error) return description;
  const details = localizedField('details', { max: 2000 })(value.details);
  if (details.error) return details;
  const image = imageField('image', { required: true })(value.image);
  if (image.error) return image;
  const tests = objectIdArray('tests', 30)(value.tests ?? []);
  if (tests.error) return tests;
  if (!tests.value.length) return { error: 'at least one included test is required.' };
  const price = numberField('price', { required: true, min: 0, max: 10000000, integer: true })(value.price);
  if (price.error) return price;
  const discountPrice = numberField('discountPrice', { min: 0, max: 10000000, integer: true })(value.discountPrice);
  if (discountPrice.error) return discountPrice;
  if (discountPrice.value !== undefined && discountPrice.value > price.value) return { error: 'discountPrice cannot exceed price.' };
  const status = enumField('status', CONTENT_STATUSES)(value.status ?? 'draft');
  if (status.error) return status;
  const displayOrder = numberField('displayOrder', { min: 0, max: 100000, integer: true })(value.displayOrder ?? 0);
  if (displayOrder.error) return displayOrder;
  return { value: { slug: slug.value, name: name.value, audience: audience.value || { en: '', bn: '' }, description: description.value || { en: '', bn: '' }, details: details.value || { en: '', bn: '' }, image: image.value, tests: tests.value, price: price.value, discountPrice: discountPrice.value ?? null, status: status.value, displayOrder: displayOrder.value ?? 0 } };
}

function healthPackagesRule(value) {
  const result = arrayField('healthPackages', healthPackageItem, { maxItems: 30 })(value);
  if (result.error || !result.value) return result;
  const slugs = result.value.map((item) => item.slug);
  if (new Set(slugs).size !== slugs.length) return { error: 'healthPackages contains duplicate slugs.' };
  return result;
}

function doctorHeroSlidesRule(value) {
  if (value === undefined) return { value: undefined };
  if (!Array.isArray(value)) return { error: 'doctorHeroSlides must be an array.' };
  if (value.length > 8) return { error: 'doctorHeroSlides may contain at most 8 items.' };

  const seenDoctors = new Set();
  const slides = [];
  for (const [index, slide] of value.entries()) {
    if (!isRecord(slide)) return { error: `doctorHeroSlides[${index}] must be an object.` };
    if (!isObjectId(slide.doctor)) return { error: `doctorHeroSlides[${index}].doctor must be a valid doctor id.` };
    if (seenDoctors.has(slide.doctor)) return { error: 'doctorHeroSlides cannot contain a doctor more than once.' };
    seenDoctors.add(slide.doctor);
    if (slide.enabled !== undefined && typeof slide.enabled !== 'boolean') {
      return { error: `doctorHeroSlides[${index}].enabled must be true or false.` };
    }
    const description = localizedField(`doctorHeroSlides[${index}].description`, { max: 1000 })(slide.description);
    if (description.error) return description;
    const displayOrder = numberField(`doctorHeroSlides[${index}].displayOrder`, { min: 0, max: 8, integer: true })(slide.displayOrder ?? index);
    if (displayOrder.error) return displayOrder;
    slides.push({
      doctor: slide.doctor,
      description: description.value || { en: '', bn: '' },
      enabled: slide.enabled ?? true,
      displayOrder: displayOrder.value ?? index,
    });
  }
  return { value: slides };
}

function featureItem(value) {
  if (!isRecord(value)) return { error: 'must be an object.' };
  const title = localizedField('title', { max: 200 })(value.title);
  if (title.error) return title;
  const description = localizedField('description', { max: 1000 })(value.description);
  if (description.error) return description;
  const icon = stringField('icon', { max: 200 })(value.icon);
  if (icon.error) return icon;
  return {
    value: {
      title: title.value || { en: '', bn: '' },
      description: description.value || { en: '', bn: '' },
      icon: icon.value || '',
    },
  };
}

function sectionOrderRule(value) {
  if (value === undefined) return { value: undefined };
  if (!Array.isArray(value)) return { error: 'sectionOrder must be an array.' };
  const cleaned = [];
  for (const key of value) {
    if (!HOME_SECTION_KEYS.includes(key)) {
      return { error: `sectionOrder may only contain: ${HOME_SECTION_KEYS.join(', ')}.` };
    }
    if (!cleaned.includes(key)) cleaned.push(key);
  }
  return { value: cleaned };
}

function navigationRule(value) {
  const result = arrayField('navigation', (item) => {
    if (!isRecord(item)) return { error: 'must be an object.' };
    const label = localizedField('label', { required: true, max: 80 })(item.label);
    if (label.error) return label;
    const href = stringField('href', { required: true, max: 250 })(item.href);
    if (href.error) return href;
    if (!/^\/(?!\/)[A-Za-z0-9/_-]*$/.test(href.value || '')) return { error: 'href must be an internal website path.' };
    if (item.enabled !== undefined && typeof item.enabled !== 'boolean') return { error: 'enabled must be a boolean.' };
    const displayOrder = numberField('displayOrder', { min: 0, max: 1000, integer: true })(item.displayOrder ?? 0);
    if (displayOrder.error) return displayOrder;
    return { value: { label: label.value, href: href.value, enabled: item.enabled ?? true, displayOrder: displayOrder.value ?? 0 } };
  }, { maxItems: 20 })(value);
  if (result.error || !result.value) return result;
  const hrefs = result.value.map((item) => item.href);
  if (new Set(hrefs).size !== hrefs.length) return { error: 'navigation paths must be unique.' };
  return result;
}

const homepageRules = {
  hero: heroRule,
  about: aboutRule,
  seo: seoField('seo'),
  healthPackages: healthPackagesRule,
  featuredDoctors: objectIdArray('featuredDoctors'),
  doctorHeroSlides: doctorHeroSlidesRule,
  navigation: navigationRule,
  featuredTests: objectIdArray('featuredTests'),
  services: objectIdArray('services'),
  whyChooseUs: arrayField('whyChooseUs', featureItem, { maxItems: 20 }),
  facilities: arrayField('facilities', featureItem, { maxItems: 20 }),
  gallery: objectIdArray('gallery'),
  testimonials: objectIdArray('testimonials'),
  faqs: objectIdArray('faqs'),
  sectionOrder: sectionOrderRule,
  status: enumField('status', CONTENT_STATUSES),
};

export function validateHomepageUpdate(body) {
  const result = validateBody(body, homepageRules);
  if (result.error) return result;
  if (Object.keys(result.value).length === 0) {
    return { error: 'At least one homepage field is required.' };
  }
  return result;
}

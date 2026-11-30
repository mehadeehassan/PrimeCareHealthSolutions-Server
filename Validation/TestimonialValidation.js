import {
  booleanField,
  emailField,
  enumField,
  imageField,
  isRecord,
  localizedField,
  numberField,
  stringField,
  validateBody,
  validateObjectIdParam,
} from '../Common/Validate.js';
import {
  queryBoolean,
  queryDate,
  queryEnum,
  queryPagination,
  querySort,
  queryText,
} from './QueryValidation.js';

const testimonialRules = {
  name: stringField('name', { required: true, min: 2, max: 120 }),
  designation: localizedField('designation', { max: 200 }),
  message: localizedField('message', { required: true, max: 3000 }),
  rating: numberField('rating', { min: 1, max: 5, integer: true }),
  image: imageField('image'),
  displayOrder: numberField('displayOrder', { min: 0, max: 100000, integer: true }),
};

export function validateTestimonialListQuery(query, _req, { publicOnly = false } = {}) {
  const pagination = queryPagination(query);
  const search = queryText(query.search, 'search', { max: 120 });
  const isVisible = publicOnly
    ? { value: true }
    : queryBoolean(query.isVisible, 'isVisible');
  const status = publicOnly
    ? { value: undefined }
    : queryEnum(query.status, 'status', ['pending', 'approved', 'rejected']);
  // The admin table supports rating and submission-date filters. Public
  // listing intentionally ignores every moderation-oriented filter.
  const rating = publicOnly
    ? { value: undefined }
    : queryEnum(query.rating, 'rating', ['1', '2', '3', '4', '5']);
  const from = publicOnly ? { value: undefined } : queryDate(query.from, 'from');
  const to = publicOnly ? { value: undefined } : queryDate(query.to, 'to');
  if (search.error) return search;
  if (isVisible.error) return isVisible;
  if (status.error) return status;
  if (rating.error) return rating;
  if (from.error) return from;
  if (to.error) return to;
  if (from.value && to.value && from.value > to.value) {
    return { error: 'from must be before to.' };
  }
  return {
    value: {
      ...pagination,
      search: search.value,
      isVisible: isVisible.value,
      status: status.value,
      rating: rating.value === undefined ? undefined : Number(rating.value),
      from: from.value,
      to: to.value,
      publicOnly,
      sort: querySort(
        query,
        {
          displayOrder: 'displayOrder',
          name: 'name',
          createdAt: 'createdAt',
          submittedAt: 'submittedAt',
        },
        { displayOrder: 1, submittedAt: -1, _id: 1 },
      ),
    },
  };
}

const testimonialUpdateRules = {
  ...testimonialRules,
  message: localizedField('message', { max: 3000 }),
};

export function validateCreateTestimonial(body) {
  const allowedFields = new Set([...Object.keys(testimonialRules), 'publicationConsent']);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be an object.' };
  }
  if (Object.keys(body).some((key) => !allowedFields.has(key))) {
    return { error: 'Unsupported testimonial field.' };
  }
  if (body.publicationConsent !== true) {
    return { error: 'Documented patient publication consent must be confirmed.' };
  }
  const result = validateBody(body, testimonialRules);
  if (result.error) return result;
  return { value: { ...result.value, publicationConsent: true } };
}

export function validateUpdateTestimonial(body) {
  const result = validateBody(body, testimonialUpdateRules);
  if (result.error) return result;
  if (Object.keys(result.value).length === 0) {
    return { error: 'At least one editable field is required.' };
  }
  return result;
}

export function validateTestimonialVisibility(body) {
  if (typeof body?.isVisible !== 'boolean') {
    return { error: 'isVisible must be true or false.' };
  }
  return { value: { isVisible: body.isVisible } };
}

export function validatePublicTestimonial(body) {
  const allowedFields = new Set(['name', 'email', 'rating', 'message', 'publicationConsent', 'locale', 'website']);
  if (body && typeof body === 'object' && Object.keys(body).some((key) => !allowedFields.has(key))) {
    return { error: 'Unsupported testimonial submission field.' };
  }
  if (typeof body?.publicationConsent !== 'boolean' || body.publicationConsent !== true) {
    return { error: 'Publication consent is required.' };
  }

  const name = stringField('name', { required: true, min: 2, max: 120 })(body.name);
  if (name.error) return name;
  const rating = numberField('rating', { required: true, min: 1, max: 5, integer: true })(body.rating);
  if (rating.error) return rating;
  const message = stringField('message', { required: true, min: 10, max: 3000 })(body.message);
  if (message.error) return message;
  const email = emailField('email')(body.email);
  if (email.error) return email;
  if (email.value && email.value.length > 254) return { error: 'email must be at most 254 characters.' };
  const locale = enumField('locale', ['en', 'bn'], { required: true })(body.locale);
  if (locale.error) return locale;
  const website = stringField('website', { max: 200 })(body.website);
  if (website.error) return website;

  if (website.value) return { error: 'Unable to accept this submission.' };

  return {
    value: {
      name: name.value,
      rating: rating.value,
      message: message.value,
      email: email.value,
      locale: locale.value,
      publicationConsent: true,
    },
  };
}

export function validateTestimonialModeration(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be an object.' };
  }
  const keys = Object.keys(body);
  if (keys.some((key) => !['status', 'isVisible', 'rejectionReason'].includes(key))) {
    return { error: 'Unsupported moderation field.' };
  }
  if (Object.hasOwn(body, 'status') && Object.hasOwn(body, 'isVisible')) {
    return { error: 'Approval and publication must be changed separately.' };
  }
  if (Object.hasOwn(body, 'status')) {
    const status = enumField('status', ['pending', 'approved', 'rejected'], { required: true })(body.status);
    if (status.error) return status;
    const reason = stringField('rejectionReason', { max: 1000, min: status.value === 'rejected' ? 2 : 0 })(body.rejectionReason);
    if (reason.error) return reason;
    if (status.value === 'rejected' && !reason.value) {
      return { error: 'A rejection reason is required.' };
    }
    return { value: { status: status.value, rejectionReason: reason.value ?? '' } };
  }
  if (Object.hasOwn(body, 'isVisible')) {
    const isVisible = booleanField('isVisible')(body.isVisible);
    if (isVisible.error) return isVisible;
    if (keys.length !== 1) return { error: 'Publication can only be changed separately.' };
    return { value: { isVisible: isVisible.value } };
  }
  return { error: 'A moderation action is required.' };
}

export function validateTestimonialNotes(body) {
  if (!isRecord(body)) return { error: 'Request body must be a JSON object.' };
  if (Object.keys(body).some((key) => key !== 'moderationNotes')) {
    return { error: 'Unsupported moderation notes field.' };
  }
  if (typeof body.moderationNotes !== 'string') {
    return { error: 'Moderation notes must be text.' };
  }
  const notes = stringField('moderationNotes', { max: 2000 })(body.moderationNotes);
  if (notes.error) return notes;
  return { value: { moderationNotes: notes.value ?? '' } };
}

export function validateTestimonialIdParam(params) {
  return validateObjectIdParam('id')(params);
}

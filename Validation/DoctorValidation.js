import {
  arrayField,
  booleanField,
  emailField,
  enumField,
  imageField,
  isObjectId,
  isRecord,
  localizedField,
  numberField,
  objectIdField,
  seoField,
  slugField,
  stringField,
  validateBody,
  validateObjectIdParam,
} from '../Common/Validate.js';
import { CONTENT_STATUSES, WEEK_DAYS } from '../Config/Constants.js';
import {
  queryBoolean,
  queryEnum,
  queryObjectId,
  queryPagination,
  querySort,
  queryText,
} from './QueryValidation.js';

function scheduleItem(value) {
  if (!isRecord(value)) return { error: 'must be an object.' };
  if (!WEEK_DAYS.includes(value.day)) {
    return { error: `day must be one of: ${WEEK_DAYS.join(', ')}.` };
  }
  const startTime = stringField('startTime', { max: 10 })(value.startTime);
  if (startTime.error) return startTime;
  const endTime = stringField('endTime', { max: 10 })(value.endTime);
  if (endTime.error) return endTime;
  const room = stringField('room', { max: 100 })(value.room);
  if (room.error) return room;
  const isAvailable = booleanField('isAvailable')(value.isAvailable);
  if (isAvailable.error) return isAvailable;
  return {
    value: {
      day: value.day,
      startTime: startTime.value || '',
      endTime: endTime.value || '',
      room: room.value || '',
      isAvailable: isAvailable.value !== false,
    },
  };
}

const doctorRules = {
  name: localizedField('name', { required: true, max: 200 }),
  slug: slugField('slug'),
  department: objectIdField('department'),
  designation: localizedField('designation', { max: 200 }),
  qualification: localizedField('qualification', { max: 1000 }),
  specialization: localizedField('specialization', { max: 1000 }),
  biography: localizedField('biography', { max: 10000 }),
  experienceYears: numberField('experienceYears', { min: 0, max: 80, integer: true }),
  registrationNumber: stringField('registrationNumber', { max: 100 }),
  registrationCouncil: stringField('registrationCouncil', { max: 200 }),
  image: imageField('image'),
  visitingSchedule: arrayField('visitingSchedule', scheduleItem, { maxItems: 20 }),
  appointmentPhone: stringField('appointmentPhone', { max: 50 }),
  whatsapp: stringField('whatsapp', { max: 50 }),
  email: emailField('email'),
  featured: booleanField('featured'),
  status: enumField('status', CONTENT_STATUSES),
  displayOrder: numberField('displayOrder', { min: 0, max: 100000, integer: true }),
  seo: seoField('seo'),
};

export function validateDoctorListQuery(query, _req, { publicOnly = false } = {}) {
  const pagination = queryPagination(query);
  const search = queryText(query.search, 'search', { max: 120 });
  const department = queryObjectId(query.department, 'department');
  const featured = queryBoolean(query.featured, 'featured');
  const status = publicOnly
    ? { value: 'published' }
    : queryEnum(query.status, 'status', CONTENT_STATUSES);
  if (search.error) return search;
  if (department.error) return department;
  if (featured.error) return featured;
  if (status.error) return status;

  return {
    value: {
      ...pagination,
      search: search.value,
      department: department.value,
      featured: featured.value,
      status: status.value,
      publicOnly,
      sort: querySort(
        query,
        {
          displayOrder: 'displayOrder',
          name: 'name.en',
          experience: 'experienceYears',
          createdAt: 'createdAt',
          updatedAt: 'updatedAt',
        },
        { displayOrder: 1, 'name.en': 1, _id: 1 },
      ),
    },
  };
}

const doctorUpdateRules = {
  ...doctorRules,
  name: localizedField('name', { max: 200 }),
};

export function validateCreateDoctor(body) {
  return validateBody(body, doctorRules);
}

export function validateUpdateDoctor(body) {
  const result = validateBody(body, doctorUpdateRules);
  if (result.error) return result;
  if (Object.keys(result.value).length === 0) {
    return { error: 'At least one editable field is required.' };
  }
  return result;
}

export function validateDoctorStatus(body) {
  const result = enumField('status', CONTENT_STATUSES, { required: true })(body?.status);
  if (result.error) return result;
  return { value: { status: result.value } };
}

export function validateFeaturedBody(body) {
  if (typeof body?.featured !== 'boolean') {
    return { error: 'featured must be true or false.' };
  }
  return { value: { featured: body.featured } };
}

export function validateDoctorIdParam(params) {
  return validateObjectIdParam('id')(params);
}

export function validateDoctorSlugParam(params) {
  if (typeof params?.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(params.slug)) {
    return { error: 'A valid doctor slug is required.' };
  }
  return { value: { slug: params.slug } };
}

export function isValidObjectId(value) {
  return isObjectId(value);
}

import { validateObjectIdParam } from '../Common/Validate.js';
import {
  queryDate,
  queryEnum,
  queryPagination,
  queryText,
} from './QueryValidation.js';

const actions = [
  'create',
  'update',
  'delete',
  'publish',
  'unpublish',
  'archive',
  'status_change',
  'role_change',
  'permission_change',
  'settings_change',
];

export function validateActivityLogListQuery(query) {
  const pagination = queryPagination(query, { defaultLimit: 50, maxLimit: 100 });
  const search = queryText(query.search, 'search', { max: 120 });
  const action = queryEnum(query.action, 'action', actions);
  const resource = queryText(query.resource, 'resource', { max: 80 });
  const actorId = queryText(query.actorId, 'actorId', { max: 100 });
  const from = queryDate(query.from, 'from');
  const to = queryDate(query.to, 'to');
  for (const result of [search, action, resource, actorId, from, to]) {
    if (result.error) return result;
  }
  return {
    value: {
      ...pagination,
      search: search.value,
      action: action.value,
      resource: resource.value,
      actorId: actorId.value,
      from: from.value,
      to: to.value,
    },
  };
}

export function validateActivityLogIdParam(params) {
  return validateObjectIdParam('id')(params);
}

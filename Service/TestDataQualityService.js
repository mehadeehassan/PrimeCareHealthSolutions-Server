const EXEMPTIBLE_FIELDS = new Set(['sampleRequirements', 'image']);

function valueId(value) {
  if (value == null) return '';
  if (typeof value === 'object' && typeof value._id !== 'undefined') {
    return String(value._id);
  }
  if (typeof value === 'object' && typeof value.id === 'string') {
    return value.id;
  }
  return String(value);
}

function isPopulated(value) {
  return Boolean(
    value &&
      typeof value === 'object' &&
      !Buffer.isBuffer(value) &&
      (value._id !== undefined || value.name !== undefined),
  );
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function hasSafeImageUrl(value) {
  const url = text(value);
  if (!url) return false;
  if (url.startsWith('/') && !url.startsWith('//') && !url.includes('..')) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function getExemptions(test) {
  if (!Array.isArray(test.dataQualityExemptions)) return [];
  return test.dataQualityExemptions
    .filter(
      (entry) =>
        entry &&
        EXEMPTIBLE_FIELDS.has(entry.field) &&
        text(entry.reason),
    )
    .map((entry) => ({ field: entry.field, reason: text(entry.reason) }));
}

function getCategories(test) {
  const values = [
    ...(Array.isArray(test.categoryIds) ? test.categoryIds : []),
    test.category,
  ].filter((value) => value !== undefined && value !== null);
  const seen = new Set();
  return values.filter((value) => {
    const id = valueId(value);
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

export function getTestDataQuality(test) {
  const missingFields = [];
  const hasSampleType = Boolean(text(test.sampleType) || text(test.specimenType));
  const hasReportReadyTime =
    (typeof test.reportDeliveryMinutes === 'number' &&
      Number.isFinite(test.reportDeliveryMinutes) &&
      test.reportDeliveryMinutes >= 0 &&
      test.reportDeliveryMinutes <= 525600) ||
    Boolean(text(test.reportDeliveryTime) || text(test.reportingTime));
  const hasPrice =
    test.priceConfigured === true &&
    typeof test.price === 'number' &&
    Number.isFinite(test.price) &&
    test.price >= 0;
  const hasImage = hasSafeImageUrl(test.image?.url);
  const notApplicable = getExemptions(test).filter((entry) => {
    if (entry.field === 'sampleRequirements') return !text(test.sampleRequirements);
    if (entry.field === 'image') return !hasImage;
    return false;
  });
  const exempt = new Set(notApplicable.map((entry) => entry.field));

  if (!hasPrice) missingFields.push('price');
  if (!hasSampleType) missingFields.push('sampleType');
  if (!text(test.sampleRequirements) && !exempt.has('sampleRequirements')) {
    missingFields.push('sampleRequirements');
  }
  if (!hasReportReadyTime) missingFields.push('reportReadyTime');
  if (!hasImage && !exempt.has('image')) missingFields.push('image');

  const relationshipIssues = [];
  const department = test.departmentId;
  const departmentId = valueId(department);
  if (!departmentId) {
    relationshipIssues.push('department_missing');
  } else if (!isPopulated(department)) {
    relationshipIssues.push('department_unverified');
  }

  const categories = getCategories(test);
  if (Array.isArray(test.categoryIds) && test.categoryIds.some((value) => value == null)) {
    relationshipIssues.push('category_reference_missing');
  }
  if (categories.length === 0) {
    relationshipIssues.push('category_missing');
  }
  for (const category of categories) {
    if (!isPopulated(category)) {
      relationshipIssues.push('category_unverified');
      continue;
    }
    const categoryDepartment = category.departmentId;
    const categoryDepartmentId = valueId(categoryDepartment);
    if (!categoryDepartmentId) {
      relationshipIssues.push('category_department_missing');
    } else if (!isPopulated(categoryDepartment)) {
      relationshipIssues.push('category_department_unverified');
    } else if (categoryDepartmentId !== departmentId) {
      relationshipIssues.push('category_department_mismatch');
    }
  }

  const persistedReviewStatus = test.reviewStatus;
  const reviewStatus =
    relationshipIssues.length > 0 || persistedReviewStatus === 'needs_review'
      ? 'needs_review'
      : persistedReviewStatus === 'reviewed'
        ? 'reviewed'
        : 'not_reviewed';

  return {
    completeness:
      missingFields.length === 0 && relationshipIssues.length === 0
        ? 'complete'
        : 'incomplete',
    reviewStatus,
    missingFields,
    notApplicable,
    relationshipIssues,
    reviewReason:
      text(test.reviewReason) || relationshipIssues.join(' '),
  };
}

export function summarizeTestDataQuality(tests) {
  const summary = {
    total: tests.length,
    complete: 0,
    incomplete: 0,
    needsReview: 0,
    reviewed: 0,
    notReviewed: 0,
    missingPrice: 0,
    missingSampleType: 0,
    missingSampleRequirements: 0,
    missingReportReadyTime: 0,
    missingImage: 0,
    invalidRelationships: 0,
    notApplicableSampleRequirements: 0,
    notApplicableImage: 0,
  };

  for (const test of tests) {
    const quality = getTestDataQuality(test);
    summary[quality.completeness] += 1;
    if (quality.reviewStatus === 'needs_review') summary.needsReview += 1;
    if (quality.reviewStatus === 'reviewed') summary.reviewed += 1;
    if (quality.reviewStatus === 'not_reviewed') summary.notReviewed += 1;
    if (quality.relationshipIssues.length > 0) summary.invalidRelationships += 1;
    if (quality.missingFields.includes('price')) summary.missingPrice += 1;
    if (quality.missingFields.includes('sampleType')) summary.missingSampleType += 1;
    if (quality.missingFields.includes('sampleRequirements')) {
      summary.missingSampleRequirements += 1;
    }
    if (quality.missingFields.includes('reportReadyTime')) {
      summary.missingReportReadyTime += 1;
    }
    if (quality.missingFields.includes('image')) summary.missingImage += 1;
    if (quality.notApplicable.some((entry) => entry.field === 'sampleRequirements')) {
      summary.notApplicableSampleRequirements += 1;
    }
    if (quality.notApplicable.some((entry) => entry.field === 'image')) {
      summary.notApplicableImage += 1;
    }
  }

  return summary;
}

export function withTestDataQuality(test) {
  const item =
    typeof test?.toObject === 'function' ? test.toObject() : { ...test };
  return { ...item, dataQuality: getTestDataQuality(test) };
}

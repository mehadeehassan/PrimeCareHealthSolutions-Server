import { enumField, stringField } from '../Common/Validate.js';
import { UPLOAD_FOLDERS } from '../Config/Constants.js';

export function validateUploadBody(body) {
  const folder = enumField('folder', UPLOAD_FOLDERS)(body?.folder);
  if (folder.error) return folder;
  return { value: { folder: folder.value || 'gallery' } };
}

export function validateDeleteImageBody(body) {
  const publicId = stringField('publicId', { required: true, max: 500 })(body?.publicId);
  if (publicId.error) return publicId;
  return { value: { publicId: publicId.value } };
}

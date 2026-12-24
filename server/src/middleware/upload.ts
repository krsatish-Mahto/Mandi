import multer from 'multer';
import { ApiError } from './error.js';
import { imageFormat, MAX_IMAGE_BYTES, MAX_IMAGE_COUNT } from '../services/images.js';

export const upload = multer({
  storage: multer.memoryStorage(),
  // Busboy emits its limit event when the byte count reaches the limit. The
  // additional byte lets a file of exactly MAX_IMAGE_BYTES reach validation.
  limits: { fileSize: MAX_IMAGE_BYTES + 1, files: MAX_IMAGE_COUNT, fields: 5, fieldSize: 1024, parts: 10 },
  fileFilter: (_req, file, cb) => {
    if (!imageFormat(file.originalname)) return cb(new ApiError(400, 'Only image files are allowed (jpg, png, webp, gif)'));
    cb(null, true);
  },
});

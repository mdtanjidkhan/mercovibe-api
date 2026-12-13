import { fileTypeFromBuffer } from "file-type";
import cloudinary, { isCloudinaryConfigured } from "../../config/cloudinary.js";
import { AppError } from "../../utils/AppError.js";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

export const uploadImage = async ({ buffer, purpose }) => {
  if (!isCloudinaryConfigured) {
    throw new AppError("Image upload is not configured on the server", 503);
  }

  // ফাইলের আসল ভিতরের বিষয়বস্তু দেখা হয়, নাম বা browser এর বলা type না
  const detected = await fileTypeFromBuffer(buffer);
  if (!detected || !ALLOWED_MIME.has(detected.mime)) {
    throw new AppError("Only JPG, PNG or WebP images are allowed", 400);
  }

  try {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `mercovibe/${purpose}`,
          resource_type: "image",
          allowed_formats: ["jpg", "png", "webp"],
          unique_filename: true,
          overwrite: false,
        },
        (err, res) => (err ? reject(err) : resolve(res))
      );
      stream.end(buffer);
    });

    return {
      url: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
    };
  } catch (err) {
    console.error("Cloudinary upload failed:", err?.message || err);
    throw new AppError("Image upload failed. Please try again.", 502);
  }
};

// ছবি বদলালে বা মুছলে পুরনোটা Cloudinary থেকেও মোছা হয়। ব্যর্থ হলে মূল কাজ আটকায় না।
export const deleteImage = async (publicId) => {
  if (!publicId || !publicId.startsWith("mercovibe/") || !isCloudinaryConfigured) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image", invalidate: true });
  } catch (err) {
    console.error("Cloudinary delete failed:", err?.message || err);
  }
};
export function evaluatePasswordStrength(password) {
  if (!password) {
    return {
      score: 0,
      label: "Chưa nhập",
      hint: "Tối thiểu 8 ký tự, nên kết hợp chữ hoa, số và ký tự đặc biệt.",
    };
  }
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password) && password.length >= 10) score += 1;

  const labels = ["Rất yếu", "Cơ bản", "Trung bình", "Khá tốt", "Mạnh"];
  return {
    score: Math.max(1, score),
    label: labels[Math.max(1, score)],
    hint:
      password.length < 8
        ? "Cần ít nhất 8 ký tự."
        : score < 3
          ? "Nên thêm chữ hoa, chữ số hoặc ký tự đặc biệt để tăng bảo mật."
          : "Mật khẩu đáp ứng khuyến nghị bảo mật.",
  };
}

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_AVATAR_MIMES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const ALLOWED_AVATAR_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function matchesPng(bytes) {
  return bytes.length >= 8 && PNG_SIGNATURE.every((b, idx) => bytes[idx] === b);
}

function matchesJpeg(bytes) {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

function matchesWebp(bytes) {
  if (bytes.length < 12) return false;
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  return riff === "RIFF" && webp === "WEBP";
}

/**
 * Validates selected avatar image on client using extension, MIME type, size limit,
 * and binary magic bytes so SVG or executable files cannot masquerade as images.
 */
export async function validateAvatarFile(file) {
  if (!file) return "Vui lòng chọn tệp ảnh đại diện.";
  const name = String(file.name || "");
  const ext = name.includes(".") ? name.split(".").pop().toLowerCase() : "";
  if (ext && !ALLOWED_AVATAR_EXTENSIONS.has(ext)) {
    return "Chỉ chấp nhận ảnh định dạng JPEG (.jpg, .jpeg), PNG hoặc WebP.";
  }
  const type = String(file.type || "").toLowerCase();
  if (type && !ALLOWED_AVATAR_MIMES.has(type)) {
    return "Định dạng ảnh không được hỗ trợ (không chấp nhận SVG hoặc tệp thực thi).";
  }
  if (Number(file.size) <= 0) {
    return "Tệp ảnh rỗng hoặc không hợp lệ.";
  }
  if (Number(file.size) > AVATAR_MAX_BYTES) {
    return "Dung lượng ảnh đại diện tối đa là 2 MB.";
  }

  if (typeof file.slice === "function" && typeof file.arrayBuffer === "function") {
    try {
      const headerBuffer = await file.slice(0, 12).arrayBuffer();
      const bytes = new Uint8Array(headerBuffer);
      if (!matchesJpeg(bytes) && !matchesPng(bytes) && !matchesWebp(bytes)) {
        return "Nội dung tệp không phải ảnh JPEG, PNG hoặc WebP hợp lệ.";
      }
    } catch {
      return "Không thể đọc nội dung tệp ảnh đã chọn.";
    }
  }
  return "";
}

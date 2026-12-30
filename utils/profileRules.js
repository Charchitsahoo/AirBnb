// Checks for profile fields. All of these fields are optional, so blank is always fine.
const MAX_URL_LENGTH = 2000;

// What other people may see of an account: never the email or phone number
const PUBLIC_USER_FIELDS = "username fullName profileImage bio createdAt";

// Digits with spaces, brackets, dashes and an optional + in front, such as +91 98765 43210
function isPhoneNumber(text) {
  if (text === "") return true;
  const digits = text.replace(/\D/g, "").length;
  return /^\+?[\d ()-]+$/.test(text) && digits >= 7 && digits <= 15;
}

// Only ordinary web addresses: no javascript: or data: links, and no login details inside
function isWebUrl(text) {
  if (text === "") return true;
  if (text.length > MAX_URL_LENGTH || !/^https?:\/\/\S+$/i.test(text)) return false;
  try {
    const { username, password } = new URL(text);
    return username === "" && password === "";
  } catch {
    return false;
  }
}

module.exports = { PUBLIC_USER_FIELDS, isPhoneNumber, isWebUrl };

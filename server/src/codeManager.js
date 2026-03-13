const CODE_TTL_MS = 60 * 1000; // 60 seconds

let currentCode = null;
let codeGeneratedAt = 0;

function generateCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function getCode() {
  const now = Date.now();
  if (!currentCode || now - codeGeneratedAt >= CODE_TTL_MS) {
    currentCode = generateCode();
    codeGeneratedAt = now;
  }
  const remaining = Math.max(0, Math.ceil((CODE_TTL_MS - (now - codeGeneratedAt)) / 1000));
  return { code: currentCode, remainingSeconds: remaining };
}

function verifyCode(submitted) {
  const { code } = getCode();
  return submitted === code;
}

module.exports = { getCode, verifyCode };

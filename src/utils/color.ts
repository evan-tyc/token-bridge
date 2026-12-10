const SHORT_HEX_RE = /^[0-9a-fA-F]{3}$/;
const FULL_HEX_RE = /^[0-9a-fA-F]{6}$/;

function stripHashAndTrim(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
}

/**
 * 解析並正規化 Hex 色碼（接受 3 碼簡寫與 6 碼、大小寫、可省略 `#`）。
 * 合法回傳大寫 `#RRGGBB`，不合法回傳 `null`。
 */
export function normalizeHexColor(raw: string): string | null {
  const body = stripHashAndTrim(raw);

  if (FULL_HEX_RE.test(body)) {
    return `#${body.toUpperCase()}`;
  }

  if (SHORT_HEX_RE.test(body)) {
    const expanded = body
      .split('')
      .map((char) => `${char}${char}`)
      .join('')
      .toUpperCase();
    return `#${expanded}`;
  }

  return null;
}

/**
 * 僅接受完整 6 碼 Hex 色碼（可省略 `#`、大小寫不拘）。
 * 用於使用者打字過程中的即時預覽，避免輸入 `#fff000` 時於第 3 碼被過早展開。
 */
export function normalizeFullHexColor(raw: string): string | null {
  const body = stripHashAndTrim(raw);
  if (!FULL_HEX_RE.test(body)) {
    return null;
  }
  return `#${body.toUpperCase()}`;
}

/** 判斷字串是否為可解析的 Hex 色碼 */
export function isValidHexColor(raw: string): boolean {
  return normalizeHexColor(raw) !== null;
}

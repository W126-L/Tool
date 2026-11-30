/*
 * 糖心 Vlog - M3u8 视频链接通知
 * 可编辑参数：scheme（协议头，Loon 界面选择项）
 *   "Safari"  = 保持原始 URL（https）
 *   "Addons" = addons://download?src=资源链接Base64
 *   "墨阁阁"   = 改为 mobox://download?url=原始URL
 */
// ===== Base64 编码工具（兼容无 btoa 环境） =====
var B64CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function base64Encode(str) {
  // 优先使用 $utils（部分 Loon 版本提供）
  try {
    if (typeof $utils !== "undefined" && typeof $utils.base64Encode === "function") {
      return $utils.base64Encode(str);
    }
  } catch (e) {}

  // 退回原生 btoa（如存在），需先转 UTF-8
  try {
    if (typeof btoa === "function") {
      return btoa(unescape(encodeURIComponent(str)));
    }
  } catch (e) {}

  // 纯 JS 实现（UTF-8 安全）
  var utf8 = unescape(encodeURIComponent(str));
  var out = "";
  var i = 0;
  while (i < utf8.length) {
    var c1 = utf8.charCodeAt(i++) & 0xff;
    var c2 = i < utf8.length ? utf8.charCodeAt(i++) & 0xff : NaN;
    var c3 = i < utf8.length ? utf8.charCodeAt(i++) & 0xff : NaN;

    out += B64CHARS.charAt(c1 >> 2);
    out += B64CHARS.charAt(((c1 & 3) << 4) | (isNaN(c2) ? 0 : c2 >> 4));
    out += isNaN(c2) ? "=" : B64CHARS.charAt(((c2 & 15) << 2) | (isNaN(c3) ? 0 : c3 >> 6));
    out += isNaN(c3) ? "=" : B64CHARS.charAt(c3 & 63);
  }
  return out;
}

// URL-safe Base64（推荐用于 query 参数）
function base64UrlEncode(str) {
  return base64Encode(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
var schemeLabel = ($argument && $argument.scheme) ? $argument.scheme : "Safari";

// 中文选项名 → 处理方式 的映射
var schemeMap = {
  "Safari": "",
  "Addons":"addons",
  "墨阁阁": "mobox"
};
var NOTIFY_SCHEME = schemeMap[schemeLabel] !== undefined ? schemeMap[schemeLabel] : "";

// ===== 可编辑：去重缓存期限（毫秒） =====
// 默认 10 分钟。同一链接在期限内只通知一次，超期后可再次通知
var CACHE_TTL = 1 * 60 * 1000;

var url = $request.url;
var match = url.match(/^https?:\/\/api\.[^\/]+\.(com|net|io|xyz|cn)\/txapi\/m3u8\/p\/[^\/?]+\.m3u8/);

if (match) {
  var notifyUrl = url;

  if (NOTIFY_SCHEME === "mobox") {
    notifyUrl = "mobox://download?url=" + url;
  }
  if (NOTIFY_SCHEME === "addons") {
    // 对原始 URL 做 Base64（URL-safe），避免 + / = 破坏 query
    notifyUrl = "addons://download?src=" + encodeURIComponent(base64UrlEncode(url));
  }
  // ===== 带期限的去重 =====
  var key = "tx_m3u8_notified";
  var cache = $persistentStore.read(key);   // 存的是 "时间戳|链接"
  var now = Date.now();
  var shouldNotify = true;

  if (cache) {
    var sep = cache.indexOf("|");
    if (sep > 0) {
      var ts = parseInt(cache.substring(0, sep), 10);
      var cachedUrl = cache.substring(sep + 1);
      // 链接相同 且 未超期 → 跳过
      if (cachedUrl === notifyUrl && !isNaN(ts) && (now - ts) < CACHE_TTL) {
        shouldNotify = false;
      }
    }
  }

  if (shouldNotify) {
    $notification.post(
      "糖心",
      "M3u8视频",
      "点击跳转",
      {
        openUrl: notifyUrl,
        clipboard: notifyUrl
      },
      300
    );
    // 存 "时间戳|链接"
    $persistentStore.write(now + "|" + notifyUrl, key);
  }
}

$done({});

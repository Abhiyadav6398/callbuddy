const crypto = require("crypto");

function generateToken04(appId, userId, secret, effectiveTimeInSeconds, payload = "") {
  const createTime = Math.floor(Date.now() / 1000);
  const expireTime = createTime + effectiveTimeInSeconds;
  const nonce = Math.floor(Math.random() * 2147483647);

  const plainText = JSON.stringify({
    app_id: Number(appId),
    user_id: String(userId),
    nonce,
    ctime: createTime,
    expire: expireTime,
    payload
  });

  const iv = crypto.randomBytes(16);
  const key = crypto.createHash("sha256").update(String(secret)).digest();
  const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);

  const expireBuf = Buffer.alloc(8);
  expireBuf.writeBigInt64BE(BigInt(expireTime));

  const ivLenBuf = Buffer.alloc(2);
  ivLenBuf.writeUInt16BE(iv.length);

  const macLenBuf = Buffer.alloc(2);
  macLenBuf.writeUInt16BE(encrypted.length);

  const binary = Buffer.concat([expireBuf, ivLenBuf, iv, macLenBuf, encrypted]);
  return "04" + binary.toString("base64");
}

exports.handler = async (event) => {
  const userId = event.queryStringParameters?.userId;
  const appId = process.env.ZEGO_APP_ID;
  const secret = process.env.ZEGO_SERVER_SECRET;

  if (!userId || !appId || !secret) {
    return { statusCode: 400, body: JSON.stringify({ error: "Missing userId or Zego env vars" }) };
  }

  const token = generateToken04(appId, userId, secret, 3600);
  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token })
  };
};

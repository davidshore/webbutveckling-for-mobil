const [, payload] = process.env.TOKEN.split(".");
const json = Buffer.from(payload, "base64url").toString("utf8");

console.log(JSON.parse(json));

const [header, payload, signature] = process.env.TOKEN.split(".");
const body = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));

body.sub = "user-2";

const changedPayload = Buffer.from(JSON.stringify(body)).toString("base64url");
const changedToken = [header, changedPayload, signature].join(".");

console.log(changedToken);

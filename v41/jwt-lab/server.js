import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

const demoPassword = process.env.DEMO_PASSWORD;

if (!demoPassword) {
  throw new Error("Sätt DEMO_PASSWORD i .env innan du startar servern");
}

const user = {
  id: "user-1",
  username: "elev",
  passwordHash: await bcrypt.hash(demoPassword, 12),
};

const secret = process.env.JWT_SECRET;

if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
  throw new Error("Sätt JWT_SECRET i .env med minst 32 byte");
}

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Servern fungerar" });
});

app.post("/login", async (req, res) => {
  const { username, password } = req.body ?? {};
  const valid =
    username === user.username &&
    typeof password === "string" &&
    (await bcrypt.compare(password, user.passwordHash));

  if (!valid) {
    return res.status(401).json({ error: "Fel användarnamn eller lösenord" });
  }

  //res.json({ message: "Inloggningen lyckades" });

  const token = jwt.sign({ sub: user.id }, secret, {
    algorithm: "HS256",
    issuer: "jwt-lab",
    audience: "jwt-lab-api",
    expiresIn: "15m",
  });

  res.json({ token });
});

app.get("/me", requireAuth, (req, res) => {
  res.json({ id: req.user.id, username: req.user.username });
});

function verifyToken(token) {
  return jwt.verify(token, secret, {
    algorithms: ["HS256"],
    issuer: "jwt-lab",
    audience: "jwt-lab-api",
  });
}

function requireAuth(req, res, next) {
  const match = /^Bearer (.+)$/.exec(req.get("authorization") ?? "");
  if (!match) return res.status(401).json({ error: "Token saknas" });

  try {
    const payload = verifyToken(match[1]);

    if (typeof payload !== "object" || payload.sub !== user.id) {
      return res.status(401).json({ error: "Ogiltig token" });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: "Ogiltig eller utgången token" });
  }
}

app.listen(3001, () => console.log("API körs på http://localhost:3001"));

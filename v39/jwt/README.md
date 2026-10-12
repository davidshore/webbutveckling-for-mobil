# Flipped classroom – JWT och säkerhet

När du loggar in på en webbplats behöver servern kunna känna igen dig även när du går vidare till nästa sida eller hämtar nya uppgifter. Du ska inte behöva skicka ditt användarnamn och lösenord varje gång.

En JSON Web Token (JWT) är ett sätt att lösa det. Efter inloggningen får du en token, en textsträng som klienten kan skicka med i senare anrop. Servern kontrollerar token innan den lämnar ut sådant som kräver inloggning, till exempel din profil eller dina kontouppgifter.

Du kan tänka på token som ett tidsbegränsat passerkort. Servern utfärdar det när du loggar in och kontrollerar det när du vill komma åt en skyddad del av appen. En signatur gör att servern kan upptäcka om någon har ändrat innehållet. Token har också en utgångstid, så att den inte gäller hur länge som helst.

Flödet ser ut så här:

1. Klienten skickar användarnamn och lösenord till servern.
2. Servern kontrollerar uppgifterna och skickar tillbaka en token.
3. Klienten skickar med token när den till exempel vill hämta användarens profil.
4. Servern kontrollerar att token är giltig och svarar med uppgifterna eller nekar anropet.

I den här uppgiften bygger du ett litet Express-API som gör just detta. Sedan provar du vad som händer om en token ändras eller går ut.

Gör övningen i ett nytt, separat projekt med en påhittad användare. Använd inga riktiga lösenord, konton eller tokens. Ta med dig slutsatserna till diskussionen om säkerheten i din banksajt.

## Mål

Efter uppgiften ska du kunna:

- förklara vad en JWT används till och vilka delar den består av
- skapa en kortlivad token vid inloggning och kontrollera den i backend
- visa att en ändrad eller utgången token nekas
- beskriva varför lösenord ska hashas och varför signeringsnyckeln ska hållas hemlig
- resonera om var en webbläsare kan lagra en token och vilka risker det innebär

## Del 1 – Vad finns i en JWT?

En vanlig signerad JWT består av tre delar, separerade med punkter:

```text
header.payload.signature
```

Delarna är Base64url-kodade. Det betyder att de har skrivits om till ett textformat som går att skicka i ett webbanrop. Det betyder inte att innehållet är hemligt.

- Header beskriver bland annat vilken algoritm som används för signaturen.
- Payload innehåller uppgifter om token, till exempel vem den gäller för och när den går ut. Dessa uppgifter kallas claims.
- Signature är signaturen som servern kontrollerar för att upptäcka om header eller payload har ändrats.

Payload går att läsa utan signeringsnyckeln. Lägg därför aldrig lösenord, bankuppgifter eller andra hemligheter där. Att läsa innehållet är inte samma sak som att kontrollera att token är giltig.

Några claims som vi kommer att använda är:

| Claim | Betydelse |
| --- | --- |
| `sub` | Användarens id |
| `iat` | När token skapades |
| `exp` | När token går ut |
| `iss` | Vem som utfärdade token |
| `aud` | Vilket API token är avsedd för |

Du behöver inte memorera namnen nu. Vi återkommer till dem när vi skapar och kontrollerar en token.

## Del 2 – Bygg API:t steg för steg

Du behöver Node.js 20.6 eller senare, npm och en terminal. Vi bygger allt i filen `server.js`. Behåll koden från tidigare steg och lägg till eller ändra där instruktionen säger till.

### Steg 1 – Skapa projektet

Börja med en tom mapp och skapa ett npm-projekt:

```bash
mkdir jwt-lab
cd jwt-lab
npm init -y
```

Installera sedan paketen vi ska använda:

```bash
npm install express jsonwebtoken bcryptjs
npm pkg set type="module"
npm pkg set scripts.start="node --env-file=.env server.js"
```

`npm pkg set type="module"` lägger till `"type": "module"` i `package.json`. Då kan vi använda `import` i våra `.js`-filer. Startskriptet gör att `npm start` läser in `.env` och sedan kör `server.js`.

Express tar emot webbanrop. `jsonwebtoken` skapar och kontrollerar tokens. `bcryptjs` används för att hasha och kontrollera lösenord.

Skapa också en `.gitignore` med följande innehåll:

```text
node_modules/
.env
```

Det gör att installerade paket och vår fil med miljövariabler inte följer med till Git.

Skapa nu en fil som heter `.env` i projektmappen, bredvid `package.json`. Den kan vara tom tills vi lägger till lösenordet i steg 3. Filen behöver finnas redan nu eftersom startkommandot läser den.

I `.env` skriver vi inställningar som `NAMN=värde`, en per rad.

En flagga är en extra instruktion i ett terminalkommando. Vårt startkommando kan läsas så här:

```text
node --env-file=.env server.js
│    │               │
│    │               └─ kör filen server.js
│    └─ läs först in värden från filen .env
└─ starta programmet Node
```

`--env-file=.env` säger alltså till Node att öppna `.env` och göra värdena där tillgängliga i `server.js`. Om `.env` innehåller `DEMO_PASSWORD=hemligt` kan koden läsa värdet med `process.env.DEMO_PASSWORD`. Filen läses bara in eftersom flaggan finns med i startkommandot.

Stödet för [`--env-file`](https://nodejs.org/download/release/v22.23.0/docs/api/cli.html#--env-filefile) lades till i Node.js 20.6. Om du har en äldre Node-version förstår Node inte instruktionen `--env-file=.env` och startkommandot ger ett fel. Kontrollera din version med:

```bash
node --version
```

Om du till exempel får `v22.23.0` fungerar det. Har du en version äldre än 20.6 behöver du uppdatera Node.js innan du fortsätter.

### Steg 2 – Starta en enkel server

Skapa `server.js` och skriv:

```js
import express from "express";

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Servern fungerar" });
});

app.listen(3001, () => console.log("API körs på http://localhost:3001"));
```

`express()` skapar appen. `express.json()` gör att vi kan läsa JSON som klienten skickar, till exempel användarnamn och lösenord. `app.get()` bestämmer vad servern ska svara på en GET-begäran till `/`.

Starta servern:

```bash
npm start
```

Öppna `http://localhost:3001` i webbläsaren. Du ska se meddelandet från servern. Stoppa sedan servern med Ctrl+C innan du fortsätter.

### Steg 3 – Lägg till en demonstrationsanvändare

Nu behöver vi någon som kan logga in. Vi använder en enda påhittad användare som bara finns i serverns minne.

Lägg till denna import högst upp i `server.js`, tillsammans med importen av Express:

```js
import bcrypt from "bcryptjs";
```

Lägg sedan följande före `const app = express();`:

```js
const demoPassword = process.env.DEMO_PASSWORD;

if (!demoPassword) {
  throw new Error("Sätt DEMO_PASSWORD i .env innan du startar servern");
}

const user = {
  id: "user-1",
  username: "elev",
  passwordHash: await bcrypt.hash(demoPassword, 12),
};
```

`process.env.DEMO_PASSWORD` hämtar lösenordet från en miljövariabel som Node läser in från `.env`. Då behöver lösenordet inte ligga i `server.js`.

`bcrypt.hash()` skapar en lösenordshash. När någon loggar in kan vi kontrollera lösenordet mot hashen. Vi behöver inte lagra det läsbara lösenordet på användarobjektet. Talet `12` styr hur mycket arbete bcrypt ska lägga på hashningen.

Lägg till lösenordet i `.env`:

```dotenv
DEMO_PASSWORD=endast-for-denna-lab-123
```

När du kör `npm start` läses värdet in. Om du ändrar `.env` behöver du starta om servern för att ändringen ska användas.

I labben skapas hashen varje gång servern startar. I en riktig app lagras en lösenordshash per användare i databasen.

### Steg 4 – Kontrollera inloggningen

Lägg till en route för inloggning före `app.listen(...)`:

```js
app.post("/login", async (req, res) => {
  const { username, password } = req.body ?? {};
  const valid =
    username === user.username &&
    typeof password === "string" &&
    (await bcrypt.compare(password, user.passwordHash));

  if (!valid) {
    return res.status(401).json({ error: "Fel användarnamn eller lösenord" });
  }

  res.json({ message: "Inloggningen lyckades" });
});
```

`req.body` innehåller JSON som klienten skickade. Vi kontrollerar användarnamnet och använder `bcrypt.compare()` för att jämföra lösenordet med hashen. Om uppgifterna är fel svarar servern med ett felmeddelande.

Starta servern igen med `npm start`. Öppna en ny terminal och prova:

```bash
curl -X POST http://localhost:3001/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"elev","password":"endast-for-denna-lab-123"}'
```

`curl` skickar ett webbanrop från terminalen. Här använder vi POST och skickar inloggningsuppgifterna som JSON.

Du ska få meddelandet att inloggningen lyckades. Prova också ett felaktigt lösenord. Då ska du få ett felmeddelande.

Vi kan nu kontrollera lösenordet, men klienten har ännu inget att skicka med i nästa anrop. Det lägger vi till nu. Stoppa servern med Ctrl+C.

### Steg 5 – Förbered signeringsnyckeln

Lägg till en import högst upp i `server.js`:

```js
import jwt from "jsonwebtoken";
```

Lägg följande före `const app = express();`:

```js
const secret = process.env.JWT_SECRET;

if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
  throw new Error("Sätt JWT_SECRET i .env med minst 32 byte");
}
```

Nyckeln används för att signera och kontrollera tokens. Den ska hållas hemlig. Om någon får tag i den kan personen skapa tokens som servern godtar.

Skapa en slumpmässig nyckel i terminalen:

```bash
openssl rand -hex 32
```

Kopiera resultatet och lägg till det som `JWT_SECRET` i `.env`. Filen ska nu ha två rader:

```dotenv
DEMO_PASSWORD=endast-for-denna-lab-123
JWT_SECRET=klistra-in-nyckeln-har
```

Byt ut `klistra-in-nyckeln-har` mot nyckeln du nyss skapade. Skriv själva värdet i filen, inte kommandot som skapade det.

Behåll samma nyckel under labben. Om du ändrar den och startar om servern kommer tokens signerade med den gamla nyckeln inte längre att godtas. `.env` ska inte läggas i Git.

### Steg 6 – Skicka en token efter inloggningen

I `/login` ska vi nu skapa en token när lösenordet har godkänts. Ersätt raden `res.json({ message: "Inloggningen lyckades" });` med:

```js
const token = jwt.sign({ sub: user.id }, secret, {
  algorithm: "HS256",
  issuer: "jwt-lab",
  audience: "jwt-lab-api",
  expiresIn: "15m",
});

res.json({ token });
```

`jwt.sign()` skapar en signerad token. Vi använder algoritmen `HS256`, där samma hemliga nyckel används för att skapa och kontrollera signaturen.

Första argumentet, `{ sub: user.id }`, är tokenens payload. `sub` innehåller användarens id. Det är samma fält som vi senare läser och ändrar i övningen. `issuer` och `audience` talar om vem som utfärdade token och vilket API den gäller för. `expiresIn` gör att token går ut efter 15 minuter. Biblioteket lägger också till `iat`, tiden då token skapades.

Starta servern och kör samma inloggningsanrop igen. Svaret ska nu innehålla en token i stället för ett meddelande. Stoppa sedan servern så att vi kan lägga till kontrollen av token.

### Steg 7 – Kontrollera en token

Lägg till denna funktion före `app.listen(...)`:

```js
function verifyToken(token) {
  return jwt.verify(token, secret, {
    algorithms: ["HS256"],
    issuer: "jwt-lab",
    audience: "jwt-lab-api",
  });
}
```

`jwt.verify()` kontrollerar signaturen, utgångstiden om den finns och de värden vi anger för algoritm, utfärdare och mottagare. Våra tokens får en utgångstid genom `expiresIn`. Om kontrollen misslyckas kastar funktionen ett fel. Om den lyckas får vi tillbaka innehållet i token.

Servern ska alltså inte bara läsa payload och lita på det som står där. Den behöver verifiera token först.

### Steg 8 – Kräv inloggning för en route

Nu behöver vi hämta token från anropet och använda funktionen vi just skrev. Klienten skickar token i en HTTP-header, alltså en del av begäran som innehåller extra information:

```text
Authorization: Bearer <token>
```

`Bearer` betyder här att klienten visar upp sin token som bevis på inloggning. Den som har en giltig token kan använda den, så även token behöver skyddas.

Lägg följande efter `verifyToken()` och före `app.listen(...)`:

```js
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
```

Första raden i funktionen letar efter en token efter ordet `Bearer`. Finns ingen sådan svarar vi med ett felmeddelande. Annars verifierar vi token och kontrollerar att den gäller vår demonstrationsanvändare.

Om allt stämmer lägger vi användaren på `req.user` och anropar `next()`. Det låter anropet gå vidare till själva routen. Om verifieringen kastar ett fel fångas det av `catch`, och servern svarar med ett felmeddelande.

En sådan funktion kallas middleware: den körs mellan att ett anrop kommer in och att routen svarar. I en riktig app hämtas användaren från databasen.

Lägg nu till en skyddad route före `app.listen(...)`:

```js
app.get("/me", requireAuth, (req, res) => {
  res.json({ id: req.user.id, username: req.user.username });
});
```

Här körs `requireAuth` innan svaret skickas. Bara anrop med en giltig token för vår användare kommer vidare och får användarens id och namn.

Starta servern igen med `npm start`. Du har nu ett API som både utfärdar en token och kontrollerar den vid nästa anrop.

## Del 3 – Prova vad servern accepterar

Använd den andra terminalen för anropen. Börja utan token:

```bash
curl http://localhost:3001/me
```

Du ska få felmeddelandet `Token saknas`. Servern kan inte bekräfta vem som gör anropet.

Logga därefter in med demonstrationsanvändaren:

```bash
curl -X POST http://localhost:3001/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"elev","password":"endast-for-denna-lab-123"}'
```

Kopiera token från svaret till en lokal terminalvariabel:

```bash
export TOKEN='klistra-in-din-egen-labbtoken-här'
```

Skicka sedan med den när du anropar `/me`:

```bash
curl http://localhost:3001/me -H "Authorization: Bearer $TOKEN"
```

Du ska nu få användarens id och namn. Prova också ett felaktigt lösenord på `/login`: servern ska visa ett felmeddelande och inte lämna ut en token.

### Läs innehållet i din token

Avkoda bara din egen labbtoken lokalt, utan att skicka den till en extern webbsida. Skapa filen `read-token.js`:

```js
const [, payload] = process.env.TOKEN.split(".");
const json = Buffer.from(payload, "base64url").toString("utf8");

console.log(JSON.parse(json));
```

Första raden plockar ut den andra delen av token, alltså payload. Nästa rad avkodar den till läsbar text. Till sist gör vi om JSON-texten till ett objekt och skriver ut det.

Kör filen i terminalen där du satte `TOKEN`:

```bash
node read-token.js
```

Vilka värden ser du för `sub`, `iss`, `aud` och `exp`? Ser du lösenordet eller signeringsnyckeln? Kom ihåg att den här koden bara läser innehållet. Den kontrollerar inte signaturen.

### Ändra innehållet med flit

Nu ska vi ändra användarens id i token och behålla den gamla signaturen. Skapa `change-token.js`:

```js
const [header, payload, signature] = process.env.TOKEN.split(".");
const body = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));

body.sub = "user-2";
```

Vi delar upp token, läser payload och ändrar `sub`. Lägg sedan till:

```js
const changedPayload = Buffer.from(JSON.stringify(body)).toString("base64url");
const changedToken = [header, changedPayload, signature].join(".");

console.log(changedToken);
```

Här kodar vi om vår ändrade payload och sätter ihop token igen med den gamla signaturen. Vi har ändrat innehållet, men vi har inte skapat en ny giltig signatur.

Spara resultatet i en annan terminalvariabel:

```bash
export BAD_TOKEN="$(node change-token.js)"
```

Prova sedan den ändrade token:

```bash
curl http://localhost:3001/me -H "Authorization: Bearer $BAD_TOKEN"
```

Du ska få felmeddelandet `Ogiltig eller utgången token`. Förklara varför det inte räcker att ändra payload för att bli en annan användare.

### Låt en token gå ut

Ändra tillfälligt `expiresIn: "15m"` till `expiresIn: "5s"` i `server.js`. Starta om servern, logga in på nytt och spara den nya token i `TOKEN`.

Anropa `/me` efter att fem sekunder har gått. Du ska få felmeddelandet `Ogiltig eller utgången token` eftersom token har gått ut. Återställ sedan `15m` och starta om servern.

Prova också att ta bort `Authorization`-headern. Jämför det svaret med svaret för en ogiltig token.

Använd bara labbtoken i dessa försök. Lägg inte tokens eller signeringsnycklar i Git, skärmbilder, chattar eller offentliga JWT-verktyg.

## Del 4 – Säkerhetsfrågor

Skriv korta svar i ditt projekts README:

1. Varför kan du läsa en JWT-payload utan signeringsnyckeln, och vad skyddar signaturen?
2. Varför använder koden `jwt.verify()` med en bestämd algoritm, `issuer` och `audience` i stället för att bara avkoda token?
3. Vad händer om någon stjäl en giltig token innan den går ut? Stoppar en signatur den personen?
4. Vad är skillnaden mellan att hasha ett lösenord och att signera en token?
5. Vilken risk finns med att lagra en token i `localStorage` om sidan får en XSS-sårbarhet? Vilken annan risk måste man tänka på om autentisering i stället sker med cookies?
6. Varför gör inte en JWT automatiskt utloggning eller återkallelse av redan utfärdade tokens? Nämn ett sätt att hantera detta.
7. Titta på din banksajt: vilka delar av dess nuvarande inloggningsflöde skulle behöva ändras innan riktiga användare kunde använda den säkert?

När du är klar ska du ha ett litet separat projekt där du kan logga in och hämta användarens uppgifter med en giltig token, där ändrad och utgången token nekas och där du har svarat på frågorna. Ta med dina observationer till lektionen.

### Vidare läsning

- [RFC 7519: JSON Web Token](https://www.rfc-editor.org/rfc/rfc7519)
- [RFC 8725: JWT Best Current Practices](https://www.rfc-editor.org/rfc/rfc8725)
- [jsonwebtoken: `sign`, `verify` och utgångstid](https://github.com/auth0/node-jsonwebtoken)
- [OWASP: säker lagring av lösenord](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [OWASP: webbläsarlagring och XSS](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html)

# Flipped classroom – Playwright och CI/CD

I den här uppgiften ska du testa en **att göra-lista i Next.js**. Du skriver tester med Playwright, kör dem på din dator och låter sedan GitHub Actions köra samma tester automatiskt.

## Mål

Efter uppgiften ska du kunna:

- förklara vad ett end-to-end-test (E2E-test) gör
- skriva ett Playwright-test som använder `expect`
- köra tester lokalt och förstå varför ett test misslyckas
- förklara hur Playwright-tester kan ingå i CI
- skapa ett GitHub Actions-workflow som kör tester

## Del 1 – Vad gör Playwright?

Playwright kan öppna en webbsida i en riktig webbläsare, klicka på knappar, skriva i formulär och kontrollera vad användaren ser. Ett sådant test kallas ofta **end-to-end-test** eftersom det provar ett helt användarflöde.

Tänk dig flödet:

```text
Öppna sidan → skriv en text → klicka på Lägg till → se texten i listan
```

Ett Playwright-test kan göra samma sak automatiskt. Om texten inte visas blir testet rött.

Ett test består ofta av tre delar:

1. **Förbered:** öppna sidan med `page.goto('/')`.
2. **Agera:** skriv och klicka med exempelvis `getByRole()` och `getByLabel()`.
3. **Kontrollera:** använd `expect()` för att se att rätt resultat visas.

Playwright väntar själv på många vanliga förändringar i gränssnittet. Använd därför kontroller som `await expect(...).toBeVisible()` i stället för att lägga in en fast paus med `waitForTimeout()`.

### E2E-test, komponenttest eller enhetstest?

- **E2E-test:** öppnar hela Next.js-sidan och testar ett användarflöde. Det är den typen av Playwright-test du skriver i den här uppgiften.
- **Komponenttest:** visar en React-komponent separat i en webbläsare och testar hur den ser ut och reagerar. Playwright stöder detta, men det kräver en särskild sida som renderar komponenten och därför mer konfiguration.
- **Enhetstest (unit test):** testar till exempel en funktion som sorterar en lista, utan att starta en webbläsare. Sådana tester skrivs vanligen med Vitest eller Jest.

Här väljer vi E2E-test eftersom målet är att kontrollera vad en användare faktiskt kan göra i sajten.

## Del 2 – Vad har detta med CI/CD att göra?

I den [tidigare uppgiften om GitHub Actions](https://chasacademy.codington.io/courses/course-1786469060740-46a27ea0/pages/item-1789920438331-ff964c21-e500-40e5-8829-b4cf8daa00e0) skapade du en pipeline som kontrollerar kod efter en push. Nu lägger du till **webbläsartester** i den kedjan:

```text
push / pull request
        ↓
GitHub checkar ut projektet
        ↓
Installerar paket och webbläsare
        ↓
Startar sajten
        ↓
Kör Playwright-tester
        ↓
Grön eller röd kontroll på GitHub
```

## Del 3 – Praktisk uppgift: testa en att göra-lista

### Steg 1 – Skapa ett Next.js-projekt

Skapa ett **nytt, separat Next.js-projekt**. Använd inte ditt bankprojekt. Du behöver Node.js, npm, Git och ett GitHub-konto.

```bash
npx create-next-app@latest playwright-todo
cd playwright-todo
npm install -D @playwright/test
npm pkg set scripts.test="playwright test"
npx playwright install chromium
```

`npm pkg set` kan updatera ´package.json´. I det här fallet lägger den till ett test-script.
`chromium` är webbläsaren som playwrite kör testerna i.

### Steg 2 – Bygg en liten att göra-lista

Ersätt innehållet i `app/page.tsx` med detta:

```tsx
"use client";

import { useState, type FormEvent } from "react";

type Task = { id: string; text: string };

export default function Home() {
  const [text, setText] = useState("");
  const [tasks, setTasks] = useState<Task[]>([]);

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const newText = text.trim();
    if (!newText) return;

    setTasks((current) => [
      ...current,
      { id: crypto.randomUUID(), text: newText },
    ]);
    setText("");
  }

  return (
    <main>
      <h1>Att göra-lista</h1>

      <form onSubmit={addTask}>
        <label htmlFor="task-input">Ny uppgift</label>
        <input
          id="task-input"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit">Lägg till</button>
      </form>

      {tasks.length === 0 && <p>Inga uppgifter än</p>}
      <ul>
        {tasks.map((task) => (
          <li key={task.id}>
            <span>{task.text}</span>
            <button
              type="button"
              onClick={() =>
                setTasks((current) =>
                  current.filter((item) => item.id !== task.id),
                )
              }
            >
              Ta bort
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
```

Ersätt även `app/layout.tsx` med en enkel layout utan externa typsnitt:

```tsx
export const metadata = { title: "Att göra-lista" };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="sv">
      <body>{children}</body>
    </html>
  );
}
```

`'use client'` behövs i `app/page.tsx` eftersom sidan använder React state och klickhändelser. Kör `npm run dev` och öppna `http://localhost:3000`. Kontrollera att du kan lägga till och ta bort en uppgift. Stoppa sedan servern med `Ctrl+C`.

### Steg 3 – Konfigurera Playwright

Skapa `playwright.config.js` i projektets rot:

```js
const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "./tests",
  use: {
    baseURL: "http://localhost:3000",
    browserName: "chromium",
  },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
  },
});
```

`baseURL` gör att testerna kan använda `page.goto('/')`. `webServer` gör att Playwright startar sajten före testerna, både lokalt och i CI.

### Steg 4 – Skriv tester

Skapa mappen `tests` och filen `tests/todo.spec.js`. Börja med detta test:

```js
const { test, expect } = require("@playwright/test");

test("visar rubrik och tom lista från början", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Att göra-lista" }),
  ).toBeVisible();
  await expect(page.getByText("Inga uppgifter än")).toBeVisible();
});
```

Skriv sedan **minst två egna tester** i samma fil:

1. Lägg till en uppgift. Kontrollera att den syns i listan och att texten `Inga uppgifter än` försvinner.
2. Lägg till en uppgift och ta bort den. Kontrollera att uppgiften försvinner och att texten `Inga uppgifter än` visas igen.

Använd gärna `page.getByLabel('Ny uppgift')`, `page.getByRole('button', { name: 'Lägg till' })` och `page.getByRole('listitem')`. Försök att kontrollera **vad användaren ser**, inte bara att ett klick gick att utföra.

Kör testerna:

```bash
npm test
```

Om ett test blir rött: läs felmeddelandet, kör `npx playwright test --ui` och undersök vilket steg som misslyckas. Justera koden eller testet tills alla tre testerna blir gröna.

### Steg 5 – Kör testerna på GitHub

Skapa ett GitHub-repo för miniprojektet och pusha koden. Se till att `node_modules`, `playwright-report` och `test-results` finns i `.gitignore`.

Skapa `.github/workflows/playwright.yml`:

```yaml
name: Playwright-tester

on:
  push:
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with:
          node-version: 22
          cache: npm
      - name: Installera paket
        run: npm ci
      - name: Kontrollera kod och bygg sajten
        run: |
          npm run lint
          npm run build
      - name: Installera Chromium
        run: npx playwright install --with-deps chromium
      - name: Kör Playwright-tester
        run: npm test
```

Pusha workflow-filen och öppna fliken **Actions** i ditt GitHub-repo. Kontrollera att jobbet körs och blir grönt. Öppna jobbets logg och hitta steget där Playwright-testerna kördes. GitHub startar en ny dator för jobbet, så både npm-paketen och Chromium måste installeras där.

### Steg 6 – Gör ett fel med flit

Ändra rubriken i `app/page.tsx` från `Att göra-lista` till `Mina uppgifter`, men låt testet vara kvar som det är. Pusha ändringen. Öppna den röda körningen i **Actions** och hitta vilket test och vilket påstående som misslyckades.

Uppdatera sedan testet så att det förväntar sig den nya rubriken. Kör testerna lokalt, pusha igen och kontrollera att körningen blir grön. Då har du sett hur CI upptäcker en ändring som bryter ett test.

## Del 4 – Frågor

1. Vad testar Playwright här som en kontroll av enbart JavaScript-funktioner inte skulle testa?
2. Varför behövs `webServer` i Playwright-konfigurationen?
3. Vad är skillnaden mellan att `npm test` fungerar på din dator och att jobbet blir grönt i GitHub Actions?
4. Var i workflowet sker CI? Sker någon delivery eller deployment?
5. Vilka användarflöden på din banksajt skulle vara rimliga att testa?
6. När skulle du välja ett enhetstest i stället för ett Playwright-test av hela sidan?

När du är klar ska du ha ett separat GitHub-repo med en fungerande sajt, minst tre gröna Playwright-tester och ett GitHub Actions-workflow som kör dem automatiskt. Du ska också ha sett en röd körning och sedan fått den grön igen.

### Vidare läsning

- [Playwright: skriva tester](https://playwright.dev/docs/writing-tests)
- [Playwright: lokatorer](https://playwright.dev/docs/locators)
- [Playwright: köra tester i CI](https://playwright.dev/docs/ci)
- [Playwright: komponenttester](https://playwright.dev/docs/test-components)
- [Next.js: testa med Playwright](https://nextjs.org/docs/app/guides/testing/playwright)
- [Next.js: enhetstester med Vitest](https://nextjs.org/docs/app/guides/testing/vitest)
- [GitHub Docs: GitHub Actions-workflows](https://docs.github.com/en/actions/concepts/workflows-and-actions/workflows)

# Workshop – tester i banksajten och GitHub Actions

Förra veckan körde ni er banksajt med **Docker Compose** och satte upp **GitHub Actions** för kontroller och deployment. Nu arbetar ni vidare i **samma bankprojekt**. Ni ska bygga en ny funktion som användaren kan se, testa bankens viktigaste flöden och låta testerna avgöra om en ny version får deployas.

En banksajt med registrering, inloggning, konto och insättning är en bra utgångspunkt. Era projekt kan se olika ut: anpassa sidnamn, sökvägar och kommandon till er egen kod. Ni har resten av veckan på er.

```text
Ändra kod → testa lokalt → push / pull request → GitHub Actions
                                              ↓
                               enhets- och E2E-tester
                                              ↓
                            deploy endast om allt är grönt
```

## Mål

Efter workshopen ska du kunna:

- välja vad som passar som enhetstest respektive end-to-end-test (E2E-test)
- skriva Playwright-tester för riktiga användarflöden i en sajt
- skriva Vitest-tester för logik i backend utan att starta hela applikationen
- köra frontend, backend och databas i en testmiljö med Docker Compose
- köra tester automatiskt i GitHub Actions och stoppa deployment när ett test misslyckas
- läsa ett misslyckat test och förstå vad som behöver rättas

## Del 1 – Bygg en transaktionshistorik

Bygg en ny **Transaktioner**-sida som går att nå från kontosidan. När en inloggad användare gör en insättning ska den sparas som en transaktion och visas på den nya sidan.

För godkänt ska funktionen uppfylla detta:

1. Spara varje lyckad insättning i databasen med belopp, tidpunkt och koppling till rätt konto/användare. Saldot och transaktionen ska uppdateras tillsammans så att historiken inte visar en insättning som saknas i saldot, eller tvärtom.
2. Skapa ett backend-anrop som hämtar den inloggade användarens transaktioner, med de senaste först. En användare ska inte kunna se någon annans historik. Ett ogiltigt eller saknat inloggningstoken ska ge ett tydligt felsvar.
3. Visa transaktionerna på en ny sida. Visa belopp och datum på ett läsbart sätt. Visa också ett begripligt tomt läge när kontot inte har några transaktioner.
4. Se till att historiken finns kvar efter omladdning och ny inloggning. Lägg till en länk mellan konto och transaktionssida.

Utgå gärna från samma inloggningsflöde som ni redan har. Förändra bara det som behövs för den nya funktionen.

**Databas på befintlig installation:** Om ni lägger till en tabell i `database/init.sql`, kom ihåg att den filen normalt bara körs när en *ny* databasvolym skapas. Gör även en SQL-migrering som kan köras mot er befintliga databas, lokalt och på EC2. Radera inte en befintlig volym för att få en ny tabell.

## Del 2 – Enhetstester med Vitest i backend

Plocka ut en liten del av bankens affärslogik till en funktion som kan testas separat. Ett bra exempel är validering av insättningsbelopp: beloppet ska vara ett ändligt tal större än noll. Använd sedan **samma funktion** i er route, så att testet faktiskt skyddar beteendet i applikationen.

Installera Vitest i `backend/` och lägg till ett kommando som kör testerna en gång, till exempel `vitest run`. Testa minst **fyra fall**: ett giltigt belopp, noll, ett negativt tal och `NaN` eller `Infinity`. Ni får gärna testa fler rena funktioner, till exempel formatering eller beräkning av saldo.

```text
backend/
  src/validateAmount.js     ← exempel på testbar funktion
  tests/validateAmount.test.js
```

Vitest passar här eftersom ni kan kontrollera logiken snabbt utan webbläsare eller databas. Ett test som bara kopierar funktionen in i testfilen testar inte er riktiga backendkod.

## Del 3 – E2E-tester med Playwright

Lägg Playwright i frontendprojektet. Testerna ska öppna banksajten i en riktig webbläsare och använda den backend och databas som startas med Docker Compose. Använd en **separat testdatabas**; kör aldrig testerna mot er publicerade banksajt eller dess databas.

Skriv minst **tre Playwright-tester** som tillsammans kontrollerar:

1. En besökare utan inloggning kan inte se kontosidan eller transaktionshistoriken.
2. En ny användare kan registrera sig, logga in, sätta in ett belopp och se rätt nytt saldo och samma insättning i historiken.
3. Historiken finns kvar efter omladdning eller ny inloggning. Ett ogiltigt belopp ska inte ändra saldo eller historik.

Ni kan dela upp dessa flöden i fler än tre tester. Lägg gärna till ett test med två användare som visar att deras historik är åtskild.

Använd `getByRole()` och `getByLabel()` där det går och kontrollera synligt resultat med `expect()`. Välj unika testanvändare eller återställ testdatabasen så att testerna fungerar även när de körs flera gånger. Vänta på att tjänsterna är redo innan testerna startar; fasta pauser som `waitForTimeout()` är ingen stabil lösning.

Exempel på struktur:

```text
frontend/
  playwright.config.ts
  tests/e2e/bank.spec.ts
```

Konfigurera Playwright med adressen till **frontendens publicerade port på er dator** som `baseURL` (till exempel `http://127.0.0.1:3002`). Starta hela stacken med Docker Compose före testkörningen. Om ni redan startar stacken i ett separat steg behöver Playwright inte starta en andra server via `webServer`.

Vi använder Playwright främst för E2E den här veckan. Komponenttester med Playwright kräver extra uppsättning och är frivilliga; prioritera fungerande E2E-tester och backendens enhetstester.

## Del 4 – Kör allt i GitHub Actions

Utöka ert befintliga workflow i `.github/workflows/`. Skapa inte en ny deploymentväg vid sidan av den gamla. Kontrollerna ska köras vid **push och pull request** till projektets huvudbranch (`main` eller `master`, beroende på ert repo).

Workflowet ska:

1. installera beroenden i rätt mappar (`frontend/` och `backend/`)
2. köra befintlig lint och build samt Vitest-testerna
3. installera Playwrights Chromium och nödvändiga systembibliotek
4. starta **frontend, backend och testdatabas** med Docker Compose och vänta tills de svarar
5. köra Playwright-testerna mot den lokala testmiljön i Actions
6. deploya **endast efter gröna kontroller**, och bara vid push till huvudbranchen – aldrig från en pull request

Om ni har separata jobb behöver deployment-jobbet bero på **alla** testjobb, till exempel:

```yaml
deploy:
  needs: [frontend, backend, e2e]
  if: github.event_name == 'push'
  # Behåll er befintliga deploy-konfiguration här.
```

Anpassa `needs` till era faktiska jobbnamn. Om ni i stället har ett gemensamt testjobb ska `deploy` bero på det. Behåll era GitHub Secrets för deployment; skriv aldrig hemliga värden i repo, testdata, loggar eller skärmbilder. Använd en färsk testdatabas i Actions och se till att lokal testkörning inte använder den vanliga databasvolymen.

Kör alla tester lokalt först. Pusha sedan och kontrollera att både Vitest och Playwright syns i **Actions** och blir gröna. Ändra därefter ett förväntat resultat i ett test så att körningen blir röd: kontrollera att deployment **inte** körs. Återställ testet, pusha igen och få en grön körning.

## VG – Uttag med skydd mot övertrassering

För **VG**, bygg också ett uttagsflöde. En inloggad användare ska kunna ta ut pengar från kontosidan. Uttaget ska synas i transaktionshistoriken som ett **uttag**, skilt från en insättning.

Krav för VG:

- Validera att beloppet är ändligt och större än noll, och neka uttag som är större än saldot. Misslyckade uttag får varken ändra saldo eller skapa en transaktion.
- Uppdatera saldo och historik i **en databastransaktion** så att båda ändringarna lyckas eller båda återställs.
- Skriv Vitest-tester för reglerna för giltigt uttag och otillräckligt saldo.
- Skriv Playwright-tester som visar ett lyckat uttag, ett nekat uttag och att rätt saldo och historik visas efter omladdning.
- Låt de nya testerna ingå i samma GitHub Actions-kontroller som stoppar deployment vid fel.

## Inlämning och bedömning

Lämna in en länk till ert GitHub-repo. Lägg en kort sektion i repots README med hur man startar **testmiljön**, kör Vitest och Playwright lokalt samt vilka flöden ni valt att testa. Visa också en länk till en grön Actions-körning och skriv kort vad som hände när ni avsiktligt gjorde ett test rött.

**G:** Transaktionshistorik, backendens enhetstester, E2E-tester och en GitHub Actions-kedja som stoppar deployment vid testfel fungerar enligt del 1–4.

**VG:** Alla G-krav är uppfyllda och uttagsflödet i VG-delen fungerar och testas på både enhets- och E2E-nivå.

**IG:** Kraven för G är inte uppfyllda.

### Frågor att fundera på

1. Vilka fel hittar ett Playwright-test av registrering och insättning som ett enhetstest av beloppsvalidering inte hittar?
2. Varför ska E2E-testerna köras mot en separat databas?
3. Vad händer med deployment-jobbet om ett test blir rött?
4. Varför måste en ny databastabell hanteras även på en installation som redan körs med Docker Compose?

### Vidare läsning

- [Playwright: skriva tester](https://playwright.dev/docs/writing-tests)
- [Playwright: köra tester i CI](https://playwright.dev/docs/ci)
- [Vitest: komma igång](https://vitest.dev/guide/)
- [GitHub Actions: beroenden mellan jobb](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#jobsjob_idneeds)
- [Docker Compose: uppstartsordning och healthchecks](https://docs.docker.com/compose/how-tos/startup-order/)

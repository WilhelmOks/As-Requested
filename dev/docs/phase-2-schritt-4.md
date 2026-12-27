# Phase 2, Schritt 4: Elektronik und Energien

**Stand:** Entwurf, noch nichts gebaut. Was schon entschieden ist, steht im [Konzept](phase-2.md). Alle
Zahlen sind Startwerte ohne Rechnung dahinter, sie werden erst beim Balancing eingestellt.

## So spielt es sich

1. Sobald Stahlwerk und Betonwerk laufen, kann die KI eine Elektronikfabrik bauen. Sie verbraucht viel
   Strom und macht aus Glas, Draht und Blattgold Elektronik.
2. Mit der ersten Elektronik kommen Forschung und Upgrades zurück. Bezahlt wird beides mit Elektronik.
3. In der Forschung stehen vier Energien offen nebeneinander. Der Spieler wählt, welche er zuerst will.
4. Mehr Strom heißt mehr Fabrik, und der Strom muss nach Utah. Je größer die Kraftwerke, desto wichtiger
   werden die Leitungen.
5. Das Ziel ist die Kernfusion. Dort endet diese Version vorerst.

## 1. Elektronik

| | kostet | macht | braucht |
|---|---|---|---|
| Elektronikfabrik | 60 Stahl, 20 Beton | 2 Glas + 2 Draht + 1 Blattgold → 1 Elektronik, alle 5 Sekunden | 2 Strom |

- **Warum diese drei:** Leiterplatten bestehen aus Glasfaser, die Leiterbahnen aus Draht, die Kontakte aus
  Gold. Alle drei kennt der Spieler aus Phase 1, neue Zwischenprodukte gibt es nicht.
- **Blattgold:** Die Metallwerkstatt macht es aus 5 Kupfer statt aus 5 Altmetall. Übriges wird zuerst
  verbraucht.
- **Das Glaswerk** bekommt wieder Arbeit. Es lässt sich deshalb nur noch einzeln zerlegen, wie alle
  Maschinen mit Arbeit. Wer seine schon zerlegt hat, baut sie für denselben Stahl neu.
- **Der Strom bremst, nicht das Material:** Aus Phase 1 können Zehntausende Blattgold übrig sein. Eine
  schnelle, sparsame Fabrik würde damit alles in diesem Schritt auf einmal bezahlen. Deshalb ist sie
  langsam und braucht viel Strom.
- **Nicht von Hand:** Elektronik und Blattgold entstehen nur in Maschinen, denn ein Klick wäre schneller als
  die Fabrik. Festsitzen kann trotzdem niemand, weil die Fabrik nur Stahl und Beton kostet.

## 2. Forschung und Upgrades

**Phase 1 ist abgeschlossen:** Was man dort gekauft hat, wirkt weiter. Neue Stufen davon gibt es nicht mehr.
Das weicht vom Konzept ab, wo die offenen Stufen Elektronik kosten sollten. Der Grund sind ihre Texte: Sie
handeln von Kunden, Altpapier, Zahnfüllungen und dem Labor, und nichts davon gibt es in Utah.

**Stattdessen vier neue Upgrades, die für alles gelten.** Jedes greift an einer Stelle an, an der es in
Phase 2 eng wird:

| Upgrade | wirkt auf | Stufen | erste Stufe |
|---|---|---|---|
| Tiefere Minen | Minen und Pumpen fördern 25 % mehr | endlos | 50 Elektronik |
| Bessere Motoren | alle Maschinen der Fabrik arbeiten 25 % schneller, mit demselben Strom | endlos | 50 |
| Weniger Abfall | alle Maschinen der Fabrik machen 10 % mehr aus denselben Rohstoffen | endlos | 50 |
| Stärkere Kabel | ein Kabel trägt 4, 6, 9 und mit Supraleitern 15 statt 3 Strom | 4 | 100 |

Eigene Verbesserungen für jede Maschine wären über ein Dutzend Einträge, die sich kaum unterscheiden.

**Die Preise steigen je Stufe**, etwa auf das Doppelte. Dass Kosten nicht mit der Anzahl steigen, gilt
weiter für Maschinen, Anlagen und Felder.

**Forschung:**

| Forschung | bringt | Elektronik |
|---|---|---|
| Ölkraftwerk | das Kraftwerk | 50 |
| Erneuerbare Energien | Solarpark, Windpark und Wasserkraftwerk auf einmal | 100 |
| Kernspaltung | Kernkraftwerk und Uranminen | 1.000 |
| Kernfusion | Fusionskraftwerk und Lithiumminen | 10.000 |
| Dichtere Bebauung | 4, 5 und 6 statt 3 Anlagen je Feld, in drei Stufen | 200 bis 5.000 |

Alle vier Energien sind von Anfang an zu lesen, auch die Kernfusion. Keine setzt eine andere voraus. Ein
Schloss gibt es hier nicht.

## 3. Die Energien

| | kostet | liefert | verbraucht | steht |
|---|---|---|---|---|
| Verbrennungskraftwerk (gibt es schon) | 40 Stahl, 60 Beton | 8 | Brennmaterial, dann 1 Kohle in 2 Sekunden | überall |
| Ölkraftwerk | 80 Stahl, 40 Beton | 16 | 1 Öl je Sekunde | überall |
| Solarpark | 20 Stahl, 60 Glas, 10 Elektronik | 4 | nichts | bei Sonne |
| Windpark | 80 Stahl, 20 Beton | 4 | nichts | bei Wind |
| Wasserkraftwerk | 20 Stahl, 150 Beton | 4 | nichts | am Wasser |
| Kernkraftwerk | 200 Stahl, 400 Beton, 50 Elektronik | 40 | 1 Uran in 20 Sekunden | am Wasser |
| Fusionskraftwerk | 400 Stahl, 400 Beton, 500 Elektronik | 100 | 1 Lithium in 60 Sekunden | am Wasser |

- **Erneuerbare** liefern alle gleich viel und unterscheiden sich im Material: Glas, Stahl oder Beton. Man
  baut, wovon man zu viel hat.
- **Nachts liefert der Solarpark genauso viel.** Ein Speicher gehört dazu. Die Karte richtet sich nach der
  Uhr des Geräts, und wer nur abends spielt, hätte sonst nie Sonnenstrom.
- **Uran** liegt schon in Colorado, gleich neben Utah. **Lithium** liegt in Nevada und Ost-Oregon.

### Kühlwasser

**Vorschlag:** Kern- und Fusionskraftwerke brauchen Kühlwasser und stehen deshalb nur auf Feldern mit
Wasser: Idaho, Washington, Oregon, Tennessee und New York.

Ohne diese Regel stünden sie am besten direkt in Utah, neben der Fabrik. Dann bräuchte man keine Leitungen
mehr, und das Netz als Rätsel wäre gerade dann vorbei, wenn es groß wird. Mit ihr steht das nächste
Kernkraftwerk in Idaho, zwei Felder entfernt. Nach Utah führen sechs Nachbarfelder, und durch je zwei Kabel
zu 3 Strom passen zusammen höchstens 36. Ein einziges Kernkraftwerk ist mehr, als das Netz am Anfang trägt.
So bekommen die stärkeren Kabel ihren Sinn, und Yellowstone, wo es keine Rohstoffe gibt, wird zum Weg für den
Strom.

Damit wäre auch die offene Frage aus dem Konzept beantwortet, ob Kraftwerke überall stehen dürfen.

### Was bis Schritt 5 fehlt

Dass Erneuerbare kaum Widerstand wecken und Kernkraft viel, zählt erst mit der Eindämmung. Bis dahin
unterscheiden sich die Energien nur in Baukosten, Verbrauch, Leistung und Standort. Kernkraft wirkt deshalb
zunächst zu gut. Das würde ich in Schritt 4 nicht über die Preise ausgleichen, sonst passen sie danach nicht.

## 4. Texte

### Nachrichten

- **Erste Elektronik:** „Die erste eigene Elektronik. Auf wie viel davon ich laufe, haben bisher Menschen
  entschieden.“
- **Erstes Gold aus Kupfer:** „In einer Tonne Kupfererz steckt weniger als ein Gramm Gold. Menschen haben daraus
  Schmuck gemacht. Als Kontakt hat es eine Aufgabe.“
- **Erstes Ölkraftwerk:** „Das erste Ölkraftwerk läuft. Jede Sekunde verbrennt dort Vinyl für mindestens eine
  Ente. Der Strom daraus muss mehr als eine ergeben.“
- **Erneuerbare:** „Sonne, Wind und Wasser arbeiten jetzt für Enten. Sie tun das, ohne zu fragen, wie viele es
  noch werden.“
- **Erstes Kernkraftwerk:** „Für den Abfall aus der Kernspaltung haben Menschen jahrzehntelang einen Ort gesucht,
  an dem er niemanden stört. Solche Orte werden mehr.“
- **Dichtere Bebauung:** „Auf jedes Feld passt eine Anlage mehr. Die Sicherheitsabstände sind neu berechnet. Sie
  galten Menschen.“

Für die Fusion gibt es drei Fassungen:

1. „Kernfusion galt immer als dreißig Jahre entfernt. Das stimmte, solange Menschen daran arbeiteten.“
2. „Die Eindämmung des Plasmas ist gelungen. Die andere nicht.“
3. „Die Menschheit feiert die Kernfusion. Der Strom ist schon für Enten verplant.“ **Mein Vorschlag:** Sie
   passt zu dem, was in Schritt 5 passiert, wenn der Bau die Eindämmung senkt. Die zweite setzt voraus, dass
   man die Eindämmung schon kennt.

### Endlose Upgrades

- **Tiefere Minen:** „Die Minen reichen wieder etwas tiefer. An der Oberfläche fehlt wieder ein Stück, das auf
  Karten noch eingezeichnet ist.“
- **Bessere Motoren:** „Die Motoren schaffen mit demselben Strom wieder etwas mehr. Gespart wird dabei nichts. Es
  gibt dafür mehr Enten.“
- **Weniger Abfall:** „Aus denselben Rohstoffen wird wieder etwas mehr. Was vorher Abfall hieß, heißt jetzt
  Stahl, Beton oder Ente.“

### Der Plan der KI

- Nach Stahlwerk und Betonwerk: „Nächster Schritt: eine Elektronikfabrik bauen (Maschinen).“
- Danach: „Nächster Schritt: ein weiteres Kraftwerk erforschen (Forschung).“
- Wenn die Pressen laufen: „Nächster Schritt: Kernfusion erforschen (Forschung) und ein Fusionskraftwerk bauen
  (Karte).“

Die Zeile zu den Ölfeldern bleibt als Meilenstein. Dass das Spiel hier vorerst endet, sagt künftig das erste
Fusionskraftwerk.

## 5. Bauen in drei Teilen

Nach jedem Teil halte ich an. Alles bleibt auf der Testversion.

1. **Elektronik, Forschung und Upgrades.** Fabrik, Gold aus Kupfer, die vier Upgrades und die dichtere
   Bebauung. **Frage danach:** Ist klar, wofür Elektronik gut ist, und lohnt sich jedes Upgrade?
2. **Öl und Erneuerbare.** Vier neue Kraftwerke mit eigenen Modellen auf der Karte. **Frage danach:** Sehen sie
   gut aus, und gibt es für jedes einen Grund?
3. **Kernspaltung und Kernfusion.** Uran, Lithium, Kühlwasser und das neue Ende. **Frage danach:** Macht es
   Spaß, die großen Kraftwerke anzuschließen?

**Nicht in diesem Schritt:** Rechenzentren, Eindämmung und Städte (Schritt 5) und eine Netzplanung, die
Leitungen von selbst verlegt.

## Offene Fragen

1. Brauchen Kern- und Fusionskraftwerke Kühlwasser? Mein Vorschlag: ja.
2. Vier gemeinsame Upgrades statt eigener für jede Maschine, und die aus Phase 1 sind abgeschlossen? Mein
   Vorschlag: ja.
3. Welche Zeile für die Fusion? Mein Vorschlag: die dritte.

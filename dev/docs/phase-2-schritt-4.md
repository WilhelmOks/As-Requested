# Phase 2, Schritt 4: Elektronik und Energien

**Stand:** Zweiter Entwurf, noch nichts gebaut. Was unter **Entschieden** steht, kommt von dir, der Rest ist
offen. Das Übrige steht im [Konzept](phase-2.md). Alle Zahlen sind Startwerte ohne Rechnung dahinter, sie
werden erst beim Balancing eingestellt.

## So spielt es sich

1. Sobald Stahlwerk und Betonwerk laufen, kann die KI eine Elektronikfabrik bauen. Sie verbraucht viel
   Strom und macht aus Sand, Kupfer und Blattgold Elektronik.
2. Mit der ersten Elektronik kommen Forschung und Upgrades zurück. Bezahlt wird beides mit Elektronik.
3. In der Forschung stehen vier Energien offen nebeneinander. Der Spieler wählt, welche er zuerst will.
4. Mehr Strom heißt mehr Fabrik, und der Strom muss nach Utah. Je größer die Kraftwerke, desto wichtiger
   werden die Leitungen.
5. Das Ziel ist die Kernfusion. Dort endet diese Version vorerst.

## 1. Elektronik

| | kostet | macht | braucht |
|---|---|---|---|
| Elektronikfabrik | 60 Stahl, 20 Beton | 2 Sand + 1 Kupfer + 1 Blattgold → 1 Elektronik, alle 5 Sekunden | 2 Strom |
| Kupferhütte | 30 Stahl | 1 Kupfer → 2 Draht oder 5 Kupfer → 1 Blattgold, das Knappste zuerst, alle 2 Sekunden | 1 Strom |

- **Warum diese drei:** Aus Sand wird Silizium für die Chips, aus Kupfer werden die Leiterbahnen, aus Gold die
  Kontakte, weil es nicht anläuft. Jedes hat eine eigene Aufgabe, und so ist es auch in echter Elektronik.
  Verworfen: Glas und Draht. Silizium als eigenes Material wäre eine Maschine mehr, ohne dass man etwas Neues
  zu entscheiden hätte.
- **Draht** bleibt für die Stromleitungen.
- **Die Kupferhütte ersetzt die Metallwerkstatt** (Vorschlag). Die alte hat Altmetall verarbeitet, und das gibt
  es nicht mehr. Dass Gold als Nebenprodukt aus Kupfer kommt, passt zu einer Hütte besser als zu einer Werkstatt.
  Übriges Blattgold wird zuerst verbraucht.
- **Damit gilt eine einfache Regel:** Von den Maschinen aus Phase 1 arbeiten nur die Formpressen weiter. Alle
  anderen zerlegt man zu Stahl.
- **Der Strom bremst, nicht das Material:** Aus Phase 1 können Zehntausende Blattgold übrig sein. Eine
  schnelle, sparsame Fabrik würde damit alles in diesem Schritt auf einmal bezahlen. Deshalb ist sie
  langsam und braucht viel Strom.
- **Nicht von Hand:** Elektronik und Blattgold entstehen nur in Maschinen, denn ein Klick wäre schneller als
  die Fabrik. Festsitzen kann trotzdem niemand, weil die Fabrik nur Stahl und Beton kostet.

## 2. Forschung und Upgrades

**Entschieden:** Upgrades und Forschung aus Phase 1 wirken nicht mehr. Du entscheidest, ob einzelne davon
bleiben. Durchgesehen habe ich alle:

| Aus Phase 1 | in Phase 2 sinnvoll? |
|---|---|
| Pressverfahren (mehr Enten aus demselben Vinyl) | **ja**, dieselben Pressen, dasselbe Vinyl |
| Schnellere Pressen | **ja**, dieselben Pressen |
| Stärkere Hämmer, Metallurgie | nur, wenn die Metallwerkstatt bleibt. Metallurgie handelt von Altmetall |
| Heißere Öfen, Recyclingverfahren | nein, sie gehören zum alten Glas- und Papierwerk |
| Schnellere Spindeln, Spinnverfahren | nein, die Spinnerei hat keine Arbeit mehr |
| Werbung, Veredelung, Preispsychologie, Wellentest, Sammlerwert, Unboxing, Marktforschung, Verpackungsabteilung | nein, es gibt keine Käufer |
| Lieferantenrabatt, beide Daueraufträge | nein, es gibt keine Lieferanten |
| Eigene Werkstatt | nein, von Hand herstellen kann man in Phase 2 ohnehin |

**Vorschlag:** Die beiden für die Pressen wirken weiter, neue Stufen davon gibt es nicht. Wer am Ende von Phase 1
üblicherweise je acht Stufen hat, macht damit gut doppelt so viele Enten aus demselben Vinyl, und jede Presse
schafft gut das Sechsfache. Ohne sie wären dieselben Pressen nach dem Schnitt plötzlich schlechter, und das
müsste das Spiel erklären.

**Entschieden: vier neue Upgrades, die für alles gelten.** Jedes greift an einer Stelle an, an der es in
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
| Erneuerbare Energien | Solarpark, Windpark und Wasserkraftwerk auf einmal, dazu die Glashütte | 100 |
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
- **Glas** braucht nur der Solarpark. **Entschieden:** Es kommt aus einem neuen Werk, denn das alte machte Glas
  und Karton. **Vorschlag:** die Glashütte für 30 Stahl. Sie macht aus 2 Sand und 1 Kalk 1 Glas, alle 2 Sekunden
  mit 1 Strom. Übriges Glas aus Phase 1 wird zuerst verbraucht.
- **Nachts liefert der Solarpark genauso viel.** Ein Speicher gehört dazu. Die Karte richtet sich nach der
  Uhr des Geräts, und wer nur abends spielt, hätte sonst nie Sonnenstrom.
- **Uran** liegt schon in Colorado, gleich neben Utah. **Lithium** liegt in Nevada und Ost-Oregon.

### Kühlwasser

**Entschieden:** Kern- und Fusionskraftwerke brauchen Kühlwasser und stehen deshalb nur auf Feldern mit
Wasser: Idaho, Washington, Oregon, Tennessee und New York.

Ohne diese Regel stünden sie am besten direkt in Utah, neben der Fabrik. Dann bräuchte man keine Leitungen
mehr, und das Netz als Rätsel wäre gerade dann vorbei, wenn es groß wird. Mit ihr steht das nächste
Kernkraftwerk in Idaho, zwei Felder entfernt. Nach Utah führen sechs Nachbarfelder, und durch je zwei Kabel
zu 3 Strom passen zusammen höchstens 36. Ein einziges Kernkraftwerk ist mehr, als das Netz am Anfang trägt.
So bekommen die stärkeren Kabel ihren Sinn, und Yellowstone, wo es keine Rohstoffe gibt, wird zum Weg für den
Strom.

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

**Vorgemerkt:** Die Zeile zur Kernfusion fehlt noch. Verworfen:

- „Kernfusion galt immer als dreißig Jahre entfernt. Das stimmte, solange Menschen daran arbeiteten.“
- „Die Eindämmung des Plasmas ist gelungen. Die andere nicht.“
- „Die Menschheit feiert die Kernfusion. Der Strom ist schon für Enten verplant.“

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

1. **Elektronik, Forschung und Upgrades.** Kupferhütte und Elektronikfabrik, die vier Upgrades und die dichtere
   Bebauung. Upgrades aus Phase 1 hören auf zu wirken. **Frage danach:** Ist klar, wofür Elektronik gut ist, und lohnt sich jedes Upgrade?
2. **Öl und Erneuerbare.** Glashütte und vier neue Kraftwerke mit eigenen Modellen auf der Karte. **Frage danach:** Sehen sie
   gut aus, und gibt es für jedes einen Grund?
3. **Kernspaltung und Kernfusion.** Uran, Lithium, Kühlwasser und das neue Ende. **Frage danach:** Macht es
   Spaß, die großen Kraftwerke anzuschließen?

**Nicht in diesem Schritt:** Rechenzentren, Eindämmung und Städte (Schritt 5) und eine Netzplanung, die
Leitungen von selbst verlegt.

## Offene Fragen

1. Elektronik aus Sand, Kupfer und Blattgold? Mein Vorschlag: ja.
2. Ersetzt eine Kupferhütte die Metallwerkstatt? Mein Vorschlag: ja.
3. Welche Upgrades aus Phase 1 wirken weiter? Mein Vorschlag: nur die beiden der Pressen.

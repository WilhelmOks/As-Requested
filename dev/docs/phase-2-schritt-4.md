# Phase 2, Schritt 4: Elektronik und Energien

**Stand:** Dritter Entwurf, noch nichts gebaut. Was unter **Entschieden** steht, kommt von dir, der Rest ist
offen. Das Übrige steht im [Konzept](phase-2.md). Alle Zahlen sind Startwerte ohne Rechnung dahinter, sie
werden erst beim Balancing eingestellt.

## So spielt es sich

1. Sobald Stahlwerk und Betonwerk laufen, kann die KI ein Siliziumwerk und eine Elektronikfabrik bauen. Beide
   verbrauchen viel Strom. Aus Silizium, Kupfer und Blattgold entsteht Elektronik.
2. Mit der ersten Elektronik kommen Forschung und Upgrades zurück. Bezahlt wird beides mit Elektronik.
3. In der Forschung stehen vier Energien offen nebeneinander. Der Spieler wählt, welche er zuerst will.
4. Mehr Strom heißt mehr Fabrik, und der Strom muss nach Utah. Je größer die Kraftwerke, desto wichtiger
   werden die Leitungen.
5. Das Ziel ist die Kernfusion. Dort endet diese Version vorerst.

## 1. Elektronik

| | kostet | macht | braucht |
|---|---|---|---|
| Siliziumwerk | 30 Stahl | 2 Sand + 1 Kohle → 1 Silizium, alle 2 Sekunden | 2 Strom |
| Elektronikfabrik | 60 Stahl, 20 Beton | 1 Silizium + 1 Kupfer + 1 Blattgold → 1 Elektronik, alle 5 Sekunden | 2 Strom |

- **Entschieden, warum diese drei:** Aus Silizium sind die Chips, aus Kupfer die Leiterbahnen, aus Gold die
  Kontakte, weil es nicht anläuft. Verworfen: Glas und Draht.
- **Silizium** ist ein eigenes Material, weil es zwei Zwecke hat: Elektronik und Solarparks. Echtes Silizium
  entsteht genauso, aus Quarzsand und Kohle in einem sehr stromhungrigen Ofen.
- **Glas** braucht dann niemand mehr. **Vorschlag:** Was übrig ist, wird beim Schnitt zu Sand gemahlen, 1 zu 1, so
  wie das Altmetall zu Stahl wird. Ein neues Glaswerk ist damit unnötig, und das alte bleibt ohne Arbeit.
- **Die Metallwerkstatt bleibt. Entschieden.** Sie zieht wie bisher Draht aus Kupfer und schlägt das Blattgold
  aus 5 Kupfer statt aus 5 Altmetall. Übriges Blattgold wird zuerst verbraucht. Verworfen: eine Kupferhütte an
  ihrer Stelle, das wäre nur ein neuer Name.
- **Draht** bleibt für die Stromleitungen.
- **Der Strom bremst, nicht das Material:** Aus Phase 1 können Zehntausende Blattgold übrig sein. Eine
  schnelle, sparsame Fabrik würde damit alles in diesem Schritt auf einmal bezahlen. Deshalb ist sie
  langsam und braucht viel Strom.
- **Nicht von Hand:** Silizium, Blattgold und Elektronik entstehen nur in Maschinen, denn ein Klick wäre
  schneller als die Fabrik. Festsitzen kann trotzdem niemand, weil alle drei Maschinen nur Stahl und Beton kosten.

## 2. Forschung und Upgrades

**Entschieden:** Upgrades und Forschung aus Phase 1 wirken nicht mehr, außer bei den Formpressen. Bei der
Metallwerkstatt ist es noch dein Vielleicht, ich würde sie behalten.

| Aus Phase 1 | wirkt weiter? |
|---|---|
| Pressverfahren, Schnellere Pressen | **ja** |
| Stärkere Hämmer, Metallurgie | **ja** (Vorschlag), denn die Metallwerkstatt arbeitet weiter |
| Heißere Öfen, Recyclingverfahren | nein, sie gehören zum alten Glas- und Papierwerk |
| Schnellere Spindeln, Spinnverfahren | nein, die Spinnerei hat keine Arbeit mehr |
| Werbung, Veredelung, Preispsychologie, Wellentest, Sammlerwert, Unboxing, Marktforschung, Verpackungsabteilung | nein, es gibt keine Käufer |
| Lieferantenrabatt, beide Daueraufträge | nein, es gibt keine Lieferanten |
| Eigene Werkstatt | nein, von Hand herstellen kann man in Phase 2 ohnehin |

Damit gilt eine einfache Regel, die niemand erklären muss: **Was eine Maschine verbessert, die weiterarbeitet,
wirkt weiter.** Neue Stufen davon gibt es nicht, dafür sind die neuen Upgrades da.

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
| Solarpark | 20 Stahl, 60 Silizium, 10 Elektronik | 4 | nichts | bei Sonne |
| Windpark | 80 Stahl, 20 Beton | 4 | nichts | bei Wind |
| Wasserkraftwerk | 20 Stahl, 150 Beton | 4 | nichts | am Wasser |
| Kernkraftwerk | 200 Stahl, 400 Beton, 50 Elektronik | 40 | 1 Uran in 20 Sekunden | am Wasser |
| Fusionskraftwerk | 400 Stahl, 400 Beton, 500 Elektronik | 100 | 1 Lithium in 60 Sekunden | am Wasser |

- **Erneuerbare** liefern alle gleich viel und unterscheiden sich im Material: Silizium, Stahl oder Beton. Man
  baut, wovon man zu viel hat.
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

1. **Elektronik, Forschung und Upgrades.** Siliziumwerk und Elektronikfabrik, Gold aus Kupfer, die vier Upgrades
   und die dichtere Bebauung. **Frage danach:** Ist klar, wofür Elektronik gut ist, und lohnt sich jedes Upgrade?
2. **Öl und Erneuerbare.** Vier neue Kraftwerke mit eigenen Modellen auf der Karte. **Frage danach:** Sehen sie
   gut aus, und gibt es für jedes einen Grund?
3. **Kernspaltung und Kernfusion.** Uran, Lithium, Kühlwasser und das neue Ende. **Frage danach:** Macht es
   Spaß, die großen Kraftwerke anzuschließen?

**Nicht in diesem Schritt:** Rechenzentren, Eindämmung und Städte (Schritt 5) und eine Netzplanung, die
Leitungen von selbst verlegt.

## Offene Fragen

1. Wird übriges Glas beim Schnitt zu Sand? Mein Vorschlag: ja.
2. Wirken auch die beiden Upgrades der Metallwerkstatt weiter? Mein Vorschlag: ja.

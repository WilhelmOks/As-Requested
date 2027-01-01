# Phase 2, Schritt 4: Elektronik und Energien

**Stand:** Alle drei Teile sind gebaut und auf der Testversion spielbar. Was unter
**Entschieden** steht, kommt von dir. Das Übrige steht im [Konzept](phase-2.md). Alle Zahlen sind Startwerte
ohne Rechnung dahinter, sie werden erst beim Balancing eingestellt.

## So spielt es sich

1. Sobald Stahlwerk und Betonwerk gebaut sind, kann die KI ein Siliziumwerk und eine Elektronikfabrik bauen. Beide
   verbrauchen viel Strom. Aus Silizium, Kupfer und Blattgold entsteht Elektronik. Beide stehen mit dem Rechenzentrum
   in einer eigenen Kachel „Hightech“, weil die der Maschinen sonst zu lang wird.
2. Mit Stahlwerk und Betonwerk kommen auch diese Upgrades, mit der ersten Elektronik die Forschung. Forschung
   kostet Elektronik, ein Upgrade das, woraus es besteht.
3. In der Forschung stehen vier Energien offen nebeneinander. Der Spieler wählt, welche er zuerst will.
4. Mehr Strom heißt mehr Fabrik.
5. Das Ziel ist die Kernfusion. Dort endet diese Version vorerst.

## 1. Elektronik

| | kostet | macht | braucht |
|---|---|---|---|
| Siliziumwerk | 30 Stahl | 2 Sand + 1 Kohle → 1 Silizium, alle 2 Sekunden | 1,8 Strom |
| Elektronikfabrik | 60 Stahl, 20 Beton | 1 Silizium + 1 Kupfer + 1 Blattgold → 1 Elektronik, alle 5 Sekunden | 1,5 Strom |

- **Entschieden, warum diese drei:** Aus Silizium sind die Chips, aus Kupfer die Leiterbahnen, aus Gold die
  Kontakte, weil es nicht anläuft. Verworfen: Glas und Draht.
- **Silizium** ist ein eigenes Material, weil es nicht nur in der Elektronik steckt: Solarparks und
  einige Upgrades brauchen es auch. **Entschieden:** Solarparks kosten Silizium, aber keine Elektronik, denn die ist
  knapp und wird für die Forschung gebraucht. Echtes Silizium entsteht genauso, aus Quarzsand und Kohle in einem sehr stromhungrigen Ofen.
- **Glas. Entschieden:** Das Betonwerk mahlt übriges Glas mit und nimmt es statt Sand, 1 zu 1, bis keines mehr
  da ist. Deine Bedingung dafür: Später braucht wirklich nichts mehr Glas. Das gilt für alle geplanten Schritte.
  Das alte Glaswerk bleibt ohne Arbeit. Verworfen: das Glas beim Schnitt zu Sand mahlen, das wäre schwer zu
  erklären, und ein neues Glaswerk.
- **Die Metallwerkstatt bleibt. Entschieden.** Sie zieht wie bisher Draht aus Kupfer und schlägt das Blattgold
  aus 5 Kupfer statt aus 5 Altmetall. Übriges Blattgold wird zuerst verbraucht. Verworfen: eine Kupferhütte an
  ihrer Stelle, das wäre nur ein neuer Name.
- **Blattgold nur nach Bedarf:** Die Werkstatt schlägt nur so viel, wie die Elektronikfabrik verbraucht, mit
  einem Vorrat für etwa eine Minute. Den Rest ihrer Zeit zieht sie Draht. So gibt es nichts einzustellen, und
  kein Kupfer wird zu Gold, das niemand braucht.
- **Draht** bleibt für Kraftwerke und Upgrades. **Entschieden:** Weil die Upgrades der Metallwerkstatt aus Phase 1 weiter
  gelten, kommt sehr viel davon heraus, und deshalb kostet alles entsprechend viel Draht. Verworfen: weniger Draht aus einem
  Kupfer als in Phase 1, denn das sieht im Spiel niemand, und mehr Strom für die Werkstatt, denn der bremst kaum.
- **Der Strom bremst, nicht das Material:** Aus Phase 1 können Zehntausende Blattgold übrig sein. Eine
  schnelle, sparsame Fabrik würde damit alles in diesem Schritt auf einmal bezahlen. Deshalb ist sie
  langsam und braucht viel Strom.
- **Nicht von Hand:** Silizium, Blattgold und Elektronik entstehen nur in Maschinen, denn ein Klick wäre
  schneller als die Fabrik. Festsitzen kann trotzdem niemand, weil alle drei Maschinen nur Stahl und Beton kosten.

## 2. Forschung und Upgrades

**Entschieden:** Upgrades und Forschung aus Phase 1 wirken nicht mehr, außer bei den Formpressen und der
Metallwerkstatt.

| Aus Phase 1 | wirkt weiter? |
|---|---|
| Pressverfahren, Schnellere Pressen | **ja** |
| Stärkere Hämmer, Metallurgie | **ja**, denn die Metallwerkstatt arbeitet weiter |
| Heißere Öfen, Recyclingverfahren | nein, sie gehören zum alten Glas- und Papierwerk |
| Schnellere Spindeln, Spinnverfahren | nein, die Spinnerei hat keine Arbeit mehr |
| Werbung, Veredelung, Preispsychologie, Wellentest, Sammlerwert, Unboxing, Marktforschung, Verpackungsabteilung | nein, es gibt keine Käufer |
| Lieferantenrabatt, beide Daueraufträge | nein, es gibt keine Lieferanten |
| Eigene Werkstatt | nein, von Hand herstellen kann man in Phase 2 ohnehin |

Damit gilt eine einfache Regel, die niemand erklären muss: **Was eine Maschine verbessert, die weiterarbeitet,
wirkt weiter.**

**Entschieden: Diese vier gibt es auch in Phase 2 weiter zu haben**, damit niemand gezwungen ist, sie in Phase 1 zu
kaufen. Sie kosten dann kein Geld, sondern nach derselben Regel wie die neuen: das Upgrade das, woraus es besteht, die
Forschung Elektronik. Jede Stufe kostet doppelt so viel wie die davor, und die Stufen aus Phase 1 zählen mit.

| Aus Phase 1 | wirkt auf | erste Stufe überhaupt | neunte |
|---|---|---|---|
| Schnellere Pressen | Formpressen arbeiten 15 % schneller | 10 Stahl | 2.560 Stahl |
| Stärkere Hämmer | Metallwerkstätten arbeiten 40 % schneller | 20 Stahl | 5.120 Stahl |
| Pressverfahren | 10 % mehr Enten aus demselben Vinyl | 5 Elektronik | 1.280 Elektronik |
| Metallurgie | 18 % mehr aus demselben Kupfer | 10 Elektronik | 2.560 Elektronik |

Wo eine Logzeile von Käufern, Werbung oder Altmetall spricht, steht in Phase 2 eine andere.

**Entschieden: vier neue Upgrades, die für alles gelten.** Jedes greift an einer Stelle an, an der es in
Phase 2 eng wird:

| Upgrade | wirkt auf | Stufen | erste Stufe |
|---|---|---|---|
| Tiefere Minen | Minen und Pumpen fördern 25 % mehr | endlos | 100 Stahl, 100 Beton |
| Schnellere Motoren | alle Maschinen der Fabrik arbeiten 25 % schneller und brauchen 25 % mehr Strom | endlos | 400 Draht, 100 Stahl |
| Weniger Abfall | alle Maschinen der Fabrik machen 20 % mehr aus denselben Rohstoffen | endlos | 50 Elektronik |
| Stärkere Kabel | alle Kraftwerke bringen 10, 20, 35 und mit Supraleitern 50 % mehr Strom aus demselben Brennstoff | 4 | 800 Draht |

**Entschieden: Forschung kostet Elektronik, ein Upgrade kostet das, woraus es besteht.** Vorher kostete beides
Elektronik, und die zwei Kacheln unterschieden sich kaum. Stahl, Beton und Draht braucht man auch für Felder, Anlagen und
Maschinen, also entscheidet man zwischen Ausbauen und Verbessern. Bei den Kabeln kommt zum Draht mit jeder Stufe etwas
anderes: Stahl für höhere Masten, Silizium für die Stromrichter, Elektronik für die Supraleiter. Die Upgrades gegen den
Widerstand stehen in [Schritt 5](phase-2-schritt-5.md#zwei-upgrades-gegen-den-widerstand), die der übrigen Sektoren in
[Schritt 6](phase-2-schritt-6.md).

Ein Upgrade ist zu haben, sobald man herstellen kann, was seine erste Stufe kostet: mit Stahlwerk und Betonwerk, und wenn
es Elektronik kostet, mit der ersten Elektronik. Nur die beiden gegen den Widerstand kommen schon mit dem ersten
übernommenen Feld. Die Kosten stehen nur auf den Buttons. Über der Forschung steht
weiter der Vorrat an Elektronik, weil dort alles dasselbe kostet.

Eigene Verbesserungen für jede Maschine wären über ein Dutzend Einträge, die sich kaum unterscheiden.

**Die Preise steigen je Stufe**, bei den endlosen jedes Mal auf das Doppelte. Maschinen und Anlagen haben einen kleineren
Faktor (siehe [Kosten](phase-2.md#der-schnitt)).

**Forschung:**

| Forschung | bringt | Elektronik |
|---|---|---|
| Strom aus Öl | das Ölkraftwerk | 50 |
| Erneuerbare Energien | Solarpark, Windpark und Wasserkraftwerk auf einmal | 100 |
| Kernspaltung | Kernkraftwerk und Uranminen | 1.000 |
| Kernfusion | Fusionskraftwerk und Lithiumminen | 10.000 |
| Dichtere Bebauung | 4, 5 und 6 statt 3 Bauplätze je Feld, in drei Stufen | 200 bis 5.000 |

Öl, Erneuerbare und Kernspaltung sind von Anfang an zu lesen. Die Kernfusion kommt erst mit dem ersten eigenen
Lithiumfeld dazu, siehe [Schritt 6](phase-2-schritt-6.md). Keine setzt eine andere voraus.

**Schlösser wie in Phase 1.** Vor der ersten Elektronik zeigt die Forschung ein Schloss mit „Elektronik hergestellt
0 / 1“. Dasselbe steht bei den Upgrades für „Weniger Abfall“ und in „Hightech“ für das Rechenzentrum. Daneben steht in
beiden Kacheln am Anfang „Stahlwerk und Betonwerk 0 / 2“ für das, was mit ihnen kommt, und bei den Upgrades „Übernommene
Felder 0 / 1“. Was ein bestimmtes Feld braucht, bekommt ein eigenes Schloss in seiner Kachel, etwa „Eigenes Feld:
Lithium 0 / 1“. Es erscheint, sobald man einen Sektor mit so einem Feld betreten könnte, also mit der Weltkarte. Was
dahinter steckt, sagt das Schloss nicht.

## 3. Die Energien

| | kostet | liefert | verbraucht | steht |
|---|---|---|---|---|
| Heizkraftwerk (gibt es schon) | 200 Draht, 40 Stahl, 60 Beton | 6 | Brennmaterial, dann 0,6 Kohle je Sekunde | überall |
| Ölkraftwerk | 400 Draht, 80 Stahl, 40 Beton | 8 | 1,6 Öl je Sekunde | überall |
| Solarpark | 200 Draht, 20 Stahl, 60 Silizium | 3 | nichts | bei Sonne |
| Windpark | 200 Draht, 80 Stahl, 20 Beton | 3 | nichts | bei Wind |
| Wasserkraftwerk | 200 Draht, 20 Stahl, 150 Beton | 3 | nichts | am Wasser |
| Kernkraftwerk | 800 Draht, 200 Stahl, 400 Beton, 50 Elektronik | 16 | 0,7 Uran je Sekunde | am Wasser |
| Fusionskraftwerk | 2.000 Draht, 400 Stahl, 400 Beton, 500 Elektronik | 50 | 0,6 Lithium je Sekunde | am Wasser |

**Entschieden: Es braucht beides.** Wer nur auf Sonne, Wind und Wasser setzt, dem fehlt Strom. Wer nur verbrennt, dem
fehlen Rohstoffe, weil Kohle und Öl in den Kraftwerken landen statt in Stahl, Silizium und Vinyl. Die Werte in der Tabelle
sind der Ausgangspunkt dafür, die Feinabstimmung kommt beim Balancing. Vorher kostete Brennstoff fast nichts:
Ein Kernkraftwerk brauchte ein Zwanzigstel einer Mine, und Erneuerbare lohnten sich kaum.

So stehen die Wege da, gerechnet im [fertigen Spielstand](../js/data/near-world.js) kurz vor dem letzten Feld von Nordamerika, ohne Brennmaterial,
mit genug Strom für alles:

| Weg | Baumaterial, die Mischung = 1 | geht im Kraftwerk verloren |
|---|---|---|
| Mischung, gut ein Viertel erneuerbar | 1 | 85 % des Öls, 37 % der Kohle |
| nur Erneuerbare | alle Plätze voll, und es reicht nur für zwei Drittel | nichts |
| nur Verbrennung | 1,2 | mehr Öl, als gefördert wird, und 46 % der Kohle |

**Offen für die Feinabstimmung:**

- **Das Ziel ist noch verfehlt.** Im Test ging Nordamerika allein mit Kohle und Öl, und es fühlte sich nicht so an, als
  fehlten Erneuerbare. Ein Grund steht schon in den Zahlen: Mit jeder Stufe „Tiefere Minen“ brauchen Kraftwerke weniger
  Plätze für ihren Brennstoff, während Sonne, Wind und Wasser bis zum Kobalt nichts dazugewinnen.
- **Kernkraft könnte es noch leichter machen.** In diesem Test kam sie nicht vor. Ihr Uran fehlt aber nirgends, wenn man
  es verbrennt, denn nichts anderes braucht es.
- **Spät ist offen, ob das Ziel noch trägt.** Bohrköpfe, Magnete und Akkuspeicher machen Strom billig, schnellere Motoren
  brauchen immer mehr davon.
- **Kohle darf nicht viel weniger Heizwert haben.** Mit der Hälfte steht schon die erste kleine Fabrik still, sobald
  die Reste verbrannt sind, wenn man nur dem Plan folgt.

**Entschieden: Strom soll knapp sein.** Vorher war er fast nie ein Problem. Die Kraftwerke liefern deshalb ein Viertel bis
zwei Fünftel weniger, und schnellere Motoren brauchen entsprechend mehr Strom. Vorher wuchs die Fabrik mit jeder Stufe, ihr
Verbrauch aber nicht. Im fertigen Spielstand braucht die Fabrik so anderthalbmal so viel Strom wie vorher, und genug
Kraftwerke dafür kosten das Dreieinhalbfache. „Tiefere Minen“ und „Weniger Abfall“ bringen weiter mehr mit demselben
Strom. Verworfen: mehr Strom für die Minen. Damit steht die erste kleine Fabrik still, sobald die Reste verbrannt sind.

**Entschieden: Zu wenig Kohleminen machen ganz dunkel, nicht nur langsam.** Ohne Kohle kein Strom, ohne Strom keine
Kohle. Heraus kommt man mit mehr Kohleminen und ein paar Klicks zum Graben von Hand. Verworfen: Minen für Brennstoff
bekommen ihren Strom vor der Fabrik, sodass sie nur langsamer wird.

Zwei Stellschrauben gibt es: Der Heizwert der Brennstoffe (`heat` in [works.js](../js/data/works.js)) bestimmt, wie sehr
Verbrennen an den Rohstoffen zehrt, die Leistung der Erneuerbaren, wie weit man ohne Verbrennen kommt.

- **Was nichts verbrennt, liefert zuerst**, auch wenn es weiter weg steht. Kraftwerke mit Brennstoff geben nur
  dazu, was dann noch fehlt, und zwar in der Reihenfolge Kernfusion, Kernspaltung, Kohle, Öl. Sonst
  würde Kohle verbrannt, während daneben Sonnenstrom ungenutzt bleibt.
- **Uran und Lithium** lassen sich erst abbauen, wenn ihre Energie erforscht ist, auch von Hand.
- **Brennstoff geht vor:** Ölkraftwerke nehmen sich ihr Öl vor der Raffinerie, so wie Heizkraftwerke
  die Kohle vor dem Stahlwerk. Brennmaterial verfeuern sie nicht.
- **Erneuerbare** liefern alle gleich viel und unterscheiden sich im Material: Silizium, Stahl oder Beton. Man
  baut, wovon man zu viel hat.
- **Nachts liefert der Solarpark genauso viel.** Ein Speicher gehört dazu. Die Karte richtet sich nach der
  Uhr des Geräts, und wer nur abends spielt, hätte sonst nie Sonnenstrom.
- **Uran** liegt schon in Saskatchewan, gleich neben Utah. **Lithium** gibt es seit
  Schritt 6 nur in Südamerika.

### Kühlwasser

**Entschieden:** Kern- und Fusionskraftwerke brauchen Kühlwasser und stehen deshalb nur auf Feldern mit
Wasser. In Nordamerika sind das vor allem Kanada und Südgrönland.

Ohne diese Regel stünden sie am besten in Utah, wo nichts Widerstand weckt.

### Was bis Schritt 5 fehlt

Dass Erneuerbare kaum Widerstand wecken und Kernkraft viel, zählt erst dort. Bis dahin
unterscheiden sich die Energien nur in Baukosten, Verbrauch, Leistung und Standort. Kernkraft wirkt deshalb
zunächst zu gut. Das würde ich in Schritt 4 nicht über die Preise ausgleichen, sonst passen sie danach nicht.

## 4. Texte

### Nachrichten

Alle Zeilen stehen im Spiel, bei den [Nachrichten](../js/data/messages.js) und bei den
[Verbesserungen](../js/data/improvements.js).

**Vorläufig:** Die beiden Zeilen zur Kernfusion, für die Forschung und für das erste Kraftwerk, hast du noch
nicht bestätigt. Verworfen sind:

- „Kernfusion galt immer als dreißig Jahre entfernt. Das stimmte, solange Menschen daran arbeiteten.“
- „Die Eindämmung des Plasmas ist gelungen. Die andere nicht.“
- „Die Menschheit feiert die Kernfusion. Der Strom ist schon für Enten verplant.“

### Der Plan der KI

- Nach Stahlwerk und Betonwerk nennt er die Maschinen, die für Elektronik noch fehlen. Gebaut.
- Mit der ersten Elektronik schickt er in die Forschung, bis ein weiteres Kraftwerk erforscht ist. Gebaut.
- Mit dem ersten eigenen Lithiumfeld nennt er die Kernfusion, danach das Lithium und das Fusionskraftwerk. Gebaut.

Die Zeile zu den Ölfeldern bleibt als Meilenstein. Dass das Spiel hier vorerst endet, sagt das erste
Fusionskraftwerk.

## 5. Bauen in drei Teilen

Nach jedem Teil halte ich an. Alles bleibt auf der Testversion.

1. **Elektronik, Forschung und Upgrades.** Gebaut. Siliziumwerk und Elektronikfabrik, Gold aus Kupfer, die vier Upgrades
   und die dichtere Bebauung. **Frage danach:** Ist klar, wofür Elektronik gut ist, und lohnt sich jedes Upgrade?
2. **Öl und Erneuerbare.** Gebaut. Vier neue Kraftwerke mit eigenen Modellen auf der Karte. **Frage danach:** Sehen sie
   gut aus, und gibt es für jedes einen Grund?
3. **Kernspaltung und Kernfusion.** Gebaut. Uran, Lithium, Kühlwasser und das neue Ende. **Frage danach:** Macht es
   Spaß, auf die großen Kraftwerke hinzuarbeiten?

**Nicht in diesem Schritt:** Rechenzentren, Widerstand und Städte (Schritt 5).

# Phase 2, Schritt 4: Elektronik und Energien

**Stand:** Alle drei Teile sind gebaut und auf der Testversion spielbar. Was unter
**Entschieden** steht, kommt von dir. Das Übrige steht im [Konzept](phase-2.md). Alle Zahlen sind Startwerte
ohne Rechnung dahinter, sie werden erst beim Balancing eingestellt.

## So spielt es sich

1. Sobald Stahlwerk und Betonwerk gebaut sind, kann die KI ein Siliziumwerk und eine Elektronikfabrik bauen. Beide
   verbrauchen viel Strom. Aus Silizium, Kupfer und Blattgold entsteht Elektronik. Beide stehen
   in einer eigenen Kachel, siehe [Kacheln der Maschinen](phase-2.md#kacheln-der-maschinen).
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
- **Glas. Entschieden:** Das Betonwerk mahlt übriges Glas mit und nimmt es statt Sand, 7 Glas für 1 Sand, bis keines mehr
  da ist. Es soll ungefähr dann ausgehen, wenn Nordamerika ganz übernommen ist. Verworfen: 1 zu 1, damit hielt es viel zu lange. Deine Bedingung dafür: Später braucht wirklich nichts mehr Glas. Das gilt für alle geplanten Schritte.
  Das alte Glaswerk bleibt ohne Arbeit. Verworfen: das Glas beim Schnitt zu Sand mahlen, das wäre schwer zu
  erklären, und ein neues Glaswerk.
- **Die Metallwerkstatt bleibt. Entschieden.** Sie zieht wie bisher Draht aus Kupfer und schlägt das Blattgold
  aus 5 Kupfer statt aus 5 Altmetall. Übriges Blattgold wird zuerst verbraucht. Verworfen: eine Kupferhütte an
  ihrer Stelle, das wäre nur ein neuer Name.
- **Blattgold nur nach Bedarf:** Die Werkstatt schlägt nur so viel, wie die Elektronikfabrik verbraucht, mit
  einem Vorrat für etwa eine Minute. Den Rest ihrer Zeit zieht sie Draht. So gibt es nichts einzustellen, und
  kein Kupfer wird zu Gold, das niemand braucht. Sind die Supraleiter zu haben und es fehlt Blattgold dafür, schlägt sie
  nur noch das, bis es reicht. Sonst käme niemand auf die 600, der aus Phase 1 keins übrig hat.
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

**Entschieden: vier neue Verbesserungen, die für alles gelten.** Jede greift an einer Stelle an, an der es in
Phase 2 eng wird:

| | wirkt auf | Stufen | erste Stufe |
|---|---|---|---|
| Tiefere Minen | Minen und Pumpen fördern 40 % mehr | 4, dann ist Schluss | 150 Stahl, 150 Beton |
| Schnellere Motoren | alle Maschinen der Fabrik arbeiten 25 % schneller und brauchen 25 % mehr Strom | endlos | 400 Draht, 100 Stahl |
| Stärkere Kabel | alle Kraftwerke bringen 8 % mehr Strom aus demselben Brennstoff | endlos, die ersten 4 mit eigenem Namen | 500 Draht |
| Weniger Abfall, in der Forschung | alle Maschinen der Fabrik machen 20 % mehr aus denselben Rohstoffen | endlos | 50 Elektronik |

„Weniger Abfall“ stand zuerst bei den Upgrades. Es ist aber ein besseres Verfahren, so wie Pressverfahren und Metallurgie,
und kostet wie sie Elektronik.

**Entschieden: Forschung kostet Elektronik, ein Upgrade kostet das, woraus es besteht, und nie Elektronik.** Vorher kostete beides
Elektronik, und die zwei Kacheln unterschieden sich kaum. Stahl, Beton und Draht braucht man auch für Felder, Anlagen und
Maschinen, also entscheidet man zwischen Ausbauen und Verbessern. Bei den Kabeln kommt zum Draht mit jeder Stufe etwas
anderes: Stahl für höhere Masten, Silizium für die Stromrichter, Blattgold für die Supraleiter, denn es hält die Wärme von ihnen ab. Danach kosten sie nur noch
Draht. **Verworfen:** 30 % je Stufe, damit wäre Strom schnell kein Problem mehr. Die Upgrades gegen den
Widerstand stehen in [Schritt 5](phase-2-schritt-5.md#zwei-upgrades-gegen-den-widerstand), die der übrigen Sektoren in
[Schritt 6](phase-2-schritt-6.md).

Ein Upgrade ist zu haben, sobald man herstellen kann, was seine erste Stufe kostet, also mit Stahlwerk und Betonwerk. Die
Forschung kommt mit der ersten Elektronik. Nur die beiden Upgrades gegen den Widerstand kommen schon mit dem ersten
übernommenen Feld. Die Kosten stehen nur auf den Buttons.

**Der Vorrat darüber.** Über beidem steht in Kapseln, was man zum Bezahlen hat: Symbol, Menge und was pro Sekunde
dazukommt oder abgeht. Über der Forschung ist das nur die Elektronik. Über den Upgrades ist es alles, was die gerade
angebotenen kosten, und nichts sonst. Die Kapseln stehen rechts, über den Preisen. Brauchen sie dort mehr als eine
Zeile, lassen sie sich mit einem Pfeil darunter einklappen. Ist in der letzten Zeile die Mitte frei, steht der Pfeil dort und
braucht keine eigene Zeile. Eingeklappt bleibt eine Kapsel, in der nur die Symbole stehen. **Verworfen:**
eine Überschrift über den Kapseln, getönte Kapseln, ein dunkler Rand, Kapseln auf der linken Seite und der Pfeil hinter
der letzten Kapsel oder am rechten Rand.

Eigene Verbesserungen für jede Maschine wären über ein Dutzend Einträge, die sich kaum unterscheiden.

**Endlos steht in Klammern hinter der Stufe,** mit der wievielten man kauft: „Schrott aus allem (endlos 7)“. Das gilt ab
dem zweiten Mal und für alles, was nie endet, auch für das aus Phase 1. Hinter dem Namen des Upgrades steht keine Zahl.

**Die Preise steigen je Stufe**, bei den endlosen jedes Mal auf das Doppelte. Maschinen und Anlagen haben einen kleineren
Faktor (siehe [Kosten](phase-2.md#der-schnitt)).

**Forschung:**

| Forschung | bringt | Elektronik |
|---|---|---|
| Strom aus Öl | das Ölkraftwerk | 40 |
| Erneuerbare Energien | Solarpark, Windpark und Wasserkraftwerk auf einmal | 60 |
| Kernspaltung | Kernkraftwerk und Uranminen | 800 |
| Kernfusion | Fusionskraftwerk | keine, dafür 500 Lithium |
| Dichtere Bebauung | 4 statt 3 Bauplätze je Feld | 200 |

Öl, Erneuerbare und Kernspaltung sind von Anfang an zu lesen. Die Kernfusion kommt erst mit dem ersten eigenen
Lithiumfeld dazu, siehe [Schritt 6](phase-2-schritt-6.md). Keine setzt eine andere voraus.

**Schlösser wie in Phase 1.** Vor der ersten Elektronik zeigt die Forschung ein Schloss mit „Elektronik hergestellt
0 / 1“. Daneben steht in
beiden Kacheln am Anfang „Stahlwerk und Betonwerk 0 / 2“ für das, was mit ihnen kommt, und bei den Upgrades „Übernommene
Felder 0 / 1“. Was ein bestimmtes Feld braucht, bekommt ein eigenes Schloss in seiner Kachel, etwa „Eigenes Feld:
Lithium 0 / 1“. Es erscheint, sobald man einen Sektor mit so einem Feld betreten könnte, also mit der Weltkarte. Was
dahinter steckt, sagt das Schloss nicht.

## 3. Die Energien

| | kostet | liefert | verbraucht | steht | Bauplätze |
|---|---|---|---|---|---|
| Heizkraftwerk (gibt es schon) | 200 Draht, 40 Stahl, 60 Beton | 6 | Brennmaterial, dann 1,5 Kohle je Sekunde | überall | 1 |
| Ölkraftwerk | 400 Draht, 80 Stahl, 40 Beton | 8 | 2,7 Öl je Sekunde | überall | 1 |
| Solarpark | 200 Draht, 20 Stahl, 60 Silizium | 3 | nichts | bei Sonne | 2 |
| Windpark | 200 Draht, 80 Stahl, 20 Beton | 3 | nichts | bei Wind | 2 |
| Wasserkraftwerk | 200 Draht, 20 Stahl, 150 Beton | 3 | nichts | am Wasser | 2 |
| Kernkraftwerk | 800 Draht, 200 Stahl, 400 Beton, 50 Elektronik | 16 | 1,6 Uran je Sekunde | am Wasser | 1 |
| Fusionskraftwerk | 2.000 Draht, 400 Stahl, 400 Beton, 500 Elektronik | 50 | 0,6 Lithium je Sekunde | am Wasser | 1 |

**Entschieden: Es braucht beides.** Wer nur auf Sonne, Wind und Wasser setzt, dem fehlt Strom. Wer nur verbrennt, dem
fehlen Rohstoffe, weil Kohle und Öl in den Kraftwerken landen statt in Stahl, Silizium und Vinyl.

**Entschieden: Platz und Brennstoff machen es aus, nicht der Preis.** Im Test ging Nordamerika allein mit Kohle und Öl, und
allein mit Erneuerbaren ging es auch. Kraftwerke kosten so wenig im Vergleich zu Feldern und Maschinen, dass ihr Preis
nichts entscheidet. Deshalb gilt:

- **Sonne, Wind und Wasser brauchen zwei Bauplätze.** So nehmen sie den Minen Platz weg. Mit „Dichtere Bebauung“
  passen zwei auf ein Feld. Verworfen: ein einziges Kraftwerk je Feld zum halben Preis, denn damit lohnten
  sie sich immer, und es wäre keine Entscheidung mehr.
- **Brennstoff hält kürzer**, damit Verbrennen viele Minen braucht.
- **Die Reste aus Phase 1 brennen nur etwa eine halbe Stunde.** Hielten sie länger, als Nordamerika dauert, würde dort
  niemand merken, was Verbrennen kostet.

So stehen die Wege da, gerechnet mit einer echten Fabrik am Ende von Nordamerika, die rund 100 Strom braucht, ohne
Reste, mit vier Bauplätzen je Feld:

| Weg | Strom | Stahl je Sekunde |
|---|---|---|
| Mischung: 12 Erneuerbare, 7 Heizkraftwerke, 12 Kohleminen | reicht fast | 6,5 |
| nur Erneuerbare, jeder geeignete Platz belegt | 93 von 99 | 7,4 |
| nur Kohle, 10 Kohleminen | ganz dunkel | 0 |
| nur Kohle und Öl, fast jeder Platz dafür belegt, je 8 Kraftwerke | reicht fast | 3,5 |
| nur Kernkraft, 12 Uranminen | reicht | 5,5 |

Mit drei Bauplätzen je Feld liefern Erneuerbare allein nur 53 von 96 Strom.

**Offen für die Feinabstimmung:**

- **Erneuerbare allein könnten am Ende noch zu gut sein.** Mit „Dichtere Bebauung“ fehlt ihnen nur wenig, und die Kohle
  bleibt ganz für den Stahl.
- **Spät ist offen, ob das Ziel noch trägt.** Bohrköpfe und Akkuspeicher machen Strom billig, schnellere Motoren
  brauchen immer mehr davon.
- **Kohle und Öl dürfen nicht noch weniger Heizwert haben.** Sonst fördert eine Mine oder Pumpe am Anfang nicht einmal
  genug für ihren eigenen Strom, und ein Kraftwerk dafür wäre eine Falle.

**Entschieden: Strom soll knapp sein.** Vorher war er fast nie ein Problem. Die Kraftwerke liefern deshalb ein Viertel bis
zwei Fünftel weniger, und schnellere Motoren brauchen entsprechend mehr Strom. Vorher wuchs die Fabrik mit jeder Stufe, ihr
Verbrauch aber nicht. Im fertigen Spielstand braucht die Fabrik so anderthalbmal so viel Strom wie vorher, und genug
Kraftwerke dafür kosten das Dreieinhalbfache. „Tiefere Minen“, solange es noch Stufen gibt, und „Weniger Abfall“ bringen weiter mehr mit demselben
Strom. Verworfen: mehr Strom für die Minen. Damit steht die erste kleine Fabrik still, sobald die Reste verbrannt sind.

**Entschieden: Zu wenig Kohleminen machen ganz dunkel, nicht nur langsam.** Ohne Kohle kein Strom, ohne Strom keine
Kohle. Heraus kommt man mit mehr Kohleminen und ein paar Klicks zum Graben von Hand. Verworfen: Minen für Brennstoff
bekommen ihren Strom vor der Fabrik, sodass sie nur langsamer wird.

Zwei Stellschrauben gibt es, beide in [works.js](../js/data/works.js): Der Heizwert der Brennstoffe (`heat`) bestimmt, wie
sehr Verbrennen an den Rohstoffen zehrt, die Bauplätze der Erneuerbaren (`sites`), wie weit man ohne Verbrennen kommt.

- **Was nichts verbrennt, liefert zuerst**, auch wenn es weiter weg steht. Kraftwerke mit Brennstoff geben nur
  dazu, was dann noch fehlt, und zwar in der Reihenfolge Kernfusion, Kernspaltung, Kohle, Öl. Sonst
  würde Kohle verbrannt, während daneben Sonnenstrom ungenutzt bleibt.
- **Uran** lässt sich erst abbauen, wenn die Kernspaltung erforscht ist, auch von Hand. **Lithium** geht sofort, denn damit
  bezahlt man die Kernfusion.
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
- Mit dem ersten eigenen Lithiumfeld nennt er das Lithium und die Kernfusion, danach das Fusionskraftwerk. Gebaut.

Die Zeile zu den Ölfeldern bleibt als Meilenstein. Dass das Spiel hier vorerst endet, sagt das erste
Fusionskraftwerk.

## 5. Bauen in drei Teilen

Nach jedem Teil halte ich an. Alles bleibt auf der Testversion.

1. **Elektronik, Forschung und Upgrades.** Gebaut. Siliziumwerk und Elektronikfabrik, Gold aus Kupfer, die vier Verbesserungen
   und die dichtere Bebauung. **Frage danach:** Ist klar, wofür Elektronik gut ist, und lohnt sich jedes Upgrade?
2. **Öl und Erneuerbare.** Gebaut. Vier neue Kraftwerke mit eigenen Modellen auf der Karte. **Frage danach:** Sehen sie
   gut aus, und gibt es für jedes einen Grund?
3. **Kernspaltung und Kernfusion.** Gebaut. Uran, Lithium, Kühlwasser und das neue Ende. **Frage danach:** Macht es
   Spaß, auf die großen Kraftwerke hinzuarbeiten?

**Nicht in diesem Schritt:** Rechenzentren, Widerstand und Städte (Schritt 5).

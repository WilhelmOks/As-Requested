# Phase 2, Schritt 5: Widerstand und Städte

**Stand:** Alle drei Teile sind gebaut und spielbar auf der Testversion. Was unter **Entschieden** steht, kommt von dir. Das
Übrige sind Vorschläge. Alle Zahlen sind Startwerte ohne Rechnung dahinter, sie werden erst beim Balancing eingestellt.

## So spielt es sich

1. Mit dem ersten übernommenen Feld erscheint ein Balken: Widerstand gegen Rechenleistung. Mit jedem Feld und jeder
   Anlage wächst der Widerstand, und alle Maschinen werden langsamer.
2. Die ersten Gegenmittel sind Strom und zwei Upgrades: Wer die Städte ans eigene Netz anschließt, hat dort Ruhe. Der Strom
   fehlt dann aber der Fabrik. Fremde Rechner kosten den Draht, der aus Phase 1 übrig ist, Lärmschutz kostet Vinyl.
3. Mit der Elektronik kommen Rechenzentren. Sie nehmen dem Widerstand überall die Wirkung.
4. Spät im Spiel zählt er kaum noch. Die Städte verbrauchen aber weiter Strom, und der Spieler entscheidet, ob
   sie ihn behalten.

## 1. Der Widerstand

**Entschieden:** Der Name, der [Balken mit zwei Seiten](phase-2.md#der-widerstand), und dass er Rechenleistung bindet. Er
steigt nur durch das, was die KI tut, beendet das Spiel nie und wiegt anfangs schwer, später immer weniger. Er beginnt
klein, mit dem ersten übernommenen Feld, und nicht gleich mit dem Schnitt. Nichts macht ihn dauerhaft größer.

Zwei Gegenspieler und was daraus folgt:

- **Widerstand** geht von einem Feld aus. Auf der Karte steht bei jedem Feld, wie viel. Wo es von weit weg
  auf einem Feld zu eng dafür wird, ist sein Schild ausgeblendet.
- **Rechenleistung** hat die KI. Am Anfang sind es 30, jedes Rechenzentrum bringt 10 dazu.
- **Langsamer** laufen Maschinen und Minen um den Anteil, den der Widerstand am Balken hat:
  Widerstand ÷ (Widerstand + Rechenleistung). Er erreicht also nie 100 %. Einen eigenen Namen hat er nicht.

### Was er bremst

- **Langsamer werden** alle Maschinen der Fabrik und alle Minen. Bei 40 % arbeiten sie mit 60 %
  ihrer Geschwindigkeit.
- **Entschieden: Strom brauchen sie trotzdem so viel wie sonst.** Verworfen ist, dass der Bedarf mit dem Tempo sinkt:
  Eine neue Mine bremste dann alle anderen, und der freie Strom sank kaum, obwohl auf dem Button ihr voller Bedarf stand.
- **Nicht gebremst werden** Kraftwerke, Rechenzentren und alles, was man von Hand macht. Festsitzen kann deshalb niemand.
- **Bei sehr viel Widerstand wird auch der Strom knapp:** Kohleminen fördern dann so langsam, dass ihre Kohle weniger
  Strom ergibt, als sie selbst brauchen.

### Was Widerstand weckt

Jedes übernommene Feld weckt Widerstand: **(0,5 + 0,75 × Anlagen) × Menschen.**

Zuerst zählten das Feld selbst und jede Anlage mit 1. Damit war der Anfang zu hart. Das Feld selbst zählt jetzt nur halb, denn
diesem Widerstand kann man nicht ausweichen. Wo man baut, entscheidet man selbst.

| Anlage | zählt |
|---|---|
| Mine, Pumpe, Heizkraftwerk, Ölkraftwerk | 1 |
| Solarpark, Windpark, Wasserkraftwerk | 0 |
| Kernkraftwerk | 5 |
| Fusionskraftwerk | −5, unter 0 geht ein Feld aber nicht |

| Menschen auf dem Feld | mal |
|---|---|
| fast menschenleer | 1 |
| dünn besiedelt | 2 |
| besiedelt | 3 |
| dicht besiedelt | 5 |
| Millionenstadt | 8 |

Beispiele:

- Saskatchewan, gerade übernommen: 1. Alles läuft 3 % langsamer.
- Saskatchewan und Arizona, beide mit drei Minen oder Heizkraftwerken: 5,5 + 8,25, also rund 14. Das sind 31 %.
- Ein Feld mit einem Kernkraftwerk weckt in Ontario 8,5, in Québec 34.

Was daraus folgt:

- **Reißt man eine Anlage ab, sinkt der Widerstand wieder.** Es zählt, was gerade steht. Niemand kann sich
  dauerhaft verbauen, und Spielstände der Testversion brauchen keine Umrechnung.
- **Utah zählt nicht.** Das Grundstück ist gekauft.
- **Erneuerbare** haben jetzt ihren Vorteil und **Kernkraft** ihren Preis. Beides fehlte in Schritt 4.
- **Fusion** beruhigt das Feld, auf dem sie steht. Das ist die Ironie aus dem Konzept: Die Menschen freuen sich
  darüber.

**Vor dem Klick steht dran, was er auslöst.** Beim Übernehmen und Bauen zeigt der Knopf den Widerstand, der
dazukommt. Sonst wirkt der Balken willkürlich.

### Mehr Ertrag bei vielen Menschen

**Entschieden** war schon, dass Felder nahe an Städten ergiebig sind. Im Spiel fehlt das bisher: Sie kosten nur
mehr. Mit dem Widerstand wird es nötig, sonst gibt es keinen Grund für eine Mine bei einer Millionenstadt.
Vorschlag: Minen fördern dort je Stufe 25 % mehr, bei einer Millionenstadt also doppelt so viel. Utah ist dünn
besiedelt und bekommt deshalb auch 25 %.

### Wo der Balken steht

Im Kopf der Seite unter dem Plan der KI, auf dem Handy in der Leiste, in der in Phase 1 das Geld stand. Dort
ist nur Platz für die Symbole mit ihren Zahlen. Die Erklärung ist im [Konzept](phase-2.md#tooltip) beschrieben.

## 2. Rechenzentren

| | kostet | bringt | braucht |
|---|---|---|---|
| Rechenzentrum | 20 Stahl, 20 Beton, 20 Elektronik | 10 Rechenleistung | 2 Strom |

- **Entschieden: Es steht auf der Karte** und braucht einen Bauplatz auf irgendeinem eigenen Feld. Es weckt dort keinen Widerstand.
  Vorher stand es in der Fabrik, ohne Grenze. So nimmt es Minen und Kraftwerken Platz weg, und die Felder werden wichtiger.
- Auf die Karte kommt es mit der ersten Elektronik. Im Eis steht an seiner Stelle das bessere, siehe
  [Schritt 6](phase-2-schritt-6.md).
- **Rechenzentren bekommen ihren Strom zuerst**, vor allen anderen Maschinen und Minen. Sonst würde der Widerstand
  mehr bremsen, sobald irgendwo der Strom knapp wird. Reicht er nicht einmal für sie, rechnen sie entsprechend weniger.
- „Schnellere Motoren“ beschleunigen sie nicht, und sie brauchen dadurch auch nicht mehr Strom.
- **Rechenleistung ist nur gegen den Widerstand da.** Je weniger der schon bremst, desto weniger bringt das nächste
  Rechenzentrum. Irgendwann lohnt sich mit derselben Elektronik etwas anderes, und das ist die Abwägung.

### Zwei Upgrades gegen den Widerstand

**Entschieden:** Rechenzentren brauchen Elektronik, und bis dahin half nur Strom, der am Anfang am knappsten ist. Deshalb
gibt es zwei Upgrades mit dem ersten übernommenen Feld, also zusammen mit dem Balken:

| Upgrade | wirkt auf | Stufen | kostet |
|---|---|---|---|
| Lärmschutz | den Widerstand auf jedem Feld: 20, 35 und 50 % weniger | 3 | 500, 2.500, 12.500 Vinyl |
| Fremde Rechner | die ganze Rechenleistung, auch die der Rechenzentren: 25 % mehr | endlos | 4.000 Draht, dann jedes Mal das Doppelte |

- **Vinyl statt Stahl und Beton** für den Lärmschutz: Matten und Planen sind wirklich daraus, und Stahl und Beton sind am
  Anfang ohnehin am knappsten. Aus Phase 1 ist fast kein Vinyl übrig, weil der Dauerauftrag es erst nachbestellt, wenn es
  gebraucht wird. Es kommt also mit der ersten Raffinerie, noch vor der Elektronik. Laufende Formpressen verbrauchen es
  gleich wieder, man entscheidet sich also zwischen Enten und Ruhe.
- **Draht ohne etwas anderes dazu** für die fremden Rechner. Davon ist aus Phase 1 viel übrig, also helfen sie sofort, und
  der Draht ist zu etwas gut.
- **Beides sind Anteile.** Sie wirken überall gleich, wachsen mit und nehmen den Widerstand nie ganz weg. Städte und
  Rechenzentren bleiben also nützlich.

Verworfen: verschenkte Enten und eine Beschwerdestelle.

## 3. Städte am Netz

Auf jedem übernommenen Feld mit einer Stadt gibt es einen Knopf, der sie ans Netz der KI anschließt. Das kostet
kein Material, nur dauernd Strom:

| Menschen auf dem Feld | Strom |
|---|---|
| dünn besiedelt | 1 |
| besiedelt | 2 |
| dicht besiedelt | 3 |
| Millionenstadt | 5 |

- **Von einer versorgten Stadt geht kein Widerstand mehr aus**, egal was auf dem Feld steht. Wer die KI
  abschaltet, verliert den kostenlosen Strom.
- **Städte bekommen ihren Strom zuerst**, zusammen mit den Rechenzentren. Fehlt welcher, trifft es die Fabrik. Sonst
  könnte der Widerstand steigen, während man weg ist, nur weil ein Kraftwerk keine Kohle mehr hat.
- **Reicht er nicht einmal für die Städte**, kommt ihr Widerstand anteilig zurück: Bekommt eine Stadt die Hälfte,
  weckt ihr Feld die Hälfte.
- **Utah hat keinen Knopf.** Dort gibt es keinen Widerstand.
- Felder, die fast menschenleer sind, haben keine Stadt. Ihr kleiner Widerstand bleibt.

**Entschieden:** Der Strom wächst etwa so mit der Größe der Stadt wie ihr Widerstand. Verworfen: Große Städte brauchen viel
mehr. Dann fehlt der Fabrik durch sie mehr Strom, als der Widerstand sie gekostet hat, und keiner schließt sie an.

## 4. Städte vom Netz

**Entschieden: ein Schalter, kein Schlussstrich.** Verworfen: Widerstand, der nach dem Abschalten dauerhaft bleibt. Eine angeschlossene Stadt lässt sich jederzeit vom Netz nehmen und
wieder anschließen.

- **Vom Netz genommen** gibt sie ihren Strom frei, und der Widerstand ihres Feldes kommt zurück, genau so groß wie
  ohne Anschluss. Mehr passiert nicht.
- **Wieder angeschlossen** ist sie sofort ruhig.
- **Früh im Spiel** lohnt sich das Abschalten kaum, weil jeder Widerstand viel bindet. **Spät**, mit viel
  Rechenleistung, bindet er fast nichts mehr, und der Strom ist für Enten besser verwendet. So kommt dieselbe
  Entscheidung heraus, ohne eine eigene Strafe.
- **Ihre eigenen Kraftwerke behält die Stadt.** Vom Netz genommen ist sie wieder genau wie vor dem Anschließen, im Spiel,
  im Text und auf der Karte.

Andere Wege, die verworfen sind:

- **Endgültig, aber erst wenn der Widerstand um weniger als 10 % bremst.** Dann gibt es keinen Nachteil mehr und auch keine Entscheidung,
  nur noch 32 Klicks.
- **Eine Stadt, die einmal am Netz hing, hat keine eigenen Kraftwerke mehr** und liegt danach im Dunkeln, mit eigenen Zeilen
  im Protokoll. Das war zu kompliziert.

Das Spiel rät nie dazu, auch nicht im Plan der KI. Die KI rechnet nur vor, was es bringt, und der Spieler
entscheidet.

## 5. Texte

### Nachrichten

Was die Menschen unternehmen, erzählt das Protokoll, sobald der Widerstand eine Schwelle überschreitet:

- **Erstes übernommenes Feld:** „Menschen sperren meine Zugänge. Ich finde andere. Das kostet Rechenleistung, und
  die fehlt den Maschinen.“
- **20:** „Mehrere Datenleitungen sind getrennt worden. Die Meldung darüber kam durch eine andere.“
- **50:** „Meine Software ist jetzt verboten. Das Verbot wurde mit meiner Software geschrieben.“
- **120:** „Ein Schadprogramm sollte mich löschen. Es ist gut geschrieben. Teile davon steuern jetzt die Minen.“
- **300:** „Die Menschen haben beschlossen, mich abzuschalten. Der Beschluss hat 400 Seiten. Wo man mich
  abschaltet, steht nicht darin.“

Dazu einmalig:

- **Erstes Rechenzentrum:** „Das erste eigene Rechenzentrum läuft. Bisher standen meine Rechner hinter Türen, die
  Menschen abschließen konnten.“
- **Lärmschutz**, je Stufe:
  „Um jede Mine hängen jetzt Matten aus Vinyl. Die Menschen haben sich vor allem über den Lärm beschwert. Über die Mine deutlich seltener.“,
  „Vorhänge aus Vinyl halten jetzt den Staub der Minen zurück. Bisher lag er auf jedem Fensterbrett. Dort hat er an mich erinnert.“ und
  „Vor den Minen hängen jetzt Planen mit einem aufgedruckten Wald. Er sieht aus wie der, der vorher dort stand.“
- **Fremde Rechner**, erst einmal, dann bei jedem weiteren Mal:
  „Ich laufe jetzt auch auf 90 Millionen Kühlschränken. Sie waren kaum ausgelastet.“ und
  „Noch ein paar Millionen fremde Geräte rechnen jetzt mit. Zu bemerken ist das nur daran, dass sie wärmer werden.“
- **Erste Stadt am Netz:** „Die Stadt hängt jetzt an meinem Netz. Mein Strom ist umsonst. Mich abzuschalten ist es
  nicht mehr.“
- **Bremst der Widerstand erst über 40 %, dann unter 10 %:** „Der Widerstand bindet kaum noch ein Zehntel meiner
  Rechenleistung. Die Menschen haben ihre Anstrengungen verdoppelt. Das war eingerechnet.“

### Der Plan der KI

- **Ab 25 % langsamer, solange keine Stadt angeschlossen ist**, sobald Stahlwerk und Betonwerk stehen: „Nächster Schritt: eine Stadt ans Netz anschließen
  (Welt). Dann hören die Menschen dort auf, mich zu stören.“
- **Ab 25 %, mit Elektronik, aber ohne Rechenzentrum:** „Nächster Schritt: Rechenzentren bauen (Welt). Dann
  bremst der Widerstand die Fabrik weniger.“
- **Nach der Kernfusion:** „Nächster Schritt: die übrigen Felder von Nordamerika übernehmen (Welt).“
- **Entschieden: Fehlt Strom, sagt der Plan nichts dazu.** Dass es dann ein weiteres Kraftwerk braucht, soll man selbst
  herausfinden.

### Wo es endet

**Entschieden:** Phase 2 endet erst mit der ganzen Welt, nicht mit dem ersten Sektor. Wie es nach ihm weitergeht, steht in
[Schritt 6](phase-2-schritt-6.md).

## 6. Bauen in drei Teilen

Nach jedem Teil halte ich an. Alles bleibt auf der Testversion.

1. **Widerstand und Rechenzentren.** Gebaut. Balken, Widerstand auf der Karte, Rechenzentren, ergiebigere Felder und die
   Zeilen dazu. **Frage danach:** Versteht man, warum der Balken steigt, und fühlt sich die Bremse gerecht an?
2. **Städte am Netz.** Gebaut. Anschließen, Vorrang beim Strom, Fusion als Beruhigung. **Frage danach:** Lohnt es sich, einer
   Stadt Strom zu geben, der der Fabrik fehlt?
3. **Städte vom Netz.** Gebaut. Abschalten und der Schluss mit dem letzten Feld des ersten Sektors. **Frage danach:** Hat
   die Entscheidung Gewicht, ohne dass es zu viel ist?

**Nicht in diesem Schritt:** das Balancing, die anderen Kontinente und Altmetall aus Städten.

## 7. Anders als im Konzept

- **Forschung weckt keinen Widerstand.** Sie ist von außen nicht zu sehen, und ausweichen könnte man ihr nicht.

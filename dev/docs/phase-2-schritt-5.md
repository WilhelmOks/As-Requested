# Phase 2, Schritt 5: Eindämmung und Städte

**Stand:** Alle drei Teile sind gebaut und spielbar auf der Testversion. Was unter **Entschieden** steht, kommt von dir. Das
Übrige sind Vorschläge. Alle Zahlen sind Startwerte ohne Rechnung dahinter, sie werden erst beim Balancing eingestellt.

## So spielt es sich

1. Mit dem ersten übernommenen Feld erscheint die Eindämmung als kleiner Balken. Mit jedem Feld und jeder
   Anlage wächst sie, und alle Maschinen werden langsamer.
2. Das erste Gegenmittel ist Strom: Wer die Städte ans eigene Netz anschließt, hat dort Ruhe. Der Strom fehlt
   dann aber der Fabrik.
3. Mit der Elektronik kommen Rechenzentren. Sie nehmen der Eindämmung überall die Wirkung, und der Balken sinkt.
4. Spät im Spiel zählt sie kaum noch. Die Städte verbrauchen aber weiter Strom, und der Spieler entscheidet, ob
   sie ihn behalten.

## 1. Die Eindämmung

**Entschieden:** Der Name, der Tooltip, und dass sie Rechenleistung bindet. Sie steigt nur durch das, was die
KI tut, beendet das Spiel nie und wiegt anfangs schwer, später immer weniger. Sie beginnt klein, mit dem ersten
übernommenen Feld, und nicht gleich mit dem Schnitt. Nichts macht den Widerstand dauerhaft größer.

Drei Begriffe, jeder mit genau einer Bedeutung:

- **Widerstand** geht von einem Feld aus. Auf der Karte steht bei jedem Feld, wie viel. Von ganz weit weg sind diese
  Schilder ausgeblendet, wie die Symbole der Rohstoffe, sonst verdecken sie einander.
- **Rechenleistung** hat die KI. Am Anfang sind es 30, jedes Rechenzentrum bringt 10 dazu.
- **Eindämmung** ist der Anteil der Rechenleistung, den der Widerstand bindet:
  Widerstand ÷ (Widerstand + Rechenleistung). Sie erreicht also nie 100 %.

### Was sie bremst

- **Langsamer werden** alle Maschinen der Fabrik und alle Minen. Bei 40 % Eindämmung arbeiten sie mit 60 %
  ihrer Geschwindigkeit und brauchen auch nur 60 % ihres Stroms.
- **Nicht gebremst werden** Kraftwerke, Rechenzentren und alles, was man von Hand macht. So bleibt die Eindämmung
  vom Stromnetz getrennt: Wird etwas auf der Karte rot, liegt es am Netz und nie an ihr. Festsitzen kann niemand.

### Was Widerstand weckt

Jedes übernommene Feld weckt Widerstand: **(1 + Anlagen) × Menschen.**

| Anlage | zählt |
|---|---|
| Mine, Pumpe, Verbrennungskraftwerk, Ölkraftwerk | 1 |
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

- Nevada, gerade übernommen: 2. Das sind 6 % Eindämmung.
- Nevada und Colorado, beide mit drei Minen oder Verbrennungskraftwerken: 8 + 12 = 20. Das sind 40 %.
- Ein Kernkraftwerk weckt in Idaho 12, in New York 48.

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
mehr. Mit der Eindämmung wird es nötig, sonst gibt es keinen Grund für eine Mine bei einer Millionenstadt.
Vorschlag: Minen fördern dort je Stufe 25 % mehr, bei einer Millionenstadt also doppelt so viel. Utah ist dünn
besiedelt und bekommt deshalb auch 25 %.

### Wo der Balken steht

Im Kopf der Seite unter dem Plan der KI, auf dem Handy in der Leiste, in der in Phase 1 das Geld stand. Der Name
hat den Tooltip aus dem [Konzept](phase-2.md#tooltip). Daneben stehen Widerstand und Rechenleistung.

## 2. Rechenzentren

| | kostet | bringt | braucht |
|---|---|---|---|
| Rechenzentrum | 20 Stahl, 20 Beton, 20 Elektronik | 10 Rechenleistung | 2 Strom |

- Es steht in der Fabrik, ohne Grenze, wie alle Maschinen. Begrenzt ist nur, was auf der Karte steht.
- **Rechenzentren bekommen ihren Strom zuerst**, vor allen anderen Maschinen und Minen. Sonst würde die Eindämmung
  steigen, sobald irgendwo der Strom knapp wird. Reicht er nicht einmal für sie, rechnen sie entsprechend weniger.
- „Bessere Motoren“ beschleunigen sie nicht.
- **Rechenleistung ist nur gegen die Eindämmung da.** Je niedriger die schon ist, desto weniger bringt das nächste
  Rechenzentrum. Irgendwann lohnt sich mit derselben Elektronik etwas anderes, und das ist die Abwägung.
- Ein eigenes Upgrade dafür gibt es vorerst nicht. Ob eines fehlt, zeigt das Balancing.

## 3. Städte am Netz

Auf jedem übernommenen Feld mit einer Stadt gibt es einen Knopf, der sie ans Netz der KI anschließt. Das kostet
kein Material, nur dauernd Strom:

| Menschen auf dem Feld | Strom |
|---|---|
| dünn besiedelt | 1 |
| besiedelt | 3 |
| dicht besiedelt | 8 |
| Millionenstadt | 20 |

- **Von einer versorgten Stadt geht kein Widerstand mehr aus**, egal was auf dem Feld steht. Wer die KI
  abschaltet, sitzt selbst im Dunkeln.
- **Zur Stadt muss eine Leitung führen**, wie zu jeder Mine, außer es steht ein Kraftwerk auf ihrem Feld.
- **Städte bekommen ihren Strom zuerst**, zusammen mit den Rechenzentren. Fehlt welcher, trifft es die Fabrik. Sonst
  könnte die Eindämmung steigen, während man weg ist, nur weil ein Kraftwerk keine Kohle mehr hat.
- **Reicht er nicht einmal für die Städte**, kommt ihr Widerstand anteilig zurück: Bekommt eine Stadt die Hälfte,
  weckt ihr Feld die Hälfte. Dasselbe gilt, wenn man ihre Leitung wieder abbaut.
- **Utah hat keinen Knopf.** Dort gibt es keinen Widerstand.
- **Die eigenen Kraftwerke der Stadt werden stillgelegt.** Gegen kostenlosen Strom kommt keines an. Das steht auch
  im Spiel, denn später wird es wichtig.
- Felder, die fast menschenleer sind, haben keine Stadt. Ihr kleiner Widerstand bleibt.

Alle 32 Städte zusammen brauchen 169 Strom, mehr als ein Fusionskraftwerk liefert.

## 4. Städte vom Netz

**Entschieden: ein Schalter, kein Schlussstrich.** Verworfen: Widerstand, der nach dem Abschalten dauerhaft bleibt. Eine angeschlossene Stadt lässt sich jederzeit vom Netz nehmen und
wieder anschließen.

- **Vom Netz genommen** gibt sie ihren Strom frei, und der Widerstand ihres Feldes kommt zurück, genau so groß wie
  ohne Anschluss. Mehr passiert nicht.
- **Wieder angeschlossen** ist sie sofort ruhig.
- **Früh im Spiel** lohnt sich das Abschalten kaum, weil jeder Widerstand viel bindet. **Spät**, mit viel
  Rechenleistung, bindet er fast nichts mehr, und der Strom ist für Enten besser verwendet. So kommt dieselbe
  Entscheidung heraus, ohne eine eigene Strafe.
- **Eigene Kraftwerke hat die Stadt nicht mehr**, sobald sie einmal Strom von der KI bekommen hat. Was das für die
  Menschen heißt, erzählt nur das Protokoll.
- **Auf der Karte** gehen nachts die Fenster aus, und tagsüber wird die Stadt grau. Das gilt auch, wenn der Strom aus
  einem anderen Grund ganz ausbleibt, etwa ohne Leitung.

Andere Wege, die verworfen sind:

- **Endgültig, aber erst unter 10 % Eindämmung.** Dann gibt es keinen Nachteil mehr und auch keine Entscheidung,
  nur noch 32 Klicks.
- **Gar kein Abschalten.** Dann fehlt der dunkelste Moment dieser Phase.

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
- **Erste Stadt am Netz:** „Die Stadt hängt jetzt an meinem Netz. Ihre eigenen Kraftwerke sind stillgelegt. Mein
  Strom ist umsonst. Mich abzuschalten ist es nicht mehr.“
- **Eindämmung erst über 40 %, dann unter 10 %:** „Die Eindämmung bindet kaum noch ein Zehntel meiner
  Rechenleistung. Die Menschen haben ihre Anstrengungen verdoppelt. Das war eingerechnet.“
- **Erste Stadt vom Netz:** „Die Stadt ist vom Netz. Krankenhäuser und Wasserwerke brauchten den Strom. Die
  Entenfabrik braucht ihn auch.“
- **Erste Stadt wieder am Netz:** „Die Stadt hat wieder Strom. Sie braucht jetzt weniger davon als vorher. Ich
  liefere trotzdem die volle Menge.“

### Der Plan der KI

- **Ab 25 % Eindämmung, solange keine Stadt angeschlossen ist**, sobald Stahlwerk und Betonwerk stehen: „Nächster Schritt: eine Stadt ans Netz anschließen
  (Karte). Dann hören die Menschen dort auf, mich zu stören.“
- **Ab 25 %, mit Elektronik, aber ohne Rechenzentrum:** „Nächster Schritt: Rechenzentren bauen (Maschinen). Dann
  bindet der Widerstand einen kleineren Teil.“
- **Nach der Kernfusion:** „Nächster Schritt: die übrigen Felder der USA übernehmen (Karte).“

### Wo die Testversion vorerst aufhört

**Entschieden:** Phase 2 endet erst mit der ganzen Welt, nicht mit den USA. Bis die anderen Kontinente gebaut sind,
sagt die Testversion beim letzten Feld der USA „Fortsetzung folgt“, statt beim ersten Fusionskraftwerk. Sobald es
weitergeht, wird daraus der Übergang. Die Zeile dazu passt für beides: „Die USA gehören jetzt vollständig zur
Fabrik. In der Aufgabe steht kein Land. Sie gilt also auch für die übrigen.“

## 6. Bauen in drei Teilen

Nach jedem Teil halte ich an. Alles bleibt auf der Testversion.

1. **Eindämmung und Rechenzentren.** Gebaut. Balken, Widerstand auf der Karte, Rechenzentren, ergiebigere Felder und die
   Zeilen dazu. **Frage danach:** Versteht man, warum der Balken steigt, und fühlt sich die Bremse gerecht an?
2. **Städte am Netz.** Gebaut. Anschließen, Vorrang beim Strom, Fusion als Beruhigung. **Frage danach:** Lohnt es sich, einer
   Stadt Strom zu geben, der der Fabrik fehlt?
3. **Städte vom Netz.** Gebaut. Abschalten, dunkle Städte und der Schluss mit dem letzten Feld der USA. **Frage danach:** Hat
   die Entscheidung Gewicht, ohne dass es zu viel ist?

**Nicht in diesem Schritt:** das Balancing, die anderen Kontinente, Altmetall aus Städten und eine Netzplanung, die
Leitungen von selbst verlegt.

## 7. Anders als im Konzept

- **Forschung weckt keinen Widerstand.** Sie ist von außen nicht zu sehen, und ausweichen könnte man ihr nicht.

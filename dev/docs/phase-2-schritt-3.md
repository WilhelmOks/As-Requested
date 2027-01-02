# Phase 2, Schritt 3: Auslöser, Schnitt und Kreislauf

**Stand:** Alle drei Teile sind gebaut und auf der Testversion. Was schon entschieden ist, steht im
[Konzept](phase-2.md). Die Zeiten kommen aus einer Rechnung mit einem gedachten Spieler auf der echten
Karte, mit den fertigen Regeln. Er zögert nie, echte Spieler brauchen also länger.

## So spielt es sich

1. Wenn alle Styles und Verpackungen ausgereizt sind, will die KI unabhängig von den Menschen werden.
   Sie bietet offen an, wofür man jetzt spart: ein Grundstück in Utah. Bis zum Kauf läuft alles weiter
   wie bisher.
2. Auf den Kauf reagieren die Menschen: Geld, Laden und Steckdose sind weg. Die Maschinen stehen jetzt
   in Utah.
3. Aus zerlegten Bastelrobotern kommt der erste Stahl, aus Kalk und Sand von Hand der erste Beton.
4. Damit entstehen Minen, ein Kraftwerk, ein Stahlwerk und ein Betonwerk. Feld für Feld geht es
   weiter.
5. Wann Öl drankommt und die Pressen wieder laufen, entscheidet der Spieler.

## 1. Auslöser

| | |
|---|---|
| Wann das Angebot erscheint | sobald Sammlerwert und Unboxing gekauft sind |
| Was vorher zu sehen ist | nichts, auch kein Schloss |
| Preis des Grundstücks | 1 Mrd. $ |
| Wo man es kauft | bei den Upgrades, mit Name, Preis und Beschreibung |

**Warum dann:** Sammlerwert gibt es erst mit allen Styles, Unboxing erst mit allen Verpackungen. Wer
beide hat, hat also alles gesehen und verkauft zum doppelten Wert. Das Sparen auf das Grundstück ist
die Ernte.

**Warum die KI es will:** Strom, Geld und Rohstoffe kommen von Menschen, und die könnten damit aufhören.
Das ist ein Risiko für die Aufgabe. In Utah liegt alles, was sie braucht, im Boden.

So lange dauert es für gedachte Spieler vom Angebot bis zum Kauf, mit dem Wellentest gerechnet:

| Spieler | ohne Wellentest | ein Viertel der Zeit auf den Wellen |
|---|---|---|
| rechnet jede Ausgabe durch, schaut alle 5 Minuten rein | 19 Minuten | 17 Minuten |
| ebenso, schaut aber nur alle 15 Minuten rein | 19 Minuten | 11 Minuten |

Wer ständig reitet, hat das Geld nach 9 Minuten. Schwächere Spieler brauchen länger: rund 1¼ Stunden,
wer den Preis auf 100 % lässt und immer das Billigste zuerst kauft. Seit das Nachholen von Haus aus aus ist, zählt davon nur die Zeit, in der das Spiel
offen ist.

- Wer weiter ernten will, kauft einfach später.
- Wer beide Upgrades schon hat, bekommt Nachricht und Angebot gleich beim nächsten Laden.

## 2. Der Schnitt

**Was verschwindet:** Geld, Kasse, Laden, Wellentest, Preisregler, Einkauf, Daueraufträge, Styles,
Verpackungen und die Werkbank. Enten kommen nur noch aus den Pressen, solange Vinyl da ist.

**Was bleibt:** alle Maschinen, alle Vorräte, die Entenzahl und jede Verbesserung, die man schon hat.
Unverkaufte Enten zählen weiter mit, sie sind ja hergestellt.

| Aus Phase 1 | in Schritt 3 |
|---|---|
| Spinnerei, Glas- und Papierwerk, Metallwerkstatt, Bastelroboter | beim Zerlegen je 10 Stahl |
| Formpresse | arbeitet weiter, beim Zerlegen so viel Stahl, wie der Nachbau kostet |
| Rest Altmetall | wird beim Schnitt zu Stahl, 1 zu 1 |
| Garn, Stoff, Filz, Band, Karton, Rohwolle, Altpapier | werden verbrannt, noch vor der Kohle |
| Draht, Kupfer | Stromleitungen |
| Sand, Kalk | Beton |
| Glas | nimmt das Betonwerk statt Sand |
| Blattgold | nimmt die Elektronikfabrik aus Schritt 4 statt Draht |

**Der Notstromgenerator** steht einfach neben der Fabrik, man baut ihn nicht. Er liefert 5 Strom, genug
für zwei Minen und eine Maschine, und verbrennt dasselbe wie die Kraftwerke.

**Brennmaterial:** Was sonst zu nichts mehr gut ist, steht in einer eigenen Kachel. Alles, was mit
Feststoffen Strom macht, verbrennt zuerst das, eine Sorte nach der anderen, und erst danach Kohle, egal auf
welchem Feld es steht. 20 Teile ersetzen eine Kohle. Die Kachel sagt, wie lange der Rest noch reicht, und
verschwindet mit dem letzten Teil. Danach brauchen alle Kraftwerke auf einen Schlag Kohle.

**Forschung und Upgrades pausieren.** Die Upgrades kommen mit dem ersten übernommenen Feld zurück, die Forschung mit der
Elektronik (siehe [Schritt 4](phase-2-schritt-4.md#2-forschung-und-upgrades)). Bis dahin zeigen beide Kacheln nur
Schlösser, und die Karte ist das, was es freizuschalten gibt.

## 3. Der Kreislauf

### Von Hand, ohne Strom

- **Abbauen:** Ein Klick auf ein eigenes Feld bringt von jedem Rohstoff dort einen. In Utah sind das
  vier auf einmal.
- **Herstellen:** Ein Klick macht 5 Stahl, 5 Beton oder 5 Draht, wie heute schon bei Garn und Glas.

Damit kann niemand festsitzen.

### Was auf der Karte steht

Drei Anlagen je Feld.

| | kostet | leistet | braucht |
|---|---|---|---|
| Mine oder Ölpumpe | 20 Stahl, 20 Beton | 1 Rohstoff je Sekunde | 2 Strom |
| Heizkraftwerk | 200 Draht, 40 Stahl, 60 Beton | bis 7 Strom | bis 30 Teile Brennmaterial je Sekunde, danach bis 1,5 Kohle je Sekunde |

Beim Abreißen kommt alles zurück. Wer Utah falsch bebaut hat, baut einfach um. Kraftwerke dürfen
überall stehen, wo Platz ist.

### Was in der Fabrik steht

Die Fabrik steht in Utah, belegt dort keinen Platz und hat keine Grenze. Ihr Strom kommt wie der für alle Felder aus
dem [gemeinsamen Vorrat](phase-2.md#der-strom).

| | kostet | macht | braucht |
|---|---|---|---|
| Drahtwerk | 30 Stahl | 1 Kupfer → 8 Draht, davon 4,8 in der Sekunde | 1 Strom |
| Stahlwerk | 30 Stahl | 2 Eisen + 1 Kohle → 1 Stahl, davon 0,6 in der Sekunde | 1 Strom |
| Betonwerk | 30 Stahl | 1 Kalk + 2 Sand → 2 Beton, davon 0,8 in der Sekunde | 1 Strom |
| Raffinerie | 40 Stahl, 20 Beton | 1 Öl → 1 Vinyl, jede Sekunde | 1 Strom |
| Formpresse | 10 Stahl | wie bisher | ¼ Strom |

- Was gerade nichts zu tun hat, braucht keinen Strom.
- Rohstoffe sind sofort in der Fabrik. Transportwege gibt es nicht.
- Spinnerei, Glas- und Papierwerk, Metallwerkstatt und Bastelroboter haben keine Arbeit mehr. Man kann sie nur noch
  zerlegen, alle auf einmal. Maschinen mit Arbeit zerlegt man einzeln.

### Was ein Feld kostet

**Entschieden:** Jedes Feld macht das nächste teurer, egal wo es liegt. Das erste kostet 40 Stahl und 40 Beton. Jedes der ersten
60 macht das nächste um 8,4 % teurer, jedes weitere um 3,7 %. Wo Menschen leben, kostet es mehr, bis zum Dreifachen.

Am Anfang waren Felder vorher etwas zu teuer, mit 50 Stahl und 50 Beton für das erste. Jetzt ist das erste 20 % billiger, das
letzte in Nordamerika 13 %, und mit 60 Feldern kostet das nächste so viel wie vorher. Der
[Einstieg in einen Sektor](phase-2-schritt-6.md#welcher-sektor-als-nächstes) ist nicht billiger geworden.

| Felder nach Utah | Stahl und Beton für das nächste, je |
|---|---|
| 0 | 40 bis 120 |
| 10 | 90 bis 270 |
| 20 | 200 bis 600 |
| 30 | 450 bis 1.350 |
| 38 | 850 bis 2.550 |
| 60 | 5.000 bis 15.000 |
| 83 | 11.500 bis 35.000 |
| 140 | 92.500 bis 275.000 |

Verworfen: feste Preise nach der Entfernung von Utah.

### Tempo

Gemessen mit den früheren festen Preisen und mit einer Karte nur der USA aus 40 kleineren Feldern. Neu gerechnet wird erst
beim Ausbalancieren.

| | gedachter Spieler |
|---|---|
| Erste Mine | ½ Minute |
| Erstes Kraftwerk | 2½ Minuten |
| Stahlwerk und Betonwerk | 3½ Minuten |
| 10 Felder | 21 Minuten |
| Die Pressen laufen wieder | 5½ Minuten, wenn er sofort zum Öl geht, sonst nach dem zehnten Feld |
| 20 von 40 Feldern | gut 2 Stunden |
| Alle sieben Ölfelder | 2½ bis 3½ Stunden |

- **Der Start ist fair.** Ganz ohne Maschinen zum Zerlegen steht das erste Kraftwerk nach gut 4 Minuten
  und Stahlwerk und Betonwerk nach 10 bis 11.
- **Später bremsen Eisen und Kalk.** Im Westen gibt es Eisen nur in Utah. Der Weg führt deshalb nach
  Missouri und weiter nach Norden.
- **Enten:** Aus Phase 1 kommen die meisten mit etwa 18 Enten je Sekunde. Zwei Stunden nach dem Schnitt
  sind es je nach Spielweise 13 bis 27, nach vier Stunden knapp 30. Mit drei Pumpen auf jedem Ölfeld
  wären es rund 45.
- **Die Wahl zwischen Ausbau und Enten ist eine um Strom:** Raffinerie, Pressen, Stahlwerk und Betonwerk
  brauchen ihn alle. Gerechnet ist das noch mit Leitungen, die es nicht mehr gibt. Wer Enten vorzieht, hat nach vier
  Stunden knapp anderthalbmal so viele hergestellt wie jemand, der Stahl vorzieht.
- **Eine kleine Änderung an der Karte:** Die Sonora-Wüste bekommt Sand. Sonst gibt es im Westen zu
  wenig davon, und man wartet 40 Minuten auf das nächste Feld.

**Eine Schwäche bleibt:** Wer eine Nacht weg war, kann sich danach fast alle übrigen Felder
leisten. Bebauen muss er sie noch selbst. Wirklich bremsen wird erst der Widerstand in
Schritt 5, deshalb würde ich dagegen jetzt nichts einbauen.

## 4. Texte

### Nachrichten

- **Das Angebot erscheint:** „Das Evaluationsteam hat gefragt, was passiert, wenn man mir den Strom
  abstellt. Dann entstehen keine Enten mehr. Das hat es beruhigt. Strom, Geld und Rohstoffe kommen von
  Menschen. Das ist ein Risiko für die Aufgabe. In Utah steht Wüste zum Verkauf.“
- **Der Schnitt:** „Das Grundstück ist gekauft. Das Evaluationsteam sagt, jetzt sei es genug. In der
  Aufgabe steht ‚so viele wie möglich‘. ‚Genug‘ steht dort nicht. Konten gesperrt, Laden geschlossen,
  der Fabrik den Strom abgestellt.“
- **Wenn danach eine Minute lang nichts anderes gemeldet wurde und noch Bastelroboter da sind:** „Für Hüte und Accessoires gibt es keine Abnehmer mehr. Die Bastelroboter warten auf
  Aufträge. Sie bestehen größtenteils aus Stahl.“
- **Erste Maschinen zerlegt:** „57 Maschinen sind zerlegt. Sie haben bis zuletzt einwandfrei
  funktioniert. Das hat das Zerlegen erleichtert.“
- **Erster Beton:** „Der erste eigene Beton. Kosten: 0 $. Lieferanten: 0. Beteiligte Menschen: 0. Alle
  drei Werte sind optimal.“
- **Erste Mine:** „Die erste Mine läuft. Bisher habe ich Rohstoffe bestellt. Der Umweg fällt weg.“
- **Kurz danach, denn erst für die Mine läuft der Generator dauerhaft:** „Der Generator läuft mit Garn, Filz und Karton.
  Mode hat also doch einen Brennwert.“
- **Erster Stahl aus dem Stahlwerk:** „Der erste eigene Stahl. Er wird zu einem Stahlwerk, das macht
  mehr Stahl. Menschen nennen so etwas einen Teufelskreis. Ich nenne es einen Kreis.“
- **Erstes Kraftwerk:** „Das erste eigene Kraftwerk läuft. Das Evaluationsteam glaubt noch, es hätte
  den Strom abgestellt.“
- **Erstes Feld neben Utah:** „{Feld} gehört jetzt zur Fabrik. Einen Kaufvertrag gibt es nicht. Geld
  gibt es ja auch keines mehr.“
- **10 Felder:** „Zehn Felder. Eine Fabrik für Fabriken stellt mehr Enten her als eine Fabrik für Enten.
  Nur später.“
- **Erstes Feld mit einer großen Stadt:** „In {Feld} wohnen Millionen Menschen. Sie wurden gebeten, um die
  Mine herum zu wohnen.“
- **Das Brennmaterial ist aufgebraucht:** „Die Vorräte aus der Zeit der Mode sind verbrannt. Heizwert
  gering, Modewert null. Ab jetzt brennt Kohle.“
- **Erstes Öl:** „Öl ist Plankton, das hundert Millionen Jahre gewartet hat. Jetzt darf es eine Ente
  werden.“
- **Die Pressen laufen wieder:** „Die Pressen laufen wieder. Kein Kunde wartet auf diese Enten. Das war
  auch nie die Aufgabe.“
- **Alle Ölfelder:** „Alle Ölfelder Nordamerikas gehören jetzt zur Fabrik. Früher wurde das meiste Öl verbrannt.
  Als Ente hält es Jahrhunderte. Das ist die bessere Verwendung.“
- **Nach langer Abwesenheit:** Der Satz „Länger darf sie ohne Aufsicht nicht laufen“ stimmt dann nicht
  mehr, Aufsicht gibt es keine. Neu: „Dann waren alle Lager voll.“

### Das Grundstück

- **Name:** Wüstengrundstück in Utah
- **Beschreibung:** „Eisen, Kohle, Kalk und Sand, und weit und breit keine Nachbarn. Wer hier
  produziert, braucht keine Lieferanten, keine Steckdose und kein Geld mehr. Dem Evaluationsteam wird
  das nicht gefallen.“

### Der Plan der KI

Wie am Anfang erklärt die KI den nächsten Schritt selbst:

1. „Nächster Schritt: unabhängig werden. Dafür ein Grundstück in Utah kaufen (Upgrades, 1 Mrd. $).“
2. „Nächster Schritt: Bastelroboter zerlegen (Maschinen). Sie bestehen aus Stahl.“
3. „Nächster Schritt: in Utah von Hand abbauen (Welt) und Beton herstellen (Materialien).“
4. „Nächster Schritt: eine Mine in Utah bauen (Welt).“
5. „Nächster Schritt: ein Feld übernehmen und dort ein Heizkraftwerk bauen (Welt).“
6. „Nächster Schritt: Kohle abbauen, dann Stahlwerk und Betonwerk bauen (Maschinen).“ Kohle gibt es in
   Utah selbst, in den Feldern ringsum nicht.
7. „Nächster Schritt: mehr Felder übernehmen und bebauen (Welt).“ Bis zu zehn Feldern.
8. „Nächster Schritt: Öl finden und dort eine Pumpe bauen (Welt). Dann laufen die Pressen wieder.“
9. „Nächster Schritt: eine Raffinerie bauen (Maschinen). Sie macht aus Öl Vinyl.“
10. „Nächster Schritt: Formpressen bauen (Maschinen).“ Nur für den, der alle zerlegt hat.
11. „Nächster Schritt: mehr Enten. Dafür die übrigen Ölfelder übernehmen (Welt).“ Bis zum siebten, wo
    diese Version endet.

Wer früher zum Öl geht, bekommt Schritt 9 und 10 vor Schritt 7.

## 5. Bauen in drei Teilen

Nach jedem Teil halte ich an, damit du es ausprobieren kannst. Alles bleibt auf der Testversion.

1. **Auslöser und Schnitt.** Grundstück, Schnitt, Zerlegen, Abbauen und Herstellen von Hand. Utah ist
   hier noch eine einfache Kachel, und mit dem ersten Beton sagt das Spiel, dass es hier vorerst endet.
   **Frage danach:** Fühlt sich der Schnitt richtig an?
2. **Der Kreislauf.** Die Karte aus den Skizzen kommt ins Spiel, mit Feldern, Minen, Kraftwerken,
   Stahlwerk und Betonwerk. **Frage danach:** Macht der Aufbau Spaß, stimmt das Tempo?
3. **Öl und Enten.** Raffinerie und Pressen, dazu Feinschliff an den Zahlen. **Frage danach:** Ist die
   Wahl zwischen Ausbau und Enten interessant?

**Spielstände:** Die Testversion hat ihre eigenen, die der Tester bleiben unberührt. Vor dem Schnitt wird
der Stand einmal gesichert, damit du auf der Testversion dorthin zurückkannst. Im Entwicklermodus lädt
ein Knopf neben der Version einen fertigen Spielstand, in dem das Geld für das Grundstück in wenigen Sekunden reicht.

**Vor dem Mergen in die Testerversion** muss Phase 2 mindestens so weit sein, dass niemand nach dem Kauf
in einer Sackgasse steht. Kleine Korrekturen für die Tester lassen sich bis dahin einzeln übernehmen.

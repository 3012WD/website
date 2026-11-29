# Tekeningen voor 3012WD

Gebruik voor ieder nieuw redactioneel dorpsbeeld dezelfde twee bestanden als invoer: eerst de oorspronkelijke foto van de plaats, daarna het [vaste stijlblad](stijlreferentie.webp). Dat stijlblad bevat de goedgekeurde collage en drie uitsneden van precies diezelfde illustratie. Het toont onder meer baksteen in het licht, donkere arcering onder het viaduct en fijne takken aan de vijver. Het blijft beschikbaar als de openingsfoto van de homepage later verandert.

![Goedgekeurde dorpscollage met drie details op groter formaat](stijlreferentie.webp)

## Zo maak je een nieuwe reeks

1. Neem de oorspronkelijke foto's uit het verenigingsarchief. Noteer per foto welke plek, kijkrichting en herkenbare elementen behouden moeten blijven.
2. Open het beeldgereedschap. Geef het de originele foto, het vaste stijlblad en de [Nederlandstalige tekenopdracht](tekenopdracht.txt). Gebruik voor elke foto in de reeks dezelfde opdracht. Door steeds terug te gaan naar hetzelfde origineel stapelen kleine stijlverschillen zich niet op.
3. Leg de uitkomst naast de foto en het vaste stijlblad. Kloppen het gebouwenprofiel, de horizon en de opstelling? Vergelijk vervolgens een donkere schaduw, lichte steen en een groen vlak. In de referentie blijven lichte vlakken open, zijn baksteen en groen gedempt en komt detail uit fijne, onderbroken arcering. Een dikke doorlopende omtrek, dichtgelopen schaduw of felgroen gras valt op kaartformaat meteen op. Herwerk zo'n beeld vanaf de originele foto.
4. Bekijk de reeks samen op de telefoon en op een breed scherm. Controleer de uitsnede in de beeldkop: het relevante gebouw, de activiteit of het herkenbare detail moet ook in de brede strook leesbaar zijn. Hergebruik dezelfde tekening voor verdere uitsneden, de agenda en de affiche.
5. Upload de gekozen webversie in het CMS en geef haar een beschrijvende alternatieve tekst. Bewaar de foto en de gekozen tekening bij elkaar in het verenigingsarchief.

De beeldgenerator kan met dezelfde opdracht verschillende resultaten geven. Het naast elkaar bekijken van bronfoto, stijlblad en de hele reeks is daarom onderdeel van het maken. De buurtmoestuin is een uitgewerkt voorbeeld: hetzelfde stijlblad en dezelfde opdracht zijn toegepast op drie originele foto's van de pastorijtuin.

## Lokaal een proefblad maken

Met Python en Pillow kun je een privéproefblad maken. Voeg voor elke foto een paar toe met eerst de bronfoto en vervolgens de tekening. De laatste kolom toont een brede uitsnede. Bewaar het resultaat bij je lokale werkbestanden als het privéfoto's bevat.

```powershell
python scripts/beeldtaal/proefblad.py --paar foto1.jpg tekening1.webp --paar foto2.jpg tekening2.webp --uit proefblad.png
```

De drie panelen van de voettekening staan in het afgeschermde beeldarchief onder `intern/beeldvorming/voettekening/`. Met `scripts/beeldtaal/monteer_voettekening.py BRONMAP public/illustraties` monteer je de originele tekeningen op desktop- en mobiel formaat. Dat programma vervaagt de kleuren aan de randen ruimer dan de penlijnen. De gebouwen en het water buiten de overlappende stroken blijven afkomstig uit hun eigen tekening. Hiervoor zijn Pillow en NumPy nodig.

Bij vervanging of herbouw van beelden met bestaande naams- en licentiegegevens beschrijft [Beeldtaal](../BEELDTAAL.md) hoe die gegevens bij het bestand blijven. De interne bronregistratie hoort bij de overdracht.

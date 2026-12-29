// Abgriffmesser fuer Stringwalking (Blankbogen) - alle Masse in mm

/* [Sehne und Clip] */
sehne        = 2.38;  // Durchmesser an der Mittelwicklung
clip_laenge  = 26;    // Laenge des Clips entlang der Sehne
clip_wand    = 1.8;   // Wandstaerke des Clips
klemmung     = 0.3;   // Oeffnung = Sehne - klemmung (groesser = haelt fester)
clip_abstand = 20;    // Abstand Nullpunkt -> Clipbeginn

/* [Skala] */
skala_laenge = 70;    // Skala von 0 bis ... mm
zahl_alle    = 10;    // Beschriftung alle ... mm
ziffer_h     = 4.4;
ziffer_b     = 2.6;
strich       = 0.6;   // Linienstaerke Ziffern und 10er-Striche
relief       = 0.6;   // Hoehe der erhabenen Teile

/* [Lineal] */
dicke        = 3;
breite       = 18.5;

/* [Druck] */
stehend      = false; // true = aufrecht auf dem Clip-Ende

/* [Hidden] */
$fn = 96;
ri = sehne/2;
ro = ri + clip_wand;
schlitz = (sehne - klemmung)/2;
x0 = 3.5;                      // linke Linealkante
y_ende = clip_abstand + clip_laenge;
y_unten = -skala_laenge - 4;

module lineal()
  translate([x0, y_unten, 0]) cube([breite, y_ende - y_unten, dicke]);

// Profil in der XZ-Ebene, Oeffnung zeigt vom Lineal weg
module clip_profil()
  difference() {
    union() {
      translate([0, ro]) circle(r=ro);
      square([x0 + 0.7, 2*ro]);
    }
    translate([0, ro]) circle(r=ri);
    translate([0, ro]) polygon([
      [0, -schlitz], [-ro+0.8, -schlitz], [-ro-0.5, -schlitz-0.9],
      [-ro-0.5, schlitz+0.9], [-ro+0.8, schlitz], [0, schlitz]]);
  }

module clip()
  translate([0, y_ende, 0]) rotate([90, 0, 0])
    linear_extrude(clip_laenge) clip_profil();

module balken(x, y, w, h)
  translate([x, y, dicke - 0.1]) cube([w, h, relief + 0.1]);

// 7-Segment-Ziffer, links bei x, mittig bei y
module ziffer(n, x, y) {
  seg = ["abcdef","bc","abged","abgcd","fgbc","afgcd","afgedc","abc","abcdefg","abfgcd"];
  w = ziffer_b; h = ziffer_h; s = strich;
  for (c = seg[n]) {
    if (c=="a") balken(x, y+h/2-s, w, s);
    if (c=="g") balken(x, y-s/2, w, s);
    if (c=="d") balken(x, y-h/2, w, s);
    if (c=="f") balken(x, y, s, h/2);
    if (c=="e") balken(x, y-h/2, s, h/2);
    if (c=="b") balken(x+w-s, y, s, h/2);
    if (c=="c") balken(x+w-s, y-h/2, s, h/2);
  }
}

module zahl(v, y) {
  stellen = v < 10 ? 1 : v < 100 ? 2 : 3;
  x = x0 + (stellen < 3 ? 8.5 : 7.5);
  for (k = [0 : stellen-1])
    ziffer(floor(v / pow(10, stellen-1-k)) % 10, x + k*(ziffer_b+0.8), y);
}

module skala() {
  for (i = [0 : skala_laenge]) {
    l = i%10==0 ? 7 : i%5==0 ? 5 : 3;
    b = i%10==0 ? strich : i%5==0 ? 0.5 : 0.42;
    balken(x0, -i - b/2, l, b);
  }
  for (i = [0 : zahl_alle : skala_laenge]) zahl(i, -i);
}

module modell() { lineal(); clip(); skala(); }

if (stehend)
  translate([0, 0, y_ende]) rotate([-90, 0, 0]) modell();
else
  modell();

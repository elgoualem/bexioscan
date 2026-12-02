// Tests des descriptions de lignes envoyées à bexio (node --test tests/*.test.mjs)
// Les fonctions sont extraites telles quelles de index.html (app sans build).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
// Bloc continu de index.html : de sansInvisibles jusqu'à la fin de la ligne texteBexio
const debut = html.indexOf("const sansInvisibles = ");
const fin = html.indexOf("\n", html.indexOf("const texteBexio = "));
assert.ok(debut >= 0 && fin > debut, "fonctions de nettoyage introuvables dans index.html");
const { sansInvisibles, nettoyerTitre, libelleCourtCompte, texteBexio } = new Function(
  html.slice(debut, fin) + "\nreturn { sansInvisibles, nettoyerTitre, libelleCourtCompte, texteBexio };"
)();

// Même calcul que line_items[].title dans index.html (facture à plusieurs lignes)
const titreLigne = (compteLibelle, limite = 18) =>
  nettoyerTitre(texteBexio(libelleCourtCompte(compteLibelle)).replace(/\s*\(?\d+([.,]\d+)?\s*%\)?/g, ""), limite);

// Texte « saisi au clavier » : uniquement ASCII imprimable + lettres latines composées
const commeSaisiAuClavier = (t) => t === t.normalize("NFC") && !/[^\x20-\x7EÀ-ſ]/.test(t);

test("ligne préremplie : compte 4001 non food -> « Non alimentaire » propre", () => {
  const t = titreLigne("Achats de matières non food");
  assert.equal(t, "Non alimentaire");
  assert.ok(commeSaisiAuClavier(t));
});

test("caractères invisibles (IA / copier-coller) retirés : identique à une saisie manuelle", () => {
  const pollues = [
    "Achats de matières non​food",       // espace de largeur nulle collé
    "Achats de matières non food",       // espace insécable
    "Achats de matières non food",       // espace fine insécable
    "﻿Achats de matières non food",      // BOM en tête
    "Achats de matières non food‍",      // joint d'emoji (« disallowedEmoji »)
    "Achats de matières non f­ood",      // trait d'union conditionnel
    "Achats de matières non food️", // accent décomposé + sélecteur de variante
  ];
  for (const p of pollues) {
    const t = titreLigne(p);
    assert.equal(t, "Non alimentaire", JSON.stringify(p));
    assert.ok(commeSaisiAuClavier(t), JSON.stringify(t));
  }
});

test("ligne dupliquée ou importée : même description, même résultat, pas de doublon d'espaces", () => {
  const importee = sansInvisibles("Non​  alimentaire‌");
  assert.equal(nettoyerTitre(importee, 18), "Non alimentaire");
  assert.equal(nettoyerTitre(nettoyerTitre(importee, 18), 18), "Non alimentaire"); // idempotent (réessai bexio)
});

test("champ Description obligatoire : jamais vide, jamais de mot tronqué ni de fin orpheline", () => {
  assert.notEqual(nettoyerTitre("​​", 18) || "Facture", "");
  assert.equal(nettoyerTitre("Non alimentaire", 10), "Non");
  assert.equal(nettoyerTitre("Matériel de nettoyage", 12), "Matériel");
  assert.ok(!/[\s\-,;:.]$/.test(nettoyerTitre("Boissons, vins - ", 18)));
});

test("donnée comptable inchangée : seul le texte est nettoyé, tirets typographiques convertis", () => {
  assert.equal(texteBexio("Coop — Carte"), "Coop - Carte");
  assert.equal(texteBexio("Prodega"), "Prodega");
});

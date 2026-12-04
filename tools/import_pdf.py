"""Importe les 205 réussites (2006–2046) depuis le PDF fourni.

Usage : python3 tools/import_pdf.py chemin/vers/reussites.pdf
Sorties :
  - src/data/achievements.data.json  (titres, textes, années, catégories, mots d'anagramme)
  - public/assets/achievements/<id>.jpg  (image de chaque réussite, redimensionnée)

2006–2025 : titres + textes extraits automatiquement (colonnes de la mise en page), avec corrections.
2026 : extrait automatiquement (titres + textes présents dans le PDF).
2027–2046 : le PDF ne contient que des titres → transcrits et corrigés ici, avec un petit texte rédigé
à partir du titre et de l'année.
Nécessite : pip install pymupdf pillow
"""
import io
import json
import os
import re
import sys
import unicodedata

import pymupdf
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_JSON = os.path.join(ROOT, "src/data/achievements.data.json")
OUT_IMG = os.path.join(ROOT, "public/assets/achievements")

# --------------------------------------------------------------------------- corrections 2006–2026
SPLIT_TITLES = [
    "Sonde spatiale New Horizons",
    "Le record du monde de saut à la perche de Renaud Lavillenie",
    "Le premier lecteur d'empreintes intégré sous l'écran (Vivo)",
    "Le premier avion à hydrogène zéro émission présenté par Airbus (concepts ZEROe)",
    "L'atterrissage historique de l'Inde près du pôle Sud lunaire (Chandrayaan-3)",
    "Le triplé historique de Manchester City",
]
TEXT_FIX = {
    "Triplé historique de l'Inter Milan": "Sous la direction de José Mourinho, l'Inter Milan réalise un triplé historique en remportant la même saison le championnat d'Italie, la Coupe d'Italie et la Ligue des champions.",
    "Lancement du Raspberry Pi": "La fondation britannique Raspberry Pi commercialise un nano-ordinateur à 35 dollars de la taille d'une carte de crédit, conçu pour démocratiser l'apprentissage de la programmation dans les écoles du monde entier.",
    "Invention du Prime Editing": "L'équipe de David Liu (Broad Institute) présente le Prime Editing, une technique capable de réécrire l'ADN avec une précision inédite, ouvrant la voie à la correction de la grande majorité des mutations responsables de maladies génétiques.",
    "Hypothèse de Riemann": "Cette résolution met fin à un mystère mathématique vieux de 167 ans, formulé en 1859 par Bernhard Riemann et considéré comme le plus célèbre des problèmes du prix du millénaire.",
    "Nuit de l’Info": "La 20e édition de la Nuit de l'Info marque un tournant majeur dans le développement informatique. L'une des applications réalisées cette nuit-là a même permis de découvrir de nouveaux concepts dans ce domaine !",
}
TITLE_FIX = {
    "Commercialis ation du premier ordinateur quantique": "Commercialisation du premier ordinateur quantique",
    "Hypothèse de riemann résolu par une IA": "Hypothèse de Riemann résolue par une IA",
    "Nuit de l’Info": "Nuit de l'Info 2026",
}
# 2013 : la page du PDF ne contient que 3 textes (thème Edward Snowden) et aucune image → complétée.
EXTRA_2013 = [
    ("Les révélations d'Edward Snowden sur la surveillance de masse",
     "En juin 2013, l'informaticien Edward Snowden révèle l'ampleur des programmes de surveillance de la NSA, déclenchant un débat mondial sur la vie privée et le chiffrement des communications."),
    ("Premier steak de viande cultivée en laboratoire",
     "En août 2013, l'équipe du professeur Mark Post présente à Londres le premier steak haché produit à partir de cellules souches bovines, ouvrant la voie à la viande cultivée."),
]

# --------------------------------------------------------------------------- 2027–2046 (titres seuls)
# Ordre de chaque année : rangée du haut (gauche→droite), puis rangée du bas (gauche→droite).
FUTURE = {
    2027: [
        ("L'IA a résolu tous les problèmes du millénaire", "Une intelligence artificielle vient à bout des sept problèmes mathématiques du prix du millénaire, ouvrant une nouvelle ère pour la recherche."),
        ("La Russie et l'Ukraine trouvent un accord", "Après des années de conflit, un accord de paix durable est signé entre la Russie et l'Ukraine, salué dans le monde entier."),
        ("Avancées médicales permettant de rendre la vue aux personnes aveugles", "Grâce aux implants rétiniens et à la thérapie génique, des milliers de personnes aveugles retrouvent la vue."),
        ("Accord mondial sur la dépollution des océans", "Les nations du monde s'engagent ensemble à nettoyer les océans, avec des moyens et des objectifs contraignants."),
        ("Le PSG remporte sa 3e Ligue des champions consécutive", "Le Paris Saint-Germain entre dans la légende du football européen en signant un triplé historique en Ligue des champions."),
    ],
    2028: [
        ("Création d'un vaccin universel", "Un vaccin unique protège désormais contre la plupart des virus respiratoires, de la grippe aux coronavirus."),
        ("Accord international pour la neutralité carbone des métropoles mondiales", "Les grandes métropoles de la planète s'engagent à atteindre ensemble la neutralité carbone."),
        ("Accord mondial sur l'accès à l'eau potable", "Un traité international garantit l'accès à l'eau potable à chaque être humain, reconnu comme un droit fondamental."),
        ("Une femme bat le record du monde du 100 m en 8\"67", "Une sprinteuse pulvérise le record du monde du 100 mètres, tous genres confondus, en 8 secondes et 67 centièmes."),
        ("PNL se reforme pour un unique concert au Stade de France", "Le duo de rap se reforme le temps d'un concert unique et historique au Stade de France."),
    ],
    2029: [
        ("Réintroduction d'espèces animales récemment disparues", "Des espèces animales disparues récemment sont réintroduites dans leur habitat naturel grâce à la conservation et aux biotechnologies."),
        ("Baisse de 75 % du prix de la RAM", "Une nouvelle technologie de fabrication fait chuter de 75 % le prix de la mémoire vive, rendant l'informatique plus accessible."),
        ("Les protections hygiéniques deviennent gratuites dans le monde", "Partout dans le monde, les protections hygiéniques sont désormais distribuées gratuitement, une avancée majeure pour l'égalité."),
        ("Sortie de Red Dead Redemption 3", "Le jeu vidéo le plus attendu de la décennie sort enfin et bat tous les records de ventes dès son lancement."),
        ("Les 50 premières fortunes mondiales redistribuent 15 % de leur patrimoine", "Les cinquante plus grandes fortunes de la planète redistribuent 15 % de leur patrimoine pour financer l'éducation et la santé."),
    ],
    2030: [
        ("Lancement d'un programme mondial de restauration des forêts", "Une coalition internationale lance un programme ambitieux de restauration des forêts mondiales."),
        ("Le taux de déchets dans l'océan passe sous 1 %", "Trois ans après l'accord de 2027, la part de déchets dans les océans passe sous la barre des 1 %."),
        ("Une nouvelle IA rend tous les systèmes d'information sûrs à 100 %", "Une intelligence artificielle de cybersécurité rend les systèmes d'information totalement inviolables."),
        ("Le dopage dans le sport devient détectable à 100 %", "De nouveaux tests biologiques permettent de détecter toutes les formes de dopage, pour un sport enfin équitable."),
        ("La paix totale dans le monde", "Pour la première fois de l'histoire, aucun conflit armé n'est recensé sur la planète."),
    ],
    2031: [
        ("Toutes les formes de cancer deviennent soignables", "Grâce aux immunothérapies personnalisées, toutes les formes de cancer peuvent désormais être soignées."),
        ("Toutes les métropoles mondiales passent sous 3 % d'émissions carbone", "Les grandes villes du monde réduisent leurs émissions de carbone sous les 3 % de leur niveau de référence."),
        ("Le plastique est entièrement remplacé par des fibres végétales", "Dans le monde entier, le plastique est remplacé à 100 % par des fibres végétales biodégradables."),
        ("Eminem donne le plus grand concert de l'histoire", "Le rappeur réunit 5,3 millions de personnes pour le plus grand concert jamais organisé."),
        ("Le train « Trainivia 2000 » relie Brest à Pékin", "Le Trainivia 2000 relie enfin Brest à Pékin et devient le train le plus rapide du monde."),
    ],
    2032: [
        ("Génération d'électricité à partir du son", "Des matériaux piézoélectriques permettent de transformer le bruit des villes en électricité."),
        ("Création d'organes neufs à partir de cellules", "Des organes complets sont fabriqués à partir des propres cellules des patients, mettant fin aux listes d'attente de greffe."),
        ("Léon Marchand remporte toutes les médailles d'or de natation aux JO de Brisbane", "Le nageur français réalise un exploit inédit en remportant toutes les épreuves de natation aux Jeux olympiques de Brisbane."),
        ("Découverte d'une forme de vie similaire à la nôtre", "Des astronomes détectent une forme de vie aux caractéristiques proches de la vie terrestre, au-delà du système solaire."),
        ("TikTok est supprimé", "Le réseau social ferme ses portes ; des études montrent que l'attention des jeunes commence à remonter significativement !"),
    ],
    2033: [
        ("Le nombre de forêts augmente de 250 %", "Trois ans après l'accord de 2030, la surface forestière mondiale a augmenté de 250 %."),
        ("Recyclage quasi intégral des matières premières", "Les premiers systèmes de recyclage permettent de récupérer presque toutes les matières premières des déchets."),
        ("L'agriculture mondiale devient 100 % bio", "L'ensemble de l'agriculture mondiale abandonne les pesticides de synthèse et passe en agriculture biologique."),
        ("Le PSG et le Real Madrid fusionnent", "Les deux géants du football européen fusionnent pour créer un club hors norme."),
        ("Les métiers pénibles sont confiés aux robots", "Les tâches les plus pénibles et dangereuses sont désormais assurées par des robots, libérant du temps pour les humains."),
    ],
    2034: [
        ("Des IA détectent les pandémies avant leur propagation", "Des systèmes d'intelligence artificielle permettent de détecter et de prévenir certaines pandémies avant leur propagation."),
        ("Le mariage pour tous devient légal dans le monde entier", "Tous les pays du monde reconnaissent désormais le mariage entre personnes de même sexe."),
        ("Une pilule capable d'arrêter n'importe quelle addiction", "Une pilule permettant d'arrêter n'importe quelle addiction est inventée et distribuée largement."),
        ("Les ordinateurs quantiques arrivent chez le grand public", "Les ordinateurs quantiques deviennent accessibles au grand public, à un prix comparable à celui d'un ordinateur portable."),
        ("Premier dinosaure recréé à partir de cellules", "Des généticiens parviennent à recréer un dinosaure à partir de cellules fossiles reconstituées."),
    ],
    2035: [
        ("Des prothèses contrôlées par le cerveau aussi efficaces que des membres naturels", "Les prothèses contrôlées directement par le cerveau deviennent presque indiscernables des membres naturels en matière de fonctionnement."),
        ("Les voitures volantes arrivent dans les villes", "Les voitures volantes sont intégrées à la circulation dans des villes de Chine et des États-Unis."),
        ("Fin de la construction de la base lunaire « Lunary »", "La première base lunaire permanente, baptisée Lunary, est achevée et accueille ses premiers résidents."),
        ("Ralentir le vieillissement devient possible", "Les premiers essais humains montrent qu'il est possible de ralentir certains mécanismes biologiques du vieillissement."),
        ("La température de la Terre baisse de 10 °C", "Les efforts combinés de l'humanité inversent spectaculairement la courbe du réchauffement climatique."),
    ],
    2036: [
        ("Le premier homme à marcher sur Jupiter", "Un astronaute pose le pied sur Jupiter grâce à une combinaison révolutionnaire résistant aux conditions extrêmes."),
        ("Michael Jackson est ressuscité", "Une prouesse scientifique (ou un hologramme très convaincant ?) ramène le roi de la pop sur scène."),
        ("Découverte d'un nouveau carburant écologique", "Un carburant propre et abondant est découvert, ne rejetant que de la vapeur d'eau."),
        ("Alzheimer n'existe plus", "Un traitement préventif et curatif fait disparaître la maladie d'Alzheimer."),
        ("Une machine pour revivre ses rêves reçoit le prix Nobel de physique", "Une machine permettant de revivre ses rêves est inventée et décroche le prix Nobel de physique."),
    ],
    2037: [
        ("Des villes entières alimentées par des réseaux énergétiques autonomes", "Des villes entières fonctionnent grâce à des réseaux énergétiques autonomes et décarbonés."),
        ("Les pays africains rattrapent leur retard économique et technologique", "L'ensemble des pays africains ont rattrapé leur retard économique et technologique, portés par l'innovation locale."),
        ("Les premières technologies holographiques", "Les premières technologies holographiques font leur apparition dans les foyers."),
        ("Les nanotechnologies au service de la guérison", "Les nanotechnologies permettent d'intervenir automatiquement dans la guérison active du corps humain."),
        ("La météo devient prévisible à 100 %", "Grâce aux superordinateurs, la météo est prévisible à 100 % avec un niveau de détail inférieur à la seconde."),
    ],
    2038: [
        ("Des robots médicaux d'une précision exceptionnelle", "Des robots médicaux réalisent des opérations extrêmement complexes avec une précision exceptionnelle."),
        ("Sortie de GTA VII, le jeu le plus cher de l'histoire", "Le jeu a coûté 8 milliards de dollars et en a rapporté le triple en moins de 24 heures."),
        ("Première base fonctionnelle sur Mars", "La première base martienne pleinement fonctionnelle accueille une équipe de scientifiques."),
        ("Les premiers traducteurs complets du langage canin", "Les premiers traducteurs complets du langage canin font leur apparition : enfin, on comprend son chien !"),
        ("Une machine qui crée de toutes pièces son partenaire", "Une machine capable de créer de toutes pièces un partenaire de vie fait son apparition, non sans débats."),
    ],
    2039: [
        ("Le premier réacteur à fusion nucléaire fonctionnel", "Des chercheurs américains réussissent enfin à produire le premier réacteur à fusion nucléaire fonctionnel."),
        ("Batterie nucléaire miniature", "Une batterie nucléaire de la taille d'une pièce de monnaie alimente un appareil pendant des décennies."),
        ("Combinaison à exosquelette intelligent", "Un vêtement permettant de soulever plusieurs centaines de kilos sans effort apparent."),
        ("Générateur d'eau atmosphérique domestique", "Une machine capable de produire quotidiennement de grandes quantités d'eau potable à partir de l'humidité de l'air."),
        ("Imprimante alimentaire moléculaire", "Une machine capable de fabriquer n'importe quel repas à partir de quelques matières premières."),
    ],
    2040: [
        ("Combinaison de survie universelle", "Une combinaison permettant de survivre dans des environnements extrêmement hostiles, notamment sur Mars."),
        ("Réveil médical après cryoconservation", "Une technique expérimentale permettant de conserver puis de réanimer des organismes complexes après une longue période."),
        ("Machine à cloner les humains", "Une machine capable de cloner des êtres humains voit le jour, encadrée par une législation mondiale stricte."),
        ("Cellules de stockage de 100 000 zettaoctets", "Les premières cellules de stockage de plus de 100 000 zettaoctets mesurent moins d'un nanomètre."),
        ("Créateur d'environnements virtuels sensoriels", "Une machine permettant de ressentir un monde virtuel avec les cinq sens."),
    ],
    2041: [
        ("Invention des sabres laser", "Des faisceaux de plasma confinés donnent naissance aux premiers sabres laser fonctionnels."),
        ("Freddy Durif accélère la croissance des êtres vivants", "Le scientifique Freddy Durif réussit à accélérer la croissance des êtres vivants, une révolution pour l'agriculture."),
        ("Connaissance totale des fonds marins", "Les fonds marins de toute la planète sont enfin entièrement cartographiés et étudiés."),
        ("Découverte d'une nouvelle espèce de poissons dépolluants", "Une nouvelle espèce de poissons capables de filtrer et dépolluer l'eau des océans est découverte."),
        ("Sortie de l'iPhone 34, qui filme en 4 dimensions", "Le nouveau smartphone filme en quatre dimensions, ajoutant le temps aux trois dimensions de l'espace."),
    ],
    2042: [
        ("Les premières alliances interplanétaires", "Les premières alliances entre les colonies terrestres et martiennes se mettent en place."),
        ("Pelian Kriol crée un remède contre le mutisme", "Le scientifique Pelian Kriol met au point un traitement permettant aux personnes muettes de parler."),
        ("Une montre pour changer de tenue instantanément", "Une montre connectée permet de changer de tenue instantanément grâce à des tissus programmables."),
        ("L'apparition des premiers surhumains", "Les premiers surhumains font leur apparition : nouveaux membres, cerveau ultra-intelligent…"),
        ("Découverte du courant spirale", "Un nouveau type d'électricité est découvert : le courant spirale, sans aucune perte d'énergie."),
    ],
    2043: [
        ("Gravité artificielle sans mouvement circulaire", "Premiers contrôles de gravité artificielle dans l'espace sans recourir à la rotation des vaisseaux."),
        ("Alliance avec les populations atlantes", "Une civilisation sous-marine est découverte et une alliance historique est conclue avec les Atlantes."),
        ("Découverte du centre de la Terre", "Une expédition atteint pour la première fois le centre de la Terre."),
        ("Miniaturisation d'objets et de personnes", "Une technologie permet de miniaturiser des objets ou des personnes de toutes tailles, jusqu'à tenir dans une poche."),
        ("Création du Pokémon Mewtwo", "Les biotechnologies donnent vie à une créature inspirée du célèbre Pokémon."),
    ],
    2044: [
        ("Mémoire numérique personnelle", "Un dispositif permettant d'enregistrer et de retrouver ses souvenirs sous forme de reconstitutions immersives."),
        ("Ordinateur biologique humain", "Un ordinateur utilisant des neurones cultivés en laboratoire pour effectuer des calculs extrêmement complexes."),
        ("Implantation de datacenters au fond des océans", "Les centres de données s'installent au fond des océans, refroidis naturellement et alimentés par les courants marins."),
        ("Découverte d'une bordure de l'univers", "Des télescopes de nouvelle génération observent pour la première fois une limite de l'univers."),
        ("Création d'une planète artificielle", "L'humanité assemble sa première planète artificielle, habitable et autonome."),
    ],
    2045: [
        ("Des villes sur Mars", "Des villes entières sont désormais habitées sur Mars."),
        ("Nanorobots médicaux", "Des milliards de minuscules robots circulent dans le corps pour détecter et réparer les cellules malades."),
        ("Voyage dans les trous noirs", "Une sonde habitée traverse l'horizon d'un trou noir et en revient avec des données inédites."),
        ("Moteur spatial supraluminique théorique", "Un prototype expérimental exploite une nouvelle découverte physique pour envisager des voyages plus rapides que la lumière."),
        ("Construction d'une sphère de Dyson", "L'humanité commence à construire une sphère de Dyson pour capter l'énergie du Soleil."),
    ],
    2046: [
        ("Communication avec des sondes à plusieurs années-lumière", "Une technologie permet de communiquer avec des sondes spatiales situées à plusieurs années-lumière de la Terre."),
        ("Vivre plusieurs siècles grâce à la régénération cellulaire", "Une révolution médicale permet à l'être humain de vivre potentiellement plusieurs siècles grâce à la régénération permanente de ses cellules et de ses organes."),
        ("Une IA découvre comment voyager entre les étoiles", "Une intelligence artificielle découvre une méthode théorique permettant de voyager entre les étoiles en un temps humainement envisageable."),
        ("Une montre permet de ralentir le temps", "Une montre capable de ralentir localement l'écoulement du temps fait son apparition."),
        ("Téléportation quantique à courte distance", "Pour la première fois, un objet est téléporté sur une courte distance grâce à l'intrication quantique."),
    ],
}

# Mots d'anagramme (aile Anagramme 2016–2020 + quelques autres). Sinon : mot le plus long du titre.
KEYWORDS = {
    "ondes gravitationnelles": "Gravitation", "AlphaGo": "AlphaGo", "Pokémon Go": "Pokemon",
    "Accord de Paris sur le climat": "Climat", "pilule connectée": "Pilule", "kilonova": "Kilonova",
    "embryons humains": "Embryon", "armes nucléaires": "Nucleaire", "ITER": "Reacteur",
    "batterie lithium": "Batterie", "maison imprimée": "Maison", "empreintes": "Empreinte",
    "grippe": "Grippe", "satellite nettoyeur": "Satellite", "équipe de France de football": "Football",
    "trou noir": "Telescope", "face cachée": "Alunissage", "5G": "Reseau", "Tanis": "Fossile",
    "Prime Editing": "Genome", "ARN messager": "Vaccin", "vol habité privé": "Astronaute",
    "AlphaFold": "Proteine", "télétravail": "Teletravail", "hydrogène": "Hydrogene",
    "Twitter": "Twitter", "iPhone": "iPhone", "Android": "Android", "Bitcoin": "Bitcoin",
    "Instagram": "Instagram", "iPad": "Tablette",
}
STOP = set("le la les des du de un une et en au aux pour sur dans par avec sans entre leur leurs son ses premier première premiers premières tout toute tous toutes plus".split())

CATEGORY_RULES = [
    ("Espace", r"lune|lunaire|mars\b|martien|nasa|sonde|fusée|spatial|étoile|univers|trou noir|satellite|planète|jupiter|astéroïde|iss\b|orbite|rover|alunissage|télescope|pluton|artemis|dyson|années-lumière|astronaute|supraluminique|gravité|matière noire|kilonova|ondes gravitationnelles"),
    ("Santé", r"vaccin|greffe|médic|cancer|thérapie|cœur|virus|vih|maladie|prothèse|alzheimer|organe|antiviral|ebola|paludisme|covid|aveugle|vieillissement|addiction|nanorobot|mutisme|cryo|hygiénique|pandémie|chirurg|obésité|embryon|génétique|pilule|régénération|surhumain"),
    ("Numérique", r"\bia\b|intelligence artificielle|ordinateur|internet|application|twitter|iphone|ipad|android|logiciel|quantique|puce|4g|5g|réseau|tiktok|instagram|whatsapp|jeu\b|gta|red dead|pokémon|transistor|raspberry|deep learning|alphago|alphafold|siri|nft|web3|ram\b|datacenter|stockage|chiffrement|surveillance|cryptographie|snowden|virtuel|holograph|mémoire numérique|apple|bitcoin|blockchain|smartphone|empreintes|télétravail|systèmes d'information"),
    ("Énergie", r"fusion|batterie|électricité|énergie|énergétique|carburant|courant spirale|réacteur|iter\b|hydrogène"),
    ("Climat", r"climat|cop2|accord de paris|forêt|océan|plastique|déchet|température|agriculture|eau potable|carbone|recyclage|eau atmosphérique|espèces animales|poissons|débris|fonds marins|refroidissement"),
    ("Transport", r"train|voiture|avion|uber|navire|dirigeable|vol habité"),
    ("Société", r"élection|élue|président|nobel|accord|paix|mariage|jo\b|jeux olympiques|football|psg|ligue|concert|film|record|baccalauréat|médailles|mineurs|inter milan|ballon d'or|manchester|eminem|pnl|michael jackson|richesse|fortunes|nuit de l|dopage|sabres|montre|traducteur|partenaire|pays africains|métiers|surveillance de masse|ch'tis|inception|jackson"),
]


def category(text):
    t = text.lower()
    for cat, rx in CATEGORY_RULES:
        if re.search(rx, t):
            return cat
    return "Science"


def keyword(title):
    for k, v in KEYWORDS.items():
        if k.lower() in title.lower():
            return v
    words = [re.sub(r"[^\wÀ-ÿ]", "", w) for w in re.split(r"[\s'’()«»,\-]+", title)]
    words = [w for w in words if len(w) >= 4 and w.lower() not in STOP and not w.isdigit()]
    return max(words, key=len) if words else title.split()[0]


def tidy(s):
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"(\w)- (\w)", r"\1-\2", s)
    s = s.replace(" ,", ",").replace("’", "'")
    return s


# --------------------------------------------------------------------------- extraction PDF
def columns_page(page):
    """Réussites d'une page « en colonnes » (2006–2026) : [(titre, texte, [xrefs])]."""
    d = page.get_text("dict")
    year = None
    items = []
    for b in d["blocks"]:
        if b["type"] != 0:
            continue
        x0, y0, x1, y1 = b["bbox"]
        for l in b["lines"]:
            t = "".join(s["text"] for s in l["spans"]).strip()
            if not t:
                continue
            size = max(s["size"] for s in l["spans"])
            m = re.match(r"^\s*(20[0-4]\d)\s*(.*)$", t)
            if size >= 42 and m and year is None and x0 < 200:
                year = int(m.group(1))
                t = m.group(2).strip()
                if not t:
                    continue
            items.append([(x0 + x1) / 2, y0, size, t, x0, x1])
    imgs = [(i["xref"], i["bbox"]) for i in page.get_image_info(xrefs=True) if i["bbox"][2] - i["bbox"][0] > 40]
    objs = [("t", it, it[4], it[5]) for it in items] + [("i", im, im[1][0], im[1][2]) for im in imgs]
    cols = []
    for o in sorted(objs, key=lambda o: (o[2] + o[3]) / 2):
        c = (o[2] + o[3]) / 2
        for col in cols:
            if col["a"] - 40 <= c <= col["b"] + 40:
                col["o"].append(o)
                col["a"] = min(col["a"], o[2])
                col["b"] = max(col["b"], o[3])
                break
        else:
            cols.append({"a": o[2], "b": o[3], "o": [o]})
    res = []
    for col in cols:
        txt = sorted([o[1] for o in col["o"] if o[0] == "t"], key=lambda i: i[1])
        xr = [o[1][0] for o in col["o"] if o[0] == "i"]
        if not txt:
            continue
        big = max(i[2] for i in txt)
        title = " ".join(i[3] for i in txt if i[2] >= big - 3 and i[2] >= 25)
        body = " ".join(i[3] for i in txt if not (i[2] >= big - 3 and i[2] >= 25))
        res.append((tidy(title), tidy(body), xr))
    return year, res


def grid_images(page):
    """Pages en grille (2027–2046) : images rangée du haut puis du bas, de gauche à droite."""
    imgs = [(i["xref"], i["bbox"]) for i in page.get_image_info(xrefs=True) if i["bbox"][2] - i["bbox"][0] > 40]
    top = sorted([i for i in imgs if i[1][1] < 480], key=lambda i: i[1][0])
    bottom = sorted([i for i in imgs if i[1][1] >= 480], key=lambda i: i[1][0])
    return [i[0] for i in top + bottom]


def save_image(doc, xref, path):
    pix = pymupdf.Pixmap(doc, xref)
    if pix.n - pix.alpha >= 4:
        pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
    im = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
    im.thumbnail((320, 320))
    im.save(path, "JPEG", quality=82)


def main(pdf):
    doc = pymupdf.open(pdf)
    os.makedirs(OUT_IMG, exist_ok=True)
    by_year = {}
    for page in doc:
        if page.number == 0:
            continue
        year, res = columns_page(page)
        if year is None or year >= 2027:
            if year and year >= 2027:
                by_year.setdefault(year, {"grid": grid_images(page)})
            continue
        lst = by_year.setdefault(year, [])
        for title, body, xr in res:
            if title.startswith("Edward Snowden "):
                title = title[len("Edward Snowden "):]
            if not body:
                for st in SPLIT_TITLES:
                    if title.startswith(st):
                        title, body = st, title[len(st):].strip()
            for k, v in TEXT_FIX.items():
                if title.startswith(k):
                    body = v
            title = TITLE_FIX.get(title, title).rstrip(".")
            lst.append({"title": title, "text": body, "xref": xr[0] if xr else None})
    by_year[2013] = by_year.get(2013, []) + [{"title": t, "text": b, "xref": None} for t, b in EXTRA_2013]

    out = []
    for year in range(2006, 2047):
        if year >= 2027:
            xrefs = by_year[year]["grid"]
            entries = [{"title": t, "text": d, "xref": xrefs[i] if i < len(xrefs) else None} for i, (t, d) in enumerate(FUTURE[year])]
            source = "titre PDF, texte rédigé"
        else:
            entries = by_year[year]
            source = "PDF"
        assert len(entries) == 5, (year, len(entries), [e["title"] for e in entries])
        for i, e in enumerate(entries):
            aid = f"a-{year}-{i + 1}"
            img = None
            portrait = os.path.join(ROOT, f"public/assets/room2013/portrait-{i + 1}.jpg")
            if year == 2013 and os.path.exists(portrait):
                img = f"assets/room2013/portrait-{i + 1}.jpg"  # salle spéciale : 5 portraits d'Edward Snowden
            elif e["xref"]:
                save_image(doc, e["xref"], os.path.join(OUT_IMG, f"{aid}.jpg"))
                img = f"assets/achievements/{aid}.jpg"
            out.append({
                "id": aid, "year": year, "title": e["title"], "description": e["text"],
                "shortName": keyword(e["title"]), "category": category(e["title"] + " " + e["text"]),
                "image": img, "source": source,
            })
    with open(OUT_JSON, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, indent=1)
    print(f"{len(out)} réussites écrites, {sum(1 for o in out if o['image'])} images")


if __name__ == "__main__":
    main(sys.argv[1])

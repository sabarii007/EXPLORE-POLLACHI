"""
Run in the project folder (where global-place-data.js is):
    python fix_image_paths.py
It replaces wrong image paths with the real files, and then lists any
image path in global-place-data.js that still does not exist on disk.
A backup is saved as global-place-data.js.bak
"""
import os, re, shutil

FILE = "global-place-data.js"

FIXES = {
    "essentialimages/ommurugatech.png":            "repairimages/ommurugatech.webp",
    "essentialimages/srilakshmidevihomecare.png":  "repairimages/homecare.webp",
    "repairimages/shivaservicecentre.png":         "repairimages/sivaservice.jpg",
    "repairimages/bikestation.png":                "repairimages/Bike Station.avif",
    "repairimages/buildingdoctor.png":             "repairimages/BuildingDoctorPollachi.jpg",
    "educationimages/ngmcollege.png":              "educationimages/ngm college.webp",
    "educationimages/npc.png":                     "educationimages/npc polytechnic.webp",
    "shoppingimages/easybuy.png":                  "shoppingimages/Easybuy Store.webp",
    "shoppingimages/max.png":                      "shoppingimages/Max Fashion.webp",
    "shoppingimages/srikumaran.png":               "shoppingimages/Kumaran Supermarket.webp",
    "shoppingimages/tramasamytextiles.png":        "shoppingimages/Ramasamy Textiles.webp",
    "hospitalimages/srisakthy.png":                "hospitalsimages/Sri Sakthy Medical Care Entrance.webp",
    "hospitalimages/mcvhospital.png":              "hospitalsimages/MCV ENT Trust Hospital Exterior.webp",
    "hospitalimages/prabhuhospital.png":           "hospitalsimages/Blue-Hour Prabhu Clinic Entrance.webp",
    "transportimages/ragatravels.png":             "popupimages/travels1.webp",
    "transportimages/passengerautostand.png":      "transportimages/autostand.webp",
    "bankimages/pollachihpo.png":                  "bankimages/pollachi post office.webp",
    "bankimages/mahalingapurampost.png":           "bankimages/magalingapuram postoffice.webp",
    "bankimages/esafbank.png":                     "bankimages/ESAF Small Finance Bank.webp",
    "governmentimages/pollachitalukoffice.webp":   "pollachitalukoffice.webp",
    "governmentimages/pollachimunicipality.png":   "governmentimages/Pollachimunicipality.webp",
    "governmentimages/subcollectoroffice.png":     "governmentimages/subcollector.jpeg",
    "governmentimages/tangedco.png":               "governmentimages/Tamil Nadu Electricity Board Office.webp",
    "governmentimages/arasusevai.png":             "governmentimages/e-sevai.jpeg",
}

shutil.copy(FILE, FILE + ".bak")
text = open(FILE, encoding="utf-8").read()
for old, new in FIXES.items():
    text = text.replace('"%s"' % old, '"%s"' % new)
open(FILE, "w", encoding="utf-8").write(text)

print("Replaced %d paths. Checking what is still missing...\n" % len(FIXES))
paths = set(re.findall(r'"([^"]+\.(?:webp|png|jpe?g|avif))"', text))
missing = sorted(p for p in paths if not os.path.exists(p))
print("All image paths exist!" if not missing else "Still missing:\n  " + "\n  ".join(missing))

import os
import urllib.request
from PIL import Image

IMAGE_MAP = {
    # Services (Distinct realistic photos clearly matching each specific engineering service)
    "service-bim-architectural": "https://images.unsplash.com/photo-1581094794329-c8112a89af12?auto=format&fit=crop&w=1200&q=85", # 3D CAD / Revit Architectural BIM modeling workstation screen
    "service-bim-structural": "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=85",    # Structural engineering drawings & 3D frame CAD modeling
    "service-bim-mep": "https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=1200&q=85",           # Industrial MEP ceiling HVAC ducts, pipes & conduits
    "service-clash-detection": "https://images.unsplash.com/photo-1581092334651-ddf26d9a09d0?auto=format&fit=crop&w=1200&q=85",   # Navisworks clash matrix CAD workstation screen
    "service-bim-coordination": "https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=1200&q=85",  # Digital BIM coordination team meeting & CDE workflow
    "service-structural-design": "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1200&q=85", # SAP2000 / FEA structural frame calculations & steel connections
    "service-eurocode-design": "https://images.unsplash.com/photo-1589939705384-5185137a7f0f?auto=format&fit=crop&w=1200&q=85",   # Eurocode 2/3 reinforced concrete rebar & crane frame
    "service-australian-standards": "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=85",# Australian Standards AS4100 modern steel tower superstructure
    "service-custom-inquiry": "https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?auto=format&fit=crop&w=1200&q=85",   # Structural engineer consulting workspace with CAD models
    # Added 2026-11-28 (fetched pre-cropped at w=1200&h=750 via Unsplash's resizer, fm=jpg and fm=webp)
    "service-structural-consultation": "https://images.unsplash.com/photo-1705579611777-ed5eced0a9e9?auto=format&fit=crop&w=1200&q=85", # Two engineers reviewing drawings at a desk
    "service-eurocode-tutoring": "https://images.unsplash.com/photo-1758685734622-3e0a002b2f53?auto=format&fit=crop&w=1200&q=85",       # Lecturer writing formulas on a blackboard
    "service-sap2000-tutoring": "https://images.unsplash.com/photo-1581092333203-42374bcf7d89?auto=format&fit=crop&w=1200&q=85",        # Engineer at a workstation with a 3D model on screen
    # Added 2026-11-30 (fetched pre-cropped at w=960&h=600 via Unsplash's resizer, fm=jpg and fm=webp, q=50-70).
    # The three 2026-11-28 photos above were re-fetched the same way at 960x600 to cut their file size.
    "service-ec2-concrete-lectures": "https://images.unsplash.com/photo-1530863506128-dc9eb5c3e0fc?auto=format&fit=crop&w=1200&q=85",        # Worm's-eye view of a column rebar cage
    "service-prestressed-concrete-lectures": "https://images.unsplash.com/photo-1734183541805-16e4f9b9cc03?auto=format&fit=crop&w=1200&q=85", # Underside of a bridge with precast girders
    "service-ec3-steel-lectures": "https://images.unsplash.com/photo-1781157076377-3c17f8c365ee?auto=format&fit=crop&w=1200&q=85",           # Blue bolted steel beam-to-column connection
    "service-structural-design-review": "https://images.unsplash.com/photo-1772442198624-4fc4d7281e89?auto=format&fit=crop&w=1200&q=85",     # Man reviewing drawings
    "service-structural-drawings": "https://images.unsplash.com/photo-1721244654394-36a7bc2da288?auto=format&fit=crop&w=1200&q=85",          # Blueprint section of a multi-storey building

    # Blog Posts
    "blog-rc-beam-slab-design": "https://images.unsplash.com/photo-1590069261209-f8e9b8642343?auto=format&fit=crop&w=1200&q=85",   # RC slab rebar placement
    "blog-steel-connection-design": "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1200&q=85",# Structural steel moment connection
    "blog-shallow-foundation-design": "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=1200&q=85",# Foundation pad trench excavation
    "blog-retaining-wall-design": "https://images.unsplash.com/photo-1584467735815-f778f274e296?auto=format&fit=crop&w=1200&q=85",   # Mass concrete retaining wall stem
    "blog-wind-load-calculation": "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=85",   # Wind load high-rise skyscraper tower
    "blog-seismic-design": "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=85",          # Seismic steel X-braced frame facade
    "blog-mep-coordination": "https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=1200&q=85",      # MEP ceiling void HVAC ducts & pipes
    "blog-scan-to-bim": "https://images.unsplash.com/photo-1581092334651-ddf26d9a09d0?auto=format&fit=crop&w=1200&q=85",           # Point cloud laser scanner survey workstation
    "blog-lod-levels": "https://images.unsplash.com/photo-1581094794329-c8112a89af12?auto=format&fit=crop&w=1200&q=85",              # LOD 400 3D CAD element design model
    "blog-iso-19650-cde": "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=85",           # CDE cloud data network architecture
    "blog-bim-overview": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=85",          # BIM architectural 3D overview
    "blog-clash-detection": "https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?auto=format&fit=crop&w=1200&q=85",       # Navisworks clash screen workstation
    "blog-structural-design": "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1200&q=85",        # Structural engineering drawings & codes

    # Software Dedicated Showcase Pages
    "software-revit": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=85",
    "software-autocad": "https://images.unsplash.com/photo-1581094794329-c8112a89af12?auto=format&fit=crop&w=1200&q=85",
    "software-navisworks": "https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?auto=format&fit=crop&w=1200&q=85",
    "software-sap2000": "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1200&q=85",
    "software-spacegass": "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=85",
    "software-bim360": "https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=1200&q=85",
    # Added 2026-11-30 (960x600 via Unsplash's resizer)
    "software-hec-hms": "https://images.unsplash.com/photo-1773907076519-1750268a79e8?auto=format&fit=crop&w=1200&q=85",  # River valley below a dam (catchment hydrology)
    "software-hec-ras": "https://images.unsplash.com/photo-1776766736597-b606ca3b74ec?auto=format&fit=crop&w=1200&q=85",  # Bridge over a river (river hydraulics)
}

def process_images():
    output_dir = "images"
    os.makedirs(output_dir, exist_ok=True)

    headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}

    for key, url in IMAGE_MAP.items():
        temp_file = f"temp_{key}.jpg"
        webp_path = os.path.join(output_dir, f"{key}.webp")
        jpg_path = os.path.join(output_dir, f"{key}.jpg")

        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req) as response, open(temp_file, 'wb') as out_file:
                out_file.write(response.read())

            with Image.open(temp_file) as img:
                img = img.convert("RGB")
                width, height = img.size
                target_ratio = 16 / 10
                current_ratio = width / height

                if current_ratio > target_ratio:
                    new_width = int(height * target_ratio)
                    left = (width - new_width) // 2
                    img = img.crop((left, 0, left + new_width, height))
                else:
                    new_height = int(width / target_ratio)
                    top = (height - new_height) // 2
                    img = img.crop((0, top, width, top + new_height))

                # Resize to 960x600 for sharp 16:10 ratio and compact file size (<80KB)
                img = img.resize((960, 600), Image.Resampling.LANCZOS)

                img.save(webp_path, "WEBP", quality=72, optimize=True)
                img.save(jpg_path, "JPEG", quality=72, optimize=True)

                size_webp = os.path.getsize(webp_path) / 1024
                print(f"Processed {key}: WebP size = {size_webp:.1f} KB")

        except Exception as e:
            print(f"Error processing {key}: {e}")
        finally:
            if os.path.exists(temp_file):
                os.remove(temp_file)

if __name__ == "__main__":
    process_images()
